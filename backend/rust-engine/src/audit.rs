// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;

const SECRET_MARKERS: &[&str] = &[
    "password",
    "secret",
    "token",
    "apikey",
    "api_key",
    "privatekey",
    "private_key",
    "authorization",
    "cookie",
    "credential",
    "otp",
    "passphrase",
];

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditDigestRequest {
    pub organization_id: String,
    pub actor_id: String,
    pub event_type: String,
    pub resource_type: String,
    pub resource_id: String,
    pub outcome: String,
    #[serde(default)]
    pub previous_chain_sha256: Option<String>,
    #[serde(default)]
    pub metadata: BTreeMap<String, Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditDigestResponse {
    pub chain_sha256: String,
    pub payload_sha256: String,
    pub previous_chain_sha256: String,
    pub redacted_field_count: usize,
    pub computed_at_utc: String,
    pub engine_version: String,
}

fn contains_secret_marker(key: &str) -> bool {
    let lower = key.to_ascii_lowercase();
    SECRET_MARKERS.iter().any(|marker| lower.contains(marker))
}

fn sanitize_value(value: &Value, redacted: &mut usize) -> Value {
    match value {
        Value::Object(map) => {
            let mut sorted: BTreeMap<String, Value> = BTreeMap::new();
            for (k, v) in map {
                if contains_secret_marker(k) {
                    *redacted += 1;
                    sorted.insert(k.clone(), Value::String("[REDACTED]".to_string()));
                } else {
                    sorted.insert(k.clone(), sanitize_value(v, redacted));
                }
            }
            let mut out = Map::new();
            for (k, v) in sorted {
                out.insert(k, v);
            }
            Value::Object(out)
        }
        Value::Array(items) => Value::Array(items.iter().map(|i| sanitize_value(i, redacted)).collect()),
        other => other.clone(),
    }
}

pub fn compute_audit_chain(req: &AuditDigestRequest) -> AuditDigestResponse {
    let mut redacted_field_count = 0usize;
    let mut clean_meta = Map::new();
    for (k, v) in &req.metadata {
        if contains_secret_marker(k) {
            redacted_field_count += 1;
            clean_meta.insert(k.clone(), Value::String("[REDACTED]".to_string()));
        } else {
            clean_meta.insert(k.clone(), sanitize_value(v, &mut redacted_field_count));
        }
    }

    let previous = req
        .previous_chain_sha256
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("GENESIS")
        .to_string();

    let payload = serde_json::json!({
        "organizationId": req.organization_id.trim(),
        "actorId": req.actor_id.trim(),
        "eventType": req.event_type.trim().to_uppercase(),
        "resourceType": req.resource_type.trim().to_uppercase(),
        "resourceId": req.resource_id.trim(),
        "outcome": req.outcome.trim().to_uppercase(),
        "metadata": Value::Object(clean_meta),
    });

    let mut payload_hasher = Sha256::new();
    payload_hasher.update(payload.to_string().as_bytes());
    let payload_sha256 = hex::encode(payload_hasher.finalize());

    let mut chain_hasher = Sha256::new();
    chain_hasher.update(format!("{}|{}", previous, payload_sha256).as_bytes());
    let chain_sha256 = hex::encode(chain_hasher.finalize());

    AuditDigestResponse {
        chain_sha256,
        payload_sha256,
        previous_chain_sha256: previous,
        redacted_field_count,
        computed_at_utc: Utc::now().to_rfc3339(),
        engine_version: env!("CARGO_PKG_VERSION").to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonical_digest_is_key_order_invariant_and_redacts_secrets() {
        let mut m1 = BTreeMap::new();
        m1.insert("invoiceNumber".to_string(), serde_json::json!("INV-100"));
        m1.insert("apiKey".to_string(), serde_json::json!("secret-live-value"));
        m1.insert("nested".to_string(), serde_json::json!({ "otpCode": "123456", "ok": true }));

        let mut m2 = BTreeMap::new();
        m2.insert("nested".to_string(), serde_json::json!({ "ok": true, "otpCode": "999999" }));
        m2.insert("apiKey".to_string(), serde_json::json!("different-secret"));
        m2.insert("invoiceNumber".to_string(), serde_json::json!("INV-100"));

        let r1 = compute_audit_chain(&AuditDigestRequest {
            organization_id: "org-1".to_string(),
            actor_id: "usr-1".to_string(),
            event_type: "RECONCILIATION_EVALUATED".to_string(),
            resource_type: "INVOICE".to_string(),
            resource_id: "INV-100".to_string(),
            outcome: "AUTO_APPROVE".to_string(),
            previous_chain_sha256: None,
            metadata: m1,
        });

        let r2 = compute_audit_chain(&AuditDigestRequest {
            organization_id: "org-1".to_string(),
            actor_id: "usr-1".to_string(),
            event_type: "RECONCILIATION_EVALUATED".to_string(),
            resource_type: "INVOICE".to_string(),
            resource_id: "INV-100".to_string(),
            outcome: "AUTO_APPROVE".to_string(),
            previous_chain_sha256: None,
            metadata: m2,
        });

        assert_eq!(r1.redacted_field_count, 2);
        assert_eq!(r1.payload_sha256, r2.payload_sha256);
        assert_eq!(r1.chain_sha256, r2.chain_sha256);
        assert_eq!(r1.previous_chain_sha256, "GENESIS");
    }
}
