# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

import hmac
import logging
import os
import tempfile
from contextlib import asynccontextmanager
from typing import Any

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.extractor import (
    SUPPORTED_MIME_EXTENSIONS,
    DoclingDocumentExtractor,
    ExtractionEngineError,
    ExtractionValidationError,
    PayloadTooLargeError,
    normalize_mime,
)

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO").upper())
logger = logging.getLogger("ratvic.docling")

UPLOAD_CHUNK_BYTES = 64 * 1024
MULTIPART_OVERHEAD_BYTES = 64 * 1024


def get_internal_secret() -> str:
    return os.getenv("RATVIC_DOCLING_INTERNAL_SECRET", "").strip()


def validate_internal_secret_configured() -> None:
    if not get_internal_secret():
        raise RuntimeError(
            "RATVIC_DOCLING_INTERNAL_SECRET must be set to a non-empty secret before starting docling-worker."
        )


def create_extractor() -> DoclingDocumentExtractor:
    max_bytes = int(os.getenv("RATVIC_DOCLING_MAX_FILE_BYTES", str(12 * 1024 * 1024)))
    max_pages = int(os.getenv("RATVIC_DOCLING_MAX_PAGES", "40"))
    return DoclingDocumentExtractor(max_file_bytes=max_bytes, max_pages=max_pages)


def verify_internal_secret(x_internal_service_secret: str | None = Header(default=None)) -> None:
    expected = get_internal_secret()
    if not expected:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "INTERNAL_AUTH_MISCONFIGURED",
                "message": "Internal service authentication is not configured.",
            },
        )
    if not x_internal_service_secret or not x_internal_service_secret.strip():
        raise HTTPException(
            status_code=401,
            detail={"code": "UNAUTHORIZED", "message": "Missing internal service credential."},
        )
    if not hmac.compare_digest(x_internal_service_secret.strip(), expected):
        raise HTTPException(
            status_code=401,
            detail={"code": "UNAUTHORIZED", "message": "Invalid internal service credential."},
        )


def create_app(
    extractor: DoclingDocumentExtractor | None = None,
    temp_dir: str | None = None,
) -> FastAPI:
    active_extractor = extractor or create_extractor()

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        # Prevent service startup when mandatory internal secret is absent.
        validate_internal_secret_configured()
        yield

    app = FastAPI(
        title="RATVIC Docling Document Intelligence Worker",
        version="1.0.0",
        lifespan=lifespan,
    )

    @app.get("/health")
    def health() -> dict[str, Any]:
        # Intentionally unauthenticated for private Docker/orchestrator liveness probes only.
        ready = active_extractor.is_ready()
        auth_ok = bool(get_internal_secret())
        status = "UP" if (ready and auth_ok) else "DEGRADED"
        return {
            "status": status,
            "service": "ratvic-docling-worker",
            "doclingReady": ready,
            "ocrAvailable": ready,
            "authConfigured": auth_ok,
            "maxFileBytes": active_extractor.max_file_bytes,
            "maxPages": active_extractor.max_pages,
            "supportedMimeTypes": sorted(SUPPORTED_MIME_EXTENSIONS.keys()),
        }

    @app.post("/api/v1/extract", dependencies=[Depends(verify_internal_secret)])
    async def extract_document(
        request: Request,
        file: UploadFile = File(...),
        content_type: str | None = Form(default=None),
        organization_id: str | None = Form(default=None),
        document_id: str | None = Form(default=None),
    ) -> dict[str, Any]:
        max_bytes = active_extractor.max_file_bytes
        raw_content_length = request.headers.get("content-length")
        if raw_content_length:
            try:
                declared_length = int(raw_content_length)
                if declared_length > max_bytes + MULTIPART_OVERHEAD_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail={
                            "code": "PAYLOAD_TOO_LARGE",
                            "message": f"Content-Length exceeds maximum upload size of {max_bytes} bytes.",
                        },
                    )
            except ValueError:
                pass

        effective_mime = normalize_mime(content_type or file.content_type or "application/pdf")
        if effective_mime not in SUPPORTED_MIME_EXTENSIONS:
            raise HTTPException(
                status_code=422,
                detail={
                    "code": "INVALID_DOCUMENT_INPUT",
                    "message": f"Unsupported document MIME type: {effective_mime or 'unknown'}",
                },
            )

        suffix = SUPPORTED_MIME_EXTENSIONS[effective_mime]
        tmp_path: str | None = None
        total_read = 0
        try:
            with tempfile.NamedTemporaryFile(suffix=suffix, dir=temp_dir, delete=False) as tmp:
                tmp_path = tmp.name
                while True:
                    chunk = await file.read(UPLOAD_CHUNK_BYTES)
                    if not chunk:
                        break
                    total_read += len(chunk)
                    if total_read > max_bytes:
                        raise HTTPException(
                            status_code=413,
                            detail={
                                "code": "PAYLOAD_TOO_LARGE",
                                "message": f"Upload exceeded maximum permitted size of {max_bytes} bytes.",
                            },
                        )
                    tmp.write(chunk)
                tmp.flush()

            if total_read == 0:
                raise HTTPException(
                    status_code=422,
                    detail={"code": "INVALID_DOCUMENT_INPUT", "message": "Document payload is empty."},
                )

            normalized = await run_in_threadpool(
                active_extractor.extract_file,
                tmp_path,
                total_read,
                effective_mime,
                file.filename or "document",
            )
            logger.info(
                "Docling extraction succeeded org=%s doc=%s engine=%s pages=%d tables=%d bytes=%d",
                organization_id or "unknown",
                document_id or "unknown",
                normalized.engine,
                normalized.page_count,
                len(normalized.tables),
                total_read,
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
        except HTTPException:
            raise
        except PayloadTooLargeError as exc:
            raise HTTPException(
                status_code=413,
                detail={"code": "PAYLOAD_TOO_LARGE", "message": str(exc)},
            ) from exc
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
        finally:
            await file.close()
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.unlink(tmp_path)
                except OSError:
                    pass

    return app


app = create_app()
