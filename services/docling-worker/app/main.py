# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

import hmac
import logging
import os
from typing import Any

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.extractor import (
    DoclingDocumentExtractor,
    ExtractionEngineError,
    ExtractionValidationError,
)

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO").upper())
logger = logging.getLogger("ratvic.docling")


def get_internal_secret() -> str:
    return os.getenv("RATVIC_DOCLING_INTERNAL_SECRET", "").strip()


def create_extractor() -> DoclingDocumentExtractor:
    max_bytes = int(os.getenv("RATVIC_DOCLING_MAX_FILE_BYTES", str(12 * 1024 * 1024)))
    max_pages = int(os.getenv("RATVIC_DOCLING_MAX_PAGES", "40"))
    return DoclingDocumentExtractor(max_file_bytes=max_bytes, max_pages=max_pages)


def verify_internal_secret(x_internal_service_secret: str | None = Header(default=None)) -> None:
    expected = get_internal_secret()
    if not expected:
        return
    if not x_internal_service_secret or not hmac.compare_digest(x_internal_service_secret, expected):
        raise HTTPException(status_code=401, detail={"code": "UNAUTHORIZED", "message": "Invalid internal service credential."})


def create_app(extractor: DoclingDocumentExtractor | None = None) -> FastAPI:
    app = FastAPI(title="RATVIC Docling Document Intelligence Worker", version="1.0.0")
    active_extractor = extractor or create_extractor()

    @app.get("/health")
    def health() -> dict[str, Any]:
        return {
            "status": "UP",
            "service": "ratvic-docling-worker",
            "doclingReady": active_extractor.is_ready(),
        }

    @app.post("/api/v1/extract", dependencies=[Depends(verify_internal_secret)])
    async def extract_document(
        file: UploadFile = File(...),
        content_type: str | None = Form(default=None),
        organization_id: str | None = Form(default=None),
        document_id: str | None = Form(default=None),
    ) -> dict[str, Any]:
        raw_bytes = await file.read()
        effective_mime = (content_type or file.content_type or "application/pdf").strip()
        try:
            normalized = await run_in_threadpool(
                active_extractor.extract_bytes,
                raw_bytes,
                effective_mime,
                file.filename or "document",
            )
            logger.info(
                "Docling extraction succeeded org=%s doc=%s engine=%s pages=%d tables=%d",
                organization_id or "unknown",
                document_id or "unknown",
                normalized.engine,
                normalized.page_count,
                len(normalized.tables),
            )
            return {
                "pageCount": normalized.page_count,
                "extractedText": normalized.extracted_text,
                "textTruncated": normalized.text_truncated,
                "ocrUsed": normalized.ocr_used,
                "engine": normalized.engine,
                "pageSpans": normalized.page_spans,
                "tables": normalized.tables,
                "metadata": normalized.metadata,
            }
        except ExtractionValidationError as exc:
            raise HTTPException(
                status_code=422,
                detail={"code": "INVALID_DOCUMENT_INPUT", "message": str(exc)},
            ) from exc
        except ExtractionEngineError as exc:
            logger.warning("Docling extraction failed doc=%s reason=%s", document_id or "unknown", str(exc))
            raise HTTPException(
                status_code=502,
                detail={"code": "DOCLING_EXTRACTION_FAILED", "message": str(exc)},
            ) from exc

    return app


app = create_app()
