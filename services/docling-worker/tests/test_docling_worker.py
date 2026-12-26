# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

from dataclasses import dataclass
import pytest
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


PNG_HEADER = b"\x89PNG\r\n\x1a\n"
PDF_HEADER = b"%PDF-1.4\n"


def test_startup_fails_closed_without_internal_secret(monkeypatch):
    monkeypatch.delenv("RATVIC_DOCLING_INTERNAL_SECRET", raising=False)
    app = create_app(DoclingDocumentExtractor(converter_factory=lambda: _StubConverter()))
    with pytest.raises(RuntimeError, match="RATVIC_DOCLING_INTERNAL_SECRET"):
        with TestClient(app):
            pass

    monkeypatch.setenv("RATVIC_DOCLING_INTERNAL_SECRET", "   ")
    with pytest.raises(RuntimeError, match="RATVIC_DOCLING_INTERNAL_SECRET"):
        with TestClient(app):
            pass


def test_health_endpoint_accessible_without_auth(monkeypatch):
    monkeypatch.setenv("RATVIC_DOCLING_INTERNAL_SECRET", "top-secret-token")
    with TestClient(create_app(DoclingDocumentExtractor(converter_factory=lambda: _StubConverter()))) as client:
        resp = client.get("/health")
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "UP"
        assert body["service"] == "ratvic-docling-worker"
        assert body["authConfigured"] is True


def test_extract_auth_matrix_fail_closed(monkeypatch):
    # Missing env var at request time -> 503 fail-closed
    monkeypatch.delenv("RATVIC_DOCLING_INTERNAL_SECRET", raising=False)
    client = TestClient(create_app(DoclingDocumentExtractor(converter_factory=lambda: _StubConverter())))
    res_missing_env = client.post(
        "/api/v1/extract",
        headers={"X-Internal-Service-Secret": "anything"},
        files={"file": ("inv.png", PNG_HEADER + b"ok", "image/png")},
    )
    assert res_missing_env.status_code == 503

    # Empty env var -> 503 fail-closed
    monkeypatch.setenv("RATVIC_DOCLING_INTERNAL_SECRET", "")
    res_empty_env = client.post(
        "/api/v1/extract",
        headers={"X-Internal-Service-Secret": ""},
        files={"file": ("inv.png", PNG_HEADER + b"ok", "image/png")},
    )
    assert res_empty_env.status_code == 503

    # Valid env var: missing / empty / wrong header -> 401
    monkeypatch.setenv("RATVIC_DOCLING_INTERNAL_SECRET", "top-secret-token")
    for headers in ({}, {"X-Internal-Service-Secret": ""}, {"X-Internal-Service-Secret": "wrong-secret"}):
        resp = client.post(
            "/api/v1/extract",
            headers=headers,
            files={"file": ("inv.png", PNG_HEADER + b"ok", "image/png")},
        )
        assert resp.status_code == 401


def test_extract_valid_pdf_and_image_with_temp_cleanup(monkeypatch, tmp_path):
    monkeypatch.setenv("RATVIC_DOCLING_INTERNAL_SECRET", "top-secret-token")
    with TestClient(
        create_app(
            DoclingDocumentExtractor(converter_factory=lambda: _StubConverter()),
            temp_dir=str(tmp_path),
        )
    ) as client:
        r_img = client.post(
            "/api/v1/extract",
            headers={"X-Internal-Service-Secret": "top-secret-token"},
            files={"file": ("inv.png", PNG_HEADER + b"content", "image/png")},
            data={"content_type": "image/png", "organization_id": "org-1", "document_id": "doc-1"},
        )
        assert r_img.status_code == 200
        assert r_img.json()["engine"] == "DOCLING_OCR"
        assert list(tmp_path.iterdir()) == []

        r_pdf = client.post(
            "/api/v1/extract",
            headers={"X-Internal-Service-Secret": "top-secret-token"},
            files={"file": ("po.pdf", PDF_HEADER + b"body", "application/pdf")},
            data={"content_type": "application/pdf"},
        )
        assert r_pdf.status_code == 200
        assert r_pdf.json()["engine"] == "DOCLING_HYBRID"
        assert list(tmp_path.iterdir()) == []


