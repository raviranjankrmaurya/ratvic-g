# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

import hmac
import json
import logging
import os
import re
import tempfile
import threading
import time
import uuid
from collections import deque
from contextlib import asynccontextmanager
from contextvars import ContextVar
from datetime import datetime, timezone
from typing import Any

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from app.extractor import (
    SUPPORTED_MIME_EXTENSIONS,
    DoclingDocumentExtractor,
    ExtractionEngineError,
    ExtractionValidationError,
    PayloadTooLargeError,
    normalize_mime,
)

_correlation_id_ctx: ContextVar[str] = ContextVar("correlation_id", default="-")
_CORRELATION_RE = re.compile(r"[^A-Za-z0-9_-]")


class _JsonLogFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "service": "ratvic-docling-worker",
            "correlationId": _correlation_id_ctx.get(),
            "message": record.getMessage(),
        }
        return json.dumps(payload, default=str)


def _configure_logging() -> logging.Logger:
    root = logging.getLogger("ratvic.docling")
    root.setLevel(os.getenv("LOG_LEVEL", "INFO").upper())
    if not root.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(_JsonLogFormatter())
        root.addHandler(handler)
    root.propagate = False
    return root


logger = _configure_logging()

UPLOAD_CHUNK_BYTES = 64 * 1024
MULTIPART_OVERHEAD_BYTES = 64 * 1024


class _SlidingWindowLimiter:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = {}

    def allow(self, key: str, max_per_minute: int) -> bool:
        cap = max(1, max_per_minute)
        now = time.monotonic()
        cutoff = now - 60.0
        with self._lock:
            bucket = self._hits.setdefault(key, deque())
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= cap:
                return False
            bucket.append(now)
            return True


_rate_limiter = _SlidingWindowLimiter()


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


def _sanitize_correlation_id(raw: str | None) -> str:
    if not raw or not raw.strip():
        return f"corr-{uuid.uuid4().hex[:12]}"
    cleaned = _CORRELATION_RE.sub("", raw.strip())[:48]
    return cleaned or f"corr-{uuid.uuid4().hex[:12]}"


def verify_internal_secret(
    request: Request,
    x_internal_service_secret: str | None = Header(default=None),
) -> None:
    rpm = int(os.getenv("RATVIC_RATE_LIMIT_RPM", "120"))
    client_host = request.client.host if request.client else "unknown"
    limiter = getattr(request.app.state, "rate_limiter", _rate_limiter)
    if not limiter.allow(f"docling:{client_host}", rpm):
        raise HTTPException(
            status_code=429,
            detail={"code": "RATE_LIMIT_EXCEEDED", "message": "Docling worker rate limit exceeded."},
        )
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
    docs_enabled = os.getenv("RATVIC_ENABLE_API_DOCS", "false").strip().lower() == "true"

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        # Prevent service startup when mandatory internal secret is absent.
        validate_internal_secret_configured()
        yield

    app = FastAPI(
        title="RATVIC Docling Document Intelligence Worker",
        version="1.0.0",
        lifespan=lifespan,
        docs_url="/docs" if docs_enabled else None,
        redoc_url="/redoc" if docs_enabled else None,
        openapi_url="/openapi.json" if docs_enabled else None,
    )
    app.state.rate_limiter = _SlidingWindowLimiter()

    @app.middleware("http")
    async def correlation_middleware(request: Request, call_next):
        cid = _sanitize_correlation_id(request.headers.get("X-Correlation-Id"))
        token = _correlation_id_ctx.set(cid)
        try:
            response = await call_next(request)
            response.headers["X-Correlation-Id"] = cid
            return response
        finally:
            _correlation_id_ctx.reset(token)

    def _build_readiness() -> dict[str, Any]:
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

    @app.get("/health/live")
    def health_live() -> dict[str, Any]:
        return {"status": "UP", "service": "ratvic-docling-worker"}

    @app.get("/health/ready")
    def health_ready() -> JSONResponse:
        body = _build_readiness()
        code = 200 if body["status"] == "UP" else 503
        return JSONResponse(status_code=code, content=body)

    @app.get("/health")
    def health() -> dict[str, Any]:
        # Intentionally unauthenticated for private Docker/orchestrator readiness inspection.
        return _build_readiness()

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
