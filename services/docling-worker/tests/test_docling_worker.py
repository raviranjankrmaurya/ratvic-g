# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

from dataclasses import dataclass
from fastapi.testclient import TestClient

from app.extractor import DoclingDocumentExtractor, MAX_EXTRACTED_CHARS
from app.main import create_app


@dataclass
class _StubProv:
    page_no: int


@dataclass
class _StubTextItem:
    text: str
    prov: list[_StubProv]


class _StubTable:
    def __init__(self, rows: list[list[str]]) -> None:
        self._rows = rows

    def export_to_dataframe(self):
        class _DF:
            def __init__(self, data: list[list[str]]) -> None:
                self.columns = data[0]
                self._body = data[1:]

            def head(self, _n: int):
                return self

            def itertuples(self, index: bool = False):
                for r in self._body:
                    yield tuple(r)

        return _DF(self._rows)


class _StubDoc:
    def __init__(self, text: str = "Invoice INV-402\nSKU-1 10 x 450.00", page_count: int = 2) -> None:
        self._text = text
        self.pages = {i + 1: {} for i in range(page_count)}
        self.texts = [
            _StubTextItem(text="Invoice INV-402", prov=[_StubProv(page_no=1)]),
            _StubTextItem(text="SKU-1 10 x 450.00", prov=[_StubProv(page_no=2)]),
        ]
        self.tables = [_StubTable([["SKU", "Qty", "Price"], ["SKU-1", "10", "450.00"]])]

    def export_to_markdown(self) -> str:
        return self._text


class _StubConverter:
    def __init__(self, text: str | None = None, page_count: int = 2) -> None:
        self._text = text
        self._page_count = page_count

    def convert(self, _path: str):
        class _Result:
            def __init__(self, doc):
                self.document = doc

        return _Result(_StubDoc(self._text or "Invoice INV-402\nTotal INR 4500.00", self._page_count))


def test_health_endpoint_reports_up():
    client = TestClient(create_app(DoclingDocumentExtractor(converter_factory=lambda: _StubConverter())))
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "UP"
    assert body["service"] == "ratvic-docling-worker"


def test_extract_requires_internal_secret_when_configured(monkeypatch):
    monkeypatch.setenv("RATVIC_DOCLING_INTERNAL_SECRET", "top-secret-token")
    client = TestClient(create_app(DoclingDocumentExtractor(converter_factory=lambda: _StubConverter())))
    resp = client.post(
        "/api/v1/extract",
        files={"file": ("inv.png", b"\x89PNG\r\n", "image/png")},
        data={"content_type": "image/png"},
    )
    assert resp.status_code == 401


def test_extract_normalizes_image_invoice_with_tables_and_page_spans(monkeypatch):
    monkeypatch.setenv("RATVIC_DOCLING_INTERNAL_SECRET", "top-secret-token")
    client = TestClient(create_app(DoclingDocumentExtractor(converter_factory=lambda: _StubConverter())))
    resp = client.post(
        "/api/v1/extract",
        headers={"X-Internal-Service-Secret": "top-secret-token"},
        files={"file": ("inv.png", b"\x89PNG\r\n\x1a\ncontent", "image/png")},
        data={"content_type": "image/png", "organization_id": "org-1", "document_id": "doc-1"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["engine"] == "DOCLING_OCR"
    assert data["ocrUsed"] is True
    assert data["pageCount"] == 2
    assert len(data["pageSpans"]) == 2
    assert data["tables"][0]["rowCount"] == 2
    assert "Invoice INV-402" in data["extractedText"]


def test_extract_rejects_unsupported_mime_and_oversized_payload(monkeypatch):
    monkeypatch.delenv("RATVIC_DOCLING_INTERNAL_SECRET", raising=False)
    client = TestClient(create_app(DoclingDocumentExtractor(max_file_bytes=10, converter_factory=lambda: _StubConverter())))

    bad_mime = client.post(
        "/api/v1/extract",
        files={"file": ("notes.txt", b"hello", "text/plain")},
        data={"content_type": "text/plain"},
    )
    assert bad_mime.status_code == 422

    too_big = client.post(
        "/api/v1/extract",
        files={"file": ("scan.pdf", b"%PDF-" + b"A" * 20, "application/pdf")},
        data={"content_type": "application/pdf"},
    )
    assert too_big.status_code == 422


def test_extract_truncates_oversized_text():
    huge_text = "A" * (MAX_EXTRACTED_CHARS + 500)
    extractor = DoclingDocumentExtractor(converter_factory=lambda: _StubConverter(text=huge_text, page_count=1))
    result = extractor.extract_bytes(b"%PDF-1.4 sample", "application/pdf", "big.pdf")
    assert result.text_truncated is True
    assert len(result.extracted_text) == MAX_EXTRACTED_CHARS
