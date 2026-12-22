// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

mod audit;
mod checksum;
mod policy;
mod reconciler;

use axum::{
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use serde::Serialize;
use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::sync::OnceLock;
use std::time::Instant;
use tower_http::trace::TraceLayer;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use crate::audit::{compute_audit_chain, AuditDigestRequest};
use crate::checksum::{verify_document_checksum, DocumentChecksumRequest};
use crate::policy::{evaluate_policy, PolicyEvaluateRequest};
use crate::reconciler::{reconcile, reconcile_batch, BatchReconcileRequest, ReconcileRequest};

static STARTED_AT: OnceLock<Instant> = OnceLock::new();

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HealthResponse {
    status: &'static str,
    service: &'static str,
    version: &'static str,
    decimal_engine: &'static str,
    uptime_seconds: u64,
}

pub fn app() -> Router {
    STARTED_AT.get_or_init(Instant::now);
    Router::new()
        .route("/health", get(health))
        .route("/api/v1/reconcile", post(handle_reconcile))
        .route("/api/v1/batch-reconcile", post(handle_batch_reconcile))
        .route("/api/v1/document-checksum", post(handle_document_checksum))
        .route("/api/v1/policy-evaluate", post(handle_policy))
        .route("/api/v1/audit/digest", post(handle_audit_digest))
        .layer(TraceLayer::new_for_http())
}

async fn health() -> impl IntoResponse {
    let uptime = STARTED_AT
        .get_or_init(Instant::now)
        .elapsed()
        .as_secs();
    (
        StatusCode::OK,
        Json(HealthResponse {
            status: "UP",
            service: "ratvic-rust-engine",
            version: env!("CARGO_PKG_VERSION"),
            decimal_engine: "rust_decimal",
            uptime_seconds: uptime,
        }),
    )
}

async fn handle_reconcile(Json(payload): Json<ReconcileRequest>) -> impl IntoResponse {
    let result = reconcile(&payload);
    (StatusCode::OK, Json(result))
}

async fn handle_policy(Json(payload): Json<PolicyEvaluateRequest>) -> impl IntoResponse {
    let result = evaluate_policy(&payload);
    (StatusCode::OK, Json(result))
}

async fn handle_batch_reconcile(Json(payload): Json<BatchReconcileRequest>) -> impl IntoResponse {
    if payload.items.is_empty() || payload.items.len() > 100 {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "code": "INVALID_BATCH_SIZE",
                "message": "Provide between 1 and 100 reconciliation items per batch."
            })),
        )
            .into_response();
    }
    let result = reconcile_batch(&payload.items);
    (StatusCode::OK, Json(result)).into_response()
}

async fn handle_document_checksum(
    Json(payload): Json<DocumentChecksumRequest>,
) -> impl IntoResponse {
    let result = verify_document_checksum(&payload);
    (StatusCode::OK, Json(result))
}

async fn handle_audit_digest(Json(payload): Json<AuditDigestRequest>) -> impl IntoResponse {
    let result = compute_audit_chain(&payload);
    (StatusCode::OK, Json(result))
}

fn resolve_bind_addr() -> SocketAddr {
    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|v| v.trim().parse().ok())
        .unwrap_or(8081);

    let host: IpAddr = std::env::var("RUST_BIND_HOST")
        .ok()
        .and_then(|v| v.trim().parse().ok())
        .unwrap_or(IpAddr::V4(Ipv4Addr::UNSPECIFIED));

    SocketAddr::new(host, port)
}

