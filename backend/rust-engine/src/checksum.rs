// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

use chrono::Utc;
use rust_decimal::Decimal;
use rust_decimal_macros::dec;
use serde::{Deserialize, Deserializer, Serialize};
use sha2::{Digest, Sha256};

use crate::reconciler::LineItem;

fn default_checksum_tolerance() -> Decimal {
    dec!(0.05)
}

fn de_opt_checksum_tol<'de, D>(deserializer: D) -> Result<Decimal, D::Error>
where
    D: Deserializer<'de>,
{
    Ok(Option::<Decimal>::deserialize(deserializer)?.unwrap_or_else(default_checksum_tolerance))
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentChecksumRequest {
    pub document_number: String,
    pub document_type: String,
    pub currency: String,
    pub claimed_subtotal: Decimal,
    pub claimed_tax_total: Decimal,
    pub claimed_grand_total: Decimal,
    #[serde(default = "default_checksum_tolerance", deserialize_with = "de_opt_checksum_tol")]
    pub tolerance_abs: Decimal,
    pub lines: Vec<LineItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentChecksumResponse {
    pub document_number: String,
    pub document_type: String,
    pub currency: String,
    pub arithmetic_valid: bool,
    pub line_count: usize,
    pub computed_subtotal: Decimal,
    pub claimed_subtotal: Decimal,
    pub subtotal_delta: Decimal,
    pub computed_tax_from_lines: Decimal,
    pub claimed_tax_total: Decimal,
    pub tax_delta: Decimal,
    pub computed_grand_total: Decimal,
    pub claimed_grand_total: Decimal,
    pub grand_total_delta: Decimal,
    pub warnings: Vec<String>,
    pub canonical_sha256: String,
    pub evaluated_at_utc: String,
    pub engine_version: String,
}

pub fn verify_document_checksum(req: &DocumentChecksumRequest) -> DocumentChecksumResponse {
    let tolerance = req.tolerance_abs.abs().round_dp(2);
    let mut warnings = Vec::new();
    let mut computed_subtotal = Decimal::ZERO;
    let mut computed_tax_from_lines = Decimal::ZERO;

    if req.lines.is_empty() {
        warnings.push("Document contains zero line items".to_string());
    }

    let mut normalized_lines: Vec<(String, String, String, String)> = Vec::with_capacity(req.lines.len());

    for line in &req.lines {
        if line.quantity <= Decimal::ZERO {
            warnings.push(format!("SKU {} has non-positive quantity {}", line.sku, line.quantity));
        }
        if line.unit_price < Decimal::ZERO {
            warnings.push(format!("SKU {} has negative unit price {}", line.sku, line.unit_price));
        }
        if line.tax_rate_pct < Decimal::ZERO || line.tax_rate_pct > dec!(100) {
            warnings.push(format!(
                "SKU {} has out-of-range tax rate {}%",
                line.sku, line.tax_rate_pct
            ));
        }

        let line_subtotal = (line.quantity * line.unit_price).round_dp(2);
        let line_tax = (line_subtotal * (line.tax_rate_pct / dec!(100))).round_dp(2);
        computed_subtotal += line_subtotal;
        computed_tax_from_lines += line_tax;

        normalized_lines.push((
            line.sku.trim().to_uppercase(),
            line.quantity.round_dp(4).to_string(),
            line.unit_price.round_dp(4).to_string(),
            line_subtotal.to_string(),
        ));
    }

    normalized_lines.sort();

    let computed_subtotal = computed_subtotal.round_dp(2);
    let computed_tax_from_lines = computed_tax_from_lines.round_dp(2);
    let claimed_subtotal = req.claimed_subtotal.round_dp(2);
    let claimed_tax_total = req.claimed_tax_total.round_dp(2);
    let claimed_grand_total = req.claimed_grand_total.round_dp(2);

    let subtotal_delta = (claimed_subtotal - computed_subtotal).round_dp(2);
    if subtotal_delta.abs() > tolerance {
        warnings.push(format!(
            "Claimed subtotal {} {} differs from line sum {} {} by {}",
            claimed_subtotal, req.currency, computed_subtotal, req.currency, subtotal_delta
        ));
    }

    let tax_delta = (claimed_tax_total - computed_tax_from_lines).round_dp(2);
    if req.lines.iter().any(|l| !l.tax_rate_pct.is_zero()) && tax_delta.abs() > tolerance {
        warnings.push(format!(
            "Claimed tax {} {} differs from line tax calculation {} {} by {}",
            claimed_tax_total, req.currency, computed_tax_from_lines, req.currency, tax_delta
        ));
    }

    let computed_grand_total = (computed_subtotal + claimed_tax_total).round_dp(2);
    let grand_total_delta = (claimed_grand_total - computed_grand_total).round_dp(2);
    if grand_total_delta.abs() > tolerance {
        warnings.push(format!(
            "Claimed grand total {} {} differs from expected subtotal + tax {} {} by {}",
            claimed_grand_total, req.currency, computed_grand_total, req.currency, grand_total_delta
        ));
    }

    let arithmetic_valid = warnings.is_empty();

    let canonical = serde_json::json!({
        "documentNumber": req.document_number.trim(),
        "documentType": req.document_type.trim().to_uppercase(),
        "currency": req.currency.trim().to_uppercase(),
        "computedSubtotal": computed_subtotal.to_string(),
        "claimedTaxTotal": claimed_tax_total.to_string(),
        "computedGrandTotal": computed_grand_total.to_string(),
        "arithmeticValid": arithmetic_valid,
        "lines": normalized_lines,
    });
    let mut hasher = Sha256::new();
    hasher.update(canonical.to_string().as_bytes());
    let canonical_sha256 = hex::encode(hasher.finalize());

    DocumentChecksumResponse {
        document_number: req.document_number.clone(),
        document_type: req.document_type.clone(),
        currency: req.currency.clone(),
        arithmetic_valid,
        line_count: req.lines.len(),
        computed_subtotal,
        claimed_subtotal,
        subtotal_delta,
        computed_tax_from_lines,
        claimed_tax_total,
        tax_delta,
        computed_grand_total,
        claimed_grand_total,
        grand_total_delta,
        warnings,
        canonical_sha256,
        evaluated_at_utc: Utc::now().to_rfc3339(),
        engine_version: env!("CARGO_PKG_VERSION").to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn line(sku: &str, qty: Decimal, price: Decimal, tax_pct: Decimal) -> LineItem {
        LineItem {
            sku: sku.to_string(),
            description: format!("Item {}", sku),
            quantity: qty,
            unit_price: price,
            tax_rate_pct: tax_pct,
        }
    }

    #[test]
    fn valid_gst_document_passes_checksum() {
        let req = DocumentChecksumRequest {
            document_number: "INV-2026-801".to_string(),
            document_type: "VENDOR_INVOICE".to_string(),
            currency: "INR".to_string(),
            claimed_subtotal: dec!(10000.00),
            claimed_tax_total: dec!(1800.00),
            claimed_grand_total: dec!(11800.00),
            tolerance_abs: dec!(0.05),
            lines: vec![
                line("VALVE-01", dec!(10), dec!(800.00), dec!(18.0)),
                line("SEAL-02", dec!(40), dec!(50.00), dec!(18.0)),
            ],
        };

        let res = verify_document_checksum(&req);
        assert!(res.arithmetic_valid);
        assert!(res.warnings.is_empty());
        assert_eq!(res.computed_subtotal, dec!(10000.00));
        assert_eq!(res.computed_grand_total, dec!(11800.00));
        assert_eq!(res.canonical_sha256.len(), 64);
    }

    #[test]
    fn tampered_grand_total_is_flagged() {
        let req = DocumentChecksumRequest {
            document_number: "INV-2026-802".to_string(),
            document_type: "VENDOR_INVOICE".to_string(),
            currency: "USD".to_string(),
            claimed_subtotal: dec!(1000.00),
            claimed_tax_total: dec!(100.00),
            claimed_grand_total: dec!(1250.00),
            tolerance_abs: dec!(0.05),
            lines: vec![line("SKU-A", dec!(10), dec!(100.00), dec!(10.0))],
        };

        let res = verify_document_checksum(&req);
        assert!(!res.arithmetic_valid);
        assert_eq!(res.grand_total_delta, dec!(150.00));
        assert!(!res.warnings.is_empty());
    }
}
