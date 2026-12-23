# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

import logging
import os
import re
import uuid
from typing import Any

logger = logging.getLogger("ratvic.orchestrator.langfuse")

_SECRET_RE = re.compile(
    r"(?i)(sk-[A-Za-z0-9_-]{8,}|AIza[A-Za-z0-9_-]{12,}|bearer\s+[A-Za-z0-9._-]+|x-api-key\s*[:=]\s*\S+|ratvic_live_[A-Za-z0-9_-]+)"
)
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def sanitize_text(value: str | None, redact_pii: bool = True) -> str:
    if not value:
        return ""
    cleaned = _SECRET_RE.sub("[REDACTED_SECRET]", value)
    if redact_pii:
        cleaned = _EMAIL_RE.sub("[REDACTED_EMAIL]", cleaned)
    return cleaned[:512] + ("..." if len(cleaned) > 512 else "")


def sanitize_metadata(metadata: dict[str, Any] | None, redact_pii: bool = True) -> dict[str, Any]:
    if not metadata:
        return {}
    safe: dict[str, Any] = {}
    for key, val in metadata.items():
        lower = str(key).lower()
        if any(s in lower for s in ("key", "secret", "token", "password", "authorization", "cookie")):
            safe[key] = "[REDACTED]"
        elif isinstance(val, str):
            safe[key] = sanitize_text(val, redact_pii=redact_pii)
        elif isinstance(val, dict):
            safe[key] = sanitize_metadata(val, redact_pii=redact_pii)
        else:
            safe[key] = val
    return safe


class SanitizedLangfuseReporter:
    """Fail-open Langfuse telemetry reporter with mandatory secret and PII redaction."""

    def __init__(self) -> None:
        self.enabled = os.getenv("RATVIC_LANGFUSE_ENABLED", "false").lower() == "true"
        self.host = os.getenv("LANGFUSE_HOST", "").strip()
        self.public_key = os.getenv("LANGFUSE_PUBLIC_KEY", "").strip()
        self.secret_key = os.getenv("LANGFUSE_SECRET_KEY", "").strip()
        self.redact_pii = os.getenv("RATVIC_LANGFUSE_REDACT_PROMPTS", "true").lower() != "false"
        self._client = None

    def _get_client(self):
        if not (self.enabled and self.host and self.public_key and self.secret_key):
            return None
        if self._client is None:
            try:
                from langfuse import Langfuse  # type: ignore

                self._client = Langfuse(
                    public_key=self.public_key,
                    secret_key=self.secret_key,
                    host=self.host,
                )
            except Exception as exc:
                logger.debug("Langfuse SDK init skipped: %s", type(exc).__name__)
                return None
        return self._client

    def record_workflow_trace(
        self,
        trace_name: str,
        organization_id: str,
        workflow_run_id: str,
        metadata: dict[str, Any],
    ) -> str:
        trace_id = str(uuid.uuid4())
        client = self._get_client()
        if client is None:
            return trace_id
        try:
            safe_meta = sanitize_metadata(metadata, redact_pii=self.redact_pii)
            safe_meta["organizationId"] = organization_id
            safe_meta["workflowRunId"] = workflow_run_id
            trace = client.trace(
                id=trace_id,
                name=trace_name,
                metadata=safe_meta,
                tags=["ratvic", "langgraph", "reconciliation"],
            )
            trace.span(name="reconciliation.workflow", metadata=safe_meta)
            client.flush()
        except Exception as exc:
            logger.debug("Langfuse trace emission skipped: %s", type(exc).__name__)
        return trace_id