fn main() {
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "ratvic_rust_engine=info,tower_http=info".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    STARTED_AT.get_or_init(Instant::now);

    let worker_threads: usize = std::env::var("RUST_WORKER_THREADS")
        .ok()
        .and_then(|v| v.trim().parse().ok())
        .map(|n: usize| n.clamp(1, 16))
        .unwrap_or(4);

    let runtime = tokio::runtime::Builder::new_multi_thread()
        .worker_threads(worker_threads)
        .enable_all()
        .build()
        .expect("failed to construct Tokio runtime");

    runtime.block_on(async {
        let addr = resolve_bind_addr();
        tracing::info!(
            "RATVIC deterministic Rust engine listening on {} (workers={})",
            addr,
            worker_threads
        );
        let listener = tokio::net::TcpListener::bind(addr)
            .await
            .expect("failed to bind TCP listener");
        axum::serve(listener, app())
            .await
            .expect("axum server terminated unexpectedly");
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::Body;
    use axum::http::Request;
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    #[tokio::test]
    async fn health_endpoint_returns_up() {
        let response = app()
            .oneshot(Request::builder().uri("/health").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::OK);
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        let json: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(json["status"], "UP");
        assert_eq!(json["service"], "ratvic-rust-engine");
        assert_eq!(json["decimalEngine"], "rust_decimal");
        assert!(json["version"].as_str().is_some());
        assert!(json["uptimeSeconds"].is_u64());
    }

    #[tokio::test]
    async fn reconcile_endpoint_executes_decimal_check() {
        let body = serde_json::json!({
            "tenantId": "t1",
            "purchaseOrderNumber": "PO-1",
            "invoiceNumber": "INV-1",
            "currency": "USD",
            "poLines": [{"sku": "SKU-1", "description": "Steel Bearing", "quantity": "10", "unitPrice": "12.50"}],
            "invoiceLines": [{"sku": "SKU-1", "description": "Steel Bearing", "quantity": "10", "unitPrice": "12.50"}],
            "poTaxTotal": "12.50",
            "invoiceTaxTotal": "12.50"
        });

        let response = app()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/v1/reconcile")
                    .header("content-type", "application/json")
                    .body(Body::from(body.to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::OK);
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        let json: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(json["decision"], "AUTO_APPROVE");
    }

    #[tokio::test]
    async fn reconcile_endpoint_accepts_explicit_null_optional_fields_from_java_jackson() {
        let body = serde_json::json!({
            "tenantId": "t1",
            "purchaseOrderNumber": "PO-NULL-1",
            "invoiceNumber": "INV-NULL-1",
            "currency": "INR",
            "unitPriceTolerancePct": null,
            "quantityTolerancePct": null,
            "taxToleranceAbs": null,
            "poLines": [{"sku": "SKU-1", "description": "Steel Bearing", "quantity": 10, "unitPrice": 100.00, "taxRatePct": null}],
            "invoiceLines": [{"sku": "SKU-1", "description": "Steel Bearing", "quantity": 10, "unitPrice": 100.00, "taxRatePct": null}],
            "poTaxTotal": 180.00,
            "invoiceTaxTotal": 180.00
        });

        let response = app()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/v1/reconcile")
                    .header("content-type", "application/json")
                    .body(Body::from(body.to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::OK);
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        let json: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(json["decision"], "AUTO_APPROVE");
    }

    #[tokio::test]
    async fn batch_checksum_and_audit_routes_execute_cleanly() {
        let batch_body = serde_json::json!({
            "items": [{
                "tenantId": "t1",
                "purchaseOrderNumber": "PO-B1",
                "invoiceNumber": "INV-B1",
                "currency": "INR",
                "poLines": [{"sku": "SKU-1", "description": "Steel Valve", "quantity": "5", "unitPrice": "100.00"}],
                "invoiceLines": [{"sku": "SKU-1", "description": "Steel Valve", "quantity": "5", "unitPrice": "100.00"}],
                "poTaxTotal": "90.00",
                "invoiceTaxTotal": "90.00"
            }]
        });
        let batch_res = app()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/v1/batch-reconcile")
                    .header("content-type", "application/json")
                    .body(Body::from(batch_body.to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(batch_res.status(), StatusCode::OK);
        let batch_json: serde_json::Value =
            serde_json::from_slice(&batch_res.into_body().collect().await.unwrap().to_bytes())
                .unwrap();
        assert_eq!(batch_json["totalItems"], 1);
        assert_eq!(batch_json["autoApprovedCount"], 1);

        let checksum_body = serde_json::json!({
            "documentNumber": "INV-CHK-1",
            "documentType": "VENDOR_INVOICE",
            "currency": "INR",
            "claimedSubtotal": "500.00",
            "claimedTaxTotal": "90.00",
            "claimedGrandTotal": "590.00",
            "lines": [{"sku": "SKU-1", "description": "Valve", "quantity": "5", "unitPrice": "100.00", "taxRatePct": "18.0"}]
        });
        let chk_res = app()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/v1/document-checksum")
                    .header("content-type", "application/json")
                    .body(Body::from(checksum_body.to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(chk_res.status(), StatusCode::OK);
        let chk_json: serde_json::Value =
            serde_json::from_slice(&chk_res.into_body().collect().await.unwrap().to_bytes())
                .unwrap();
        assert_eq!(chk_json["arithmeticValid"], true);

        let audit_body = serde_json::json!({
            "organizationId": "org-1",
            "actorId": "usr-1",
            "eventType": "DOCUMENT_CHECKSUM_VERIFIED",
            "resourceType": "DOCUMENT",
            "resourceId": "INV-CHK-1",
            "outcome": "PASS",
            "metadata": {"token": "sensitive", "lineCount": 1}
        });
        let audit_res = app()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/v1/audit/digest")
                    .header("content-type", "application/json")
                    .body(Body::from(audit_body.to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(audit_res.status(), StatusCode::OK);
        let audit_json: serde_json::Value =
            serde_json::from_slice(&audit_res.into_body().collect().await.unwrap().to_bytes())
                .unwrap();
        assert_eq!(audit_json["redactedFieldCount"], 1);
    }
}