def test_bounded_upload_limits_413_empty_and_cleanup(monkeypatch, tmp_path):
    monkeypatch.setenv("RATVIC_DOCLING_INTERNAL_SECRET", "top-secret-token")
    max_limit = 64
    with TestClient(
        create_app(
            DoclingDocumentExtractor(max_file_bytes=max_limit, converter_factory=lambda: _StubConverter()),
            temp_dir=str(tmp_path),
        )
    ) as client:
        # 1. Empty upload -> 422
        empty = client.post(
            "/api/v1/extract",
            headers={"X-Internal-Service-Secret": "top-secret-token"},
            files={"file": ("empty.pdf", b"", "application/pdf")},
            data={"content_type": "application/pdf"},
        )
        assert empty.status_code == 422

        # 2. Exact maximum permitted size -> 200
        exact_payload = PDF_HEADER + (b"X" * (max_limit - len(PDF_HEADER)))
        assert len(exact_payload) == max_limit
        exact_resp = client.post(
            "/api/v1/extract",
            headers={"X-Internal-Service-Secret": "top-secret-token"},
            files={"file": ("exact.pdf", exact_payload, "application/pdf")},
            data={"content_type": "application/pdf"},
        )
        assert exact_resp.status_code == 200
        assert list(tmp_path.iterdir()) == []

        # 3. Maximum size + 1 byte -> 413 + temp cleaned
        over_one = PDF_HEADER + (b"X" * (max_limit - len(PDF_HEADER) + 1))
        assert len(over_one) == max_limit + 1
        over_resp = client.post(
            "/api/v1/extract",
            headers={"X-Internal-Service-Secret": "top-secret-token"},
            files={"file": ("over.pdf", over_one, "application/pdf")},
            data={"content_type": "application/pdf"},
        )
        assert over_resp.status_code == 413
        assert list(tmp_path.iterdir()) == []

        # 4. Spoofed / small Content-Length with huge payload -> 413
        spoofed = client.post(
            "/api/v1/extract",
            headers={
                "X-Internal-Service-Secret": "top-secret-token",
                "Content-Length": "10",
            },
            files={"file": ("spoof.pdf", PDF_HEADER + (b"Z" * 512), "application/pdf")},
            data={"content_type": "application/pdf"},
        )
        assert spoofed.status_code == 413
        assert list(tmp_path.iterdir()) == []

        # 5. Unsupported MIME & bad signature -> 422
        bad_mime = client.post(
            "/api/v1/extract",
            headers={"X-Internal-Service-Secret": "top-secret-token"},
            files={"file": ("notes.txt", b"hello", "text/plain")},
            data={"content_type": "text/plain"},
        )
        assert bad_mime.status_code == 422

        bad_sig = client.post(
            "/api/v1/extract",
            headers={"X-Internal-Service-Secret": "top-secret-token"},
            files={"file": ("fake.pdf", b"NOTAPDF_HELLO", "application/pdf")},
            data={"content_type": "application/pdf"},
        )
        assert bad_sig.status_code == 422


def test_large_chunked_upload_streams_and_rejects_with_413(monkeypatch, tmp_path):
    monkeypatch.setenv("RATVIC_DOCLING_INTERNAL_SECRET", "top-secret-token")
    cap = 100 * 1024  # 100 KiB (< 2 chunks of 64 KiB)
    with TestClient(
        create_app(
            DoclingDocumentExtractor(max_file_bytes=cap, converter_factory=lambda: _StubConverter()),
            temp_dir=str(tmp_path),
        )
    ) as client:
        big_payload = PDF_HEADER + (b"A" * (cap + 70_000))
        resp = client.post(
            "/api/v1/extract",
            headers={"X-Internal-Service-Secret": "top-secret-token"},
            files={"file": ("huge.pdf", big_payload, "application/pdf")},
            data={"content_type": "application/pdf"},
        )
        assert resp.status_code == 413
        assert list(tmp_path.iterdir()) == []


