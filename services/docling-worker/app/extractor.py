# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

import os
import tempfile
from dataclasses import dataclass
from typing import Any, Callable

MAX_EXTRACTED_CHARS = 100_000

SUPPORTED_MIME_EXTENSIONS: dict[str, str] = {
    "application/pdf": ".pdf",
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/tiff": ".tiff",
    "image/webp": ".webp",
}


class ExtractionValidationError(ValueError):
    """Raised when input document bytes, MIME type, or size violate limits."""


class ExtractionEngineError(RuntimeError):
    """Raised when the Docling runtime is unavailable or fails to parse."""


@dataclass(frozen=True)
class NormalizedExtraction:
    page_count: int
    extracted_text: str
    text_truncated: bool
    ocr_used: bool
    engine: str
    page_spans: list[dict[str, Any]]
    tables: list[dict[str, Any]]
    metadata: dict[str, Any]


def _default_converter_factory() -> Any:
    try:
        from docling.document_converter import DocumentConverter  # type: ignore
    except ImportError as exc:
        raise ExtractionEngineError("Docling library is not installed in this runtime.") from exc
    return DocumentConverter()


class DoclingDocumentExtractor:
    """Runs bounded Docling parsing on clean documents and emits normalized provenance."""

    def __init__(
        self,
        max_file_bytes: int = 12 * 1024 * 1024,
        max_pages: int = 40,
        converter_factory: Callable[[], Any] | None = None,
    ) -> None:
        self.max_file_bytes = max_file_bytes
        self.max_pages = max_pages
        self._converter_factory = converter_factory or _default_converter_factory
        self._converter: Any = None

    def is_ready(self) -> bool:
        try:
            import importlib.util

            return importlib.util.find_spec("docling") is not None or self._converter_factory is not _default_converter_factory
        except Exception:
            return False

    def extract_bytes(self, content: bytes, content_type: str, file_name: str = "document") -> NormalizedExtraction:
        normalized_mime = (content_type or "").split(";")[0].strip().lower()
        if normalized_mime not in SUPPORTED_MIME_EXTENSIONS:
            raise ExtractionValidationError(f"Unsupported document MIME type: {normalized_mime or 'unknown'}")
        if not content:
            raise ExtractionValidationError("Document payload is empty.")
        if len(content) > self.max_file_bytes:
            raise ExtractionValidationError(
                f"Document size {len(content)} exceeds limit of {self.max_file_bytes} bytes."
            )

        suffix = SUPPORTED_MIME_EXTENSIONS[normalized_mime]
        if self._converter is None:
            self._converter = self._converter_factory()

        with tempfile.NamedTemporaryFile(suffix=suffix, delete=True) as tmp:
            tmp.write(content)
            tmp.flush()
            result = self._converter.convert(tmp.name)

        doc = getattr(result, "document", result)
        markdown_text = ""
        if hasattr(doc, "export_to_markdown"):
            markdown_text = doc.export_to_markdown() or ""
        elif hasattr(doc, "export_to_text"):
            markdown_text = doc.export_to_text() or ""

        cleaned = markdown_text.replace("\x00", "").strip()
        if not cleaned:
            raise ExtractionEngineError("Docling completed but produced no readable text or layout blocks.")

        truncated = len(cleaned) > MAX_EXTRACTED_CHARS
        if truncated:
            cleaned = cleaned[:MAX_EXTRACTED_CHARS]

        pages_obj = getattr(doc, "pages", None)
        page_count = len(pages_obj) if isinstance(pages_obj, (dict, list, tuple)) and len(pages_obj) > 0 else 1
        if page_count > self.max_pages:
            raise ExtractionValidationError(f"Page count {page_count} exceeds configured cap of {self.max_pages}.")

        page_spans = self._build_page_spans(doc, cleaned, page_count)
        tables = self._extract_tables(doc)
        ocr_used = normalized_mime != "application/pdf" or self._detect_ocr_usage(doc)
        engine = "DOCLING_OCR" if normalized_mime != "application/pdf" else "DOCLING_HYBRID"

        return NormalizedExtraction(
            page_count=page_count,
            extracted_text=cleaned,
            text_truncated=truncated,
            ocr_used=ocr_used,
            engine=engine,
            page_spans=page_spans,
            tables=tables,
            metadata={
                "sourceMime": normalized_mime,
                "sourceFileName": os.path.basename(file_name or "document")[:160],
                "tableCount": len(tables),
                "charCount": len(cleaned),
                "ocrUsed": ocr_used,
            },
        )

    @staticmethod
    def _build_page_spans(doc: Any, full_text: str, page_count: int) -> list[dict[str, Any]]:
        texts = getattr(doc, "texts", None)
        if isinstance(texts, list) and texts:
            by_page: dict[int, list[str]] = {}
            for item in texts:
                text_val = getattr(item, "text", None)
                if not text_val:
                    continue
                prov = getattr(item, "prov", None) or []
                page_no = 1
                if prov and hasattr(prov[0], "page_no"):
                    page_no = int(getattr(prov[0], "page_no") or 1)
                by_page.setdefault(page_no, []).append(str(text_val).strip())
            if by_page:
                spans: list[dict[str, Any]] = []
                for page_no in sorted(by_page):
                    joined = " ".join(part for part in by_page[page_no] if part)
                    spans.append(
                        {
                            "page": page_no,
                            "charCount": len(joined),
                            "preview": joined[:240],
                        }
                    )
                return spans

        chunk_size = max(1, len(full_text) // max(1, page_count))
        spans = []
        for idx in range(page_count):
            start = idx * chunk_size
            end = len(full_text) if idx == page_count - 1 else min(len(full_text), (idx + 1) * chunk_size)
            slice_text = full_text[start:end]
            spans.append(
                {
                    "page": idx + 1,
                    "charCount": len(slice_text),
                    "preview": slice_text[:240],
                }
            )
        return spans

    @staticmethod
    def _extract_tables(doc: Any) -> list[dict[str, Any]]:
        raw_tables = getattr(doc, "tables", None) or []
        tables: list[dict[str, Any]] = []
        for index, table in enumerate(raw_tables[:25]):
            rows: list[list[str]] = []
            if hasattr(table, "export_to_dataframe"):
                try:
                    df = table.export_to_dataframe()
                    rows.append([str(c) for c in df.columns])
                    for row in df.head(50).itertuples(index=False):
                        rows.append([str(cell) for cell in row])
                except Exception:
                    rows = []
            elif isinstance(table, dict):
                rows = table.get("rows", [])[:50]
            tables.append({"tableIndex": index, "rowCount": len(rows), "rows": rows})
        return tables

    @staticmethod
    def _detect_ocr_usage(doc: Any) -> bool:
        origin = getattr(doc, "origin", None)
        if origin and getattr(origin, "ocr_used", False):
            return True
        return True
