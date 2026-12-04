mod policy;
mod reconciler;

use axum::{
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use serde::Serialize;
use std::net::SocketAddr;
use tower_http::trace::TraceLayer;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use crate::policy::{evaluate_policy, PolicyEvaluateRequest};
use crate::reconciler::{reconcile, ReconcileRequest};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HealthResponse {
    status: &'static str,
    service: &'static str,
    version: &'static str,
}

pub fn app() -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/api/v1/reconcile", post(handle_reconcile))
        .route("/api/v1/policy-evaluate", post(handle_policy))
        .layer(TraceLayer::new_for_http())
}

async fn health() -> impl IntoResponse {
    (
        StatusCode::OK,
        Json(HealthResponse {
            status: "UP",
            service: "ratvic-rust-engine",
            version: env!("CARGO_PKG_VERSION"),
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

#[tokio::main]
async fn main() {
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "ratvic_rust_engine=info,tower_http=info".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(8081);

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    tracing::info!("RATVIC deterministic Rust engine listening on {}", addr);
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("failed to bind TCP listener");
    axum::serve(listener, app())
        .await
        .expect("axum server terminated unexpectedly");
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
}