def test_extract_truncates_oversized_text():
    huge_text = "A" * (MAX_EXTRACTED_CHARS + 500)
    extractor = DoclingDocumentExtractor(converter_factory=lambda: _StubConverter(text=huge_text, page_count=1))
    result = extractor.extract_bytes(PDF_HEADER + b" sample", "application/pdf", "big.pdf")
    assert result.text_truncated is True
    assert len(result.extracted_text) == MAX_EXTRACTED_CHARS


def test_health_reports_supported_mime_types_and_ocr_usage_not_hardcoded():
    class _NativeOrigin:
        ocr_used = False

    class _NativePdfDoc(_StubDoc):
        origin = _NativeOrigin()

    class _OcrOrigin:
        ocr_used = True

    class _OcrPdfDoc(_StubDoc):
        origin = _OcrOrigin()

    assert DoclingDocumentExtractor._detect_ocr_usage(_NativePdfDoc()) is False
    assert DoclingDocumentExtractor._detect_ocr_usage(_OcrPdfDoc()) is True

    extractor = DoclingDocumentExtractor(
        converter_factory=lambda: type(
            "_C", (), {"convert": lambda _self, _p: type("_R", (), {"document": _NativePdfDoc()})()}
        )()
    )
    res = extractor.extract_bytes(PDF_HEADER + b" selectable text", "application/pdf", "native.pdf")
    assert res.ocr_used is False


def test_health_reports_degraded_if_auth_secret_missing(monkeypatch):
    monkeypatch.delenv("RATVIC_DOCLING_INTERNAL_SECRET", raising=False)
    client = TestClient(create_app(DoclingDocumentExtractor(converter_factory=lambda: _StubConverter())))
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "DEGRADED"
    assert body["authConfigured"] is False
    assert "application/pdf" in body["supportedMimeTypes"]
    assert "image/png" in body["supportedMimeTypes"]


def test_liveness_readiness_disabled_docs_correlation_and_rate_limit(monkeypatch):
    monkeypatch.setenv("RATVIC_DOCLING_INTERNAL_SECRET", "top-secret-token")
    monkeypatch.setenv("RATVIC_ENABLE_API_DOCS", "false")
    monkeypatch.setenv("RATVIC_RATE_LIMIT_RPM", "2")

    # 1. Docs disabled by default + /health/live & /health/ready return 200 + X-Correlation-Id propagated
    with TestClient(create_app(DoclingDocumentExtractor(converter_factory=lambda: _StubConverter()))) as client:
        assert client.get("/docs").status_code == 404
        assert client.get("/openapi.json").status_code == 404
        live = client.get("/health/live", headers={"X-Correlation-Id": "cid-doc-123"})
        assert live.status_code == 200
        assert live.headers["X-Correlation-Id"] == "cid-doc-123"
        assert client.get("/health/ready").status_code == 200

        # Rate limiting enforces 429 on 3rd authenticated call within 1 minute
        for _ in range(2):
            ok = client.post(
                "/api/v1/extract",
                headers={"X-Internal-Service-Secret": "top-secret-token"},
                files={"file": ("po.pdf", PDF_HEADER + b"ok", "application/pdf")},
                data={"content_type": "application/pdf"},
            )
            assert ok.status_code == 200
        throttled = client.post(
            "/api/v1/extract",
            headers={"X-Internal-Service-Secret": "top-secret-token"},
            files={"file": ("po.pdf", PDF_HEADER + b"ok", "application/pdf")},
            data={"content_type": "application/pdf"},
        )
        assert throttled.status_code == 429

    # 2. Readiness returns 503 when auth secret missing at request time
    monkeypatch.delenv("RATVIC_DOCLING_INTERNAL_SECRET", raising=False)
    monkeypatch.setenv("RATVIC_RATE_LIMIT_RPM", "120")
    unready = TestClient(create_app(DoclingDocumentExtractor(converter_factory=lambda: _StubConverter())))
    assert unready.get("/health/live").status_code == 200
    assert unready.get("/health/ready").status_code == 503
