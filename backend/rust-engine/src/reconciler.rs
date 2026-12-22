// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

use chrono::Utc;
use rust_decimal::Decimal;
use rust_decimal_macros::dec;
use serde::{Deserialize, Deserializer, Serialize};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;

fn de_opt_price_tol<'de, D>(deserializer: D) -> Result<Decimal, D::Error>
where
    D: Deserializer<'de>,
{
    Ok(Option::<Decimal>::deserialize(deserializer)?.unwrap_or_else(default_price_tolerance))
}

fn de_opt_qty_tol<'de, D>(deserializer: D) -> Result<Decimal, D::Error>
where
    D: Deserializer<'de>,
{
    Ok(Option::<Decimal>::deserialize(deserializer)?.unwrap_or_else(default_qty_tolerance))
}

fn de_opt_tax_tol<'de, D>(deserializer: D) -> Result<Decimal, D::Error>
where
    D: Deserializer<'de>,
{
    Ok(Option::<Decimal>::deserialize(deserializer)?.unwrap_or_else(default_tax_tolerance))
}

fn de_opt_zero<'de, D>(deserializer: D) -> Result<Decimal, D::Error>
where
    D: Deserializer<'de>,
{
    Ok(Option::<Decimal>::deserialize(deserializer)?.unwrap_or(Decimal::ZERO))
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReconcileRequest {
    pub tenant_id: String,
    pub purchase_order_number: String,
    pub invoice_number: String,
    pub currency: String,
    #[serde(default = "default_price_tolerance", deserialize_with = "de_opt_price_tol")]
    pub unit_price_tolerance_pct: Decimal,
    #[serde(default = "default_qty_tolerance", deserialize_with = "de_opt_qty_tol")]
    pub quantity_tolerance_pct: Decimal,
    #[serde(default = "default_tax_tolerance", deserialize_with = "de_opt_tax_tol")]
    pub tax_tolerance_abs: Decimal,
    pub po_lines: Vec<LineItem>,
    pub invoice_lines: Vec<LineItem>,
    pub invoice_tax_total: Decimal,
    pub po_tax_total: Decimal,
}

fn default_price_tolerance() -> Decimal {
    dec!(0.50)
}

fn default_qty_tolerance() -> Decimal {
    dec!(0.00)
}

fn default_tax_tolerance() -> Decimal {
    dec!(1.00)
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LineItem {
    pub sku: String,
    pub description: String,
    pub quantity: Decimal,
    pub unit_price: Decimal,
    #[serde(default, deserialize_with = "de_opt_zero")]
    pub tax_rate_pct: Decimal,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ReconciliationDecision {
    AutoApprove,
    ApproveWithinTolerance,
    HoldForHumanApproval,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum LineMatchStatus {
    Matched,
    VarianceWithinTolerance,
    PriceVarianceExceeded,
    QuantityVarianceExceeded,
    MissingPoLine,
    UnbilledPoLine,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LineComparison {
    pub sku: String,
    pub description: String,
    pub po_quantity: Decimal,
    pub invoice_quantity: Decimal,
    pub po_unit_price: Decimal,
    pub invoice_unit_price: Decimal,
    pub po_line_total: Decimal,
    pub invoice_line_total: Decimal,
    pub variance_amount: Decimal,
    pub status: LineMatchStatus,
    pub exception_reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReconcileResponse {
    pub purchase_order_number: String,
    pub invoice_number: String,
    pub currency: String,
    pub decision: ReconciliationDecision,
    pub po_subtotal: Decimal,
    pub invoice_subtotal: Decimal,
    pub po_tax_total: Decimal,
    pub invoice_tax_total: Decimal,
    pub po_grand_total: Decimal,
    pub invoice_grand_total: Decimal,
    pub total_variance: Decimal,
    pub exceptions: Vec<String>,
    pub line_comparisons: Vec<LineComparison>,
    pub audit_digest_sha256: String,
    pub evaluated_at_utc: String,
    pub engine_version: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchReconcileRequest {
    pub items: Vec<ReconcileRequest>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchReconcileResponse {
    pub total_items: usize,
    pub auto_approved_count: usize,
    pub approve_within_tolerance_count: usize,
    pub hold_for_human_approval_count: usize,
    pub total_po_grand_sum: Decimal,
    pub total_invoice_grand_sum: Decimal,
    pub total_net_variance_sum: Decimal,
    pub currencies: Vec<String>,
    pub results: Vec<ReconcileResponse>,
    pub batch_digest_sha256: String,
    pub evaluated_at_utc: String,
    pub engine_version: String,
}

pub fn reconcile(req: &ReconcileRequest) -> ReconcileResponse {
    let mut po_map: BTreeMap<String, Vec<&LineItem>> = BTreeMap::new();
    for line in &req.po_lines {
        po_map.entry(line.sku.trim().to_uppercase()).or_default().push(line);
    }

    let mut inv_map: BTreeMap<String, Vec<&LineItem>> = BTreeMap::new();
    for line in &req.invoice_lines {
        inv_map.entry(line.sku.trim().to_uppercase()).or_default().push(line);
    }

    let mut all_skus: BTreeMap<String, ()> = BTreeMap::new();
    for k in po_map.keys() {
        all_skus.insert(k.clone(), ());
    }
    for k in inv_map.keys() {
        all_skus.insert(k.clone(), ());
    }

    let mut line_comparisons = Vec::new();
    let mut exceptions = Vec::new();
    let mut has_hard_exception = false;
    let mut has_tolerance_variance = false;

    let mut po_subtotal = Decimal::ZERO;
    let mut invoice_subtotal = Decimal::ZERO;

    for sku in all_skus.keys() {
        let po_group = po_map.get(sku);
        let inv_group = inv_map.get(sku);

        match (po_group, inv_group) {
            (Some(po_items), Some(inv_items)) => {
                let po_qty: Decimal = po_items.iter().map(|i| i.quantity).sum();
                let inv_qty: Decimal = inv_items.iter().map(|i| i.quantity).sum();
                let po_line_total: Decimal = po_items
                    .iter()
                    .map(|i| (i.quantity * i.unit_price).round_dp(2))
                    .sum();
                let inv_line_total: Decimal = inv_items
                    .iter()
                    .map(|i| (i.quantity * i.unit_price).round_dp(2))
                    .sum();

                let po_unit = if po_qty.is_zero() {
                    po_items[0].unit_price
                } else {
                    (po_line_total / po_qty).round_dp(4)
                };
                let inv_unit = if inv_qty.is_zero() {
                    inv_items[0].unit_price
                } else {
                    (inv_line_total / inv_qty).round_dp(4)
                };

                po_subtotal += po_line_total;
                invoice_subtotal += inv_line_total;

                let variance_amount = (inv_line_total - po_line_total).round_dp(2);

                let qty_diff_pct = if po_qty.is_zero() {
                    if inv_qty.is_zero() { dec!(0) } else { dec!(100) }
                } else {
                    (((inv_qty - po_qty).abs() / po_qty) * dec!(100)).round_dp(4)
                };

                let price_diff_pct = if po_unit.is_zero() {
                    if inv_unit.is_zero() { dec!(0) } else { dec!(100) }
                } else {
                    (((inv_unit - po_unit).abs() / po_unit) * dec!(100)).round_dp(4)
                };

                let (status, reason) = if qty_diff_pct > req.quantity_tolerance_pct {
                    has_hard_exception = true;
                    let msg = format!(
                        "SKU {} quantity variance {}% exceeds tolerance {}%",
                        sku, qty_diff_pct, req.quantity_tolerance_pct
                    );
                    exceptions.push(msg.clone());
                    (LineMatchStatus::QuantityVarianceExceeded, Some(msg))
                } else if price_diff_pct > req.unit_price_tolerance_pct {
                    has_hard_exception = true;
                    let msg = format!(
                        "SKU {} unit price variance {}% exceeds tolerance {}%",
                        sku, price_diff_pct, req.unit_price_tolerance_pct
                    );
                    exceptions.push(msg.clone());
                    (LineMatchStatus::PriceVarianceExceeded, Some(msg))
                } else if !variance_amount.is_zero() {
                    has_tolerance_variance = true;
                    let msg = format!(
                        "SKU {} variance {} {} within configured tolerance",
                        sku, variance_amount, req.currency
                    );
                    (LineMatchStatus::VarianceWithinTolerance, Some(msg))
                } else {
                    (LineMatchStatus::Matched, None)
                };

                line_comparisons.push(LineComparison {
                    sku: sku.clone(),
                    description: inv_items[0].description.clone(),
                    po_quantity: po_qty,
                    invoice_quantity: inv_qty,
                    po_unit_price: po_unit.round_dp(2),
                    invoice_unit_price: inv_unit.round_dp(2),
                    po_line_total,
                    invoice_line_total: inv_line_total,
                    variance_amount,
                    status,
                    exception_reason: reason,
                });
            }
            (None, Some(inv_items)) => {
                has_hard_exception = true;
                let inv_qty: Decimal = inv_items.iter().map(|i| i.quantity).sum();
                let inv_line_total: Decimal = inv_items
                    .iter()
                    .map(|i| (i.quantity * i.unit_price).round_dp(2))
                    .sum();
                let inv_unit = if inv_qty.is_zero() {
                    inv_items[0].unit_price
                } else {
                    (inv_line_total / inv_qty).round_dp(2)
                };
                invoice_subtotal += inv_line_total;
                let msg = format!(
                    "SKU {} billed on invoice {} without matching PO line",
                    sku, req.invoice_number
                );
                exceptions.push(msg.clone());
                line_comparisons.push(LineComparison {
                    sku: sku.clone(),
                    description: inv_items[0].description.clone(),
                    po_quantity: Decimal::ZERO,
                    invoice_quantity: inv_qty,
                    po_unit_price: Decimal::ZERO,
                    invoice_unit_price: inv_unit,
                    po_line_total: Decimal::ZERO,
                    invoice_line_total: inv_line_total,
                    variance_amount: inv_line_total,
                    status: LineMatchStatus::MissingPoLine,
                    exception_reason: Some(msg),
                });
            }
            (Some(po_items), None) => {
                let po_qty: Decimal = po_items.iter().map(|i| i.quantity).sum();
                let po_line_total: Decimal = po_items
                    .iter()
                    .map(|i| (i.quantity * i.unit_price).round_dp(2))
                    .sum();
                let po_unit = if po_qty.is_zero() {
                    po_items[0].unit_price
                } else {
                    (po_line_total / po_qty).round_dp(2)
                };
                po_subtotal += po_line_total;
                let msg = format!(
                    "SKU {} present on PO {} but omitted from invoice {}",
                    sku, req.purchase_order_number, req.invoice_number
                );
                exceptions.push(msg.clone());
                has_tolerance_variance = true;
                line_comparisons.push(LineComparison {
                    sku: sku.clone(),
                    description: po_items[0].description.clone(),
                    po_quantity: po_qty,
                    invoice_quantity: Decimal::ZERO,
                    po_unit_price: po_unit,
                    invoice_unit_price: Decimal::ZERO,
                    po_line_total,
                    invoice_line_total: Decimal::ZERO,
                    variance_amount: -po_line_total,
                    status: LineMatchStatus::UnbilledPoLine,
                    exception_reason: Some(msg),
                });
            }
            (None, None) => {}
        }
    }

    let tax_diff = (req.invoice_tax_total - req.po_tax_total).abs().round_dp(2);
    if tax_diff > req.tax_tolerance_abs.round_dp(2) {
        has_hard_exception = true;
        exceptions.push(format!(
            "Tax delta {} {} exceeds threshold {} {}",
            tax_diff, req.currency, req.tax_tolerance_abs, req.currency
        ));
    }

    let po_grand_total = (po_subtotal + req.po_tax_total).round_dp(2);
    let invoice_grand_total = (invoice_subtotal + req.invoice_tax_total).round_dp(2);
    let total_variance = (invoice_grand_total - po_grand_total).round_dp(2);

    let decision = if has_hard_exception {
        ReconciliationDecision::HoldForHumanApproval
    } else if has_tolerance_variance || !total_variance.is_zero() {
        ReconciliationDecision::ApproveWithinTolerance
    } else {
        ReconciliationDecision::AutoApprove
    };

    let audit_digest_sha256 = compute_audit_digest(
        req,
        &decision,
        po_grand_total,
        invoice_grand_total,
        total_variance,
        &line_comparisons,
    );

    ReconcileResponse {
        purchase_order_number: req.purchase_order_number.clone(),
        invoice_number: req.invoice_number.clone(),
        currency: req.currency.clone(),
        decision,
        po_subtotal: po_subtotal.round_dp(2),
        invoice_subtotal: invoice_subtotal.round_dp(2),
        po_tax_total: req.po_tax_total.round_dp(2),
        invoice_tax_total: req.invoice_tax_total.round_dp(2),
        po_grand_total,
        invoice_grand_total,
        total_variance,
        exceptions,
        line_comparisons,
        audit_digest_sha256,
        evaluated_at_utc: Utc::now().to_rfc3339(),
        engine_version: env!("CARGO_PKG_VERSION").to_string(),
    }
}

pub fn reconcile_batch(items: &[ReconcileRequest]) -> BatchReconcileResponse {
    let mut results = Vec::with_capacity(items.len());
    let mut auto_approved_count = 0usize;
    let mut approve_within_tolerance_count = 0usize;
    let mut hold_for_human_approval_count = 0usize;
    let mut total_po_grand_sum = Decimal::ZERO;
    let mut total_invoice_grand_sum = Decimal::ZERO;
    let mut total_net_variance_sum = Decimal::ZERO;
    let mut currency_set = std::collections::BTreeSet::new();
    let mut item_digests = Vec::with_capacity(items.len());

    for item in items {
        let res = reconcile(item);
        match res.decision {
            ReconciliationDecision::AutoApprove => auto_approved_count += 1,
            ReconciliationDecision::ApproveWithinTolerance => approve_within_tolerance_count += 1,
            ReconciliationDecision::HoldForHumanApproval => hold_for_human_approval_count += 1,
        }
        total_po_grand_sum += res.po_grand_total;
        total_invoice_grand_sum += res.invoice_grand_total;
        total_net_variance_sum += res.total_variance;
        currency_set.insert(res.currency.trim().to_uppercase());
        item_digests.push(res.audit_digest_sha256.clone());
        results.push(res);
    }

    let canonical = serde_json::json!({
        "totalItems": results.len(),
        "autoApprovedCount": auto_approved_count,
        "approveWithinToleranceCount": approve_within_tolerance_count,
        "holdForHumanApprovalCount": hold_for_human_approval_count,
        "totalPoGrandSum": total_po_grand_sum.round_dp(2).to_string(),
        "totalInvoiceGrandSum": total_invoice_grand_sum.round_dp(2).to_string(),
        "itemDigests": item_digests,
    });
    let mut hasher = Sha256::new();
    hasher.update(canonical.to_string().as_bytes());

    BatchReconcileResponse {
        total_items: results.len(),
        auto_approved_count,
        approve_within_tolerance_count,
        hold_for_human_approval_count,
        total_po_grand_sum: total_po_grand_sum.round_dp(2),
        total_invoice_grand_sum: total_invoice_grand_sum.round_dp(2),
        total_net_variance_sum: total_net_variance_sum.round_dp(2),
        currencies: currency_set.into_iter().collect(),
        results,
        batch_digest_sha256: hex::encode(hasher.finalize()),
        evaluated_at_utc: Utc::now().to_rfc3339(),
        engine_version: env!("CARGO_PKG_VERSION").to_string(),
    }
}

fn compute_audit_digest(
    req: &ReconcileRequest,
    decision: &ReconciliationDecision,
    po_grand_total: Decimal,
    invoice_grand_total: Decimal,
    total_variance: Decimal,
    lines: &[LineComparison],
) -> String {
    let mut hasher = Sha256::new();
    let canonical = serde_json::json!({
        "tenantId": req.tenant_id,
        "po": req.purchase_order_number,
        "invoice": req.invoice_number,
        "currency": req.currency,
        "decision": decision,
        "poGrandTotal": po_grand_total.to_string(),
        "invoiceGrandTotal": invoice_grand_total.to_string(),
        "totalVariance": total_variance.to_string(),
        "lines": lines,
    });
    hasher.update(canonical.to_string().as_bytes());
    hex::encode(hasher.finalize())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_line(sku: &str, qty: Decimal, price: Decimal) -> LineItem {
        LineItem {
            sku: sku.to_string(),
            description: format!("Component {}", sku),
            quantity: qty,
            unit_price: price,
            tax_rate_pct: dec!(18.0),
        }
    }

    #[test]
    fn exact_match_auto_approves_with_deterministic_hash() {
        let req = ReconcileRequest {
            tenant_id: "ratvic-demo".to_string(),
            purchase_order_number: "PO-2026-1041".to_string(),
            invoice_number: "INV-99812".to_string(),
            currency: "INR".to_string(),
            unit_price_tolerance_pct: dec!(0.50),
            quantity_tolerance_pct: dec!(0.00),
            tax_tolerance_abs: dec!(1.00),
            po_lines: vec![sample_line("VALVE-SS316", dec!(120), dec!(450.25))],
            invoice_lines: vec![sample_line("VALVE-SS316", dec!(120), dec!(450.25))],
            po_tax_total: dec!(9725.40),
            invoice_tax_total: dec!(9725.40),
        };

        let r1 = reconcile(&req);
        let r2 = reconcile(&req);
        assert_eq!(r1.decision, ReconciliationDecision::AutoApprove);
        assert_eq!(r1.total_variance, dec!(0.00));
        assert!(r1.exceptions.is_empty());
        assert_eq!(r1.audit_digest_sha256.len(), 64);
        assert_eq!(r1.audit_digest_sha256, r2.audit_digest_sha256);
    }

    #[test]
    fn excessive_price_variance_holds_for_human_approval() {
        let req = ReconcileRequest {
            tenant_id: "ratvic-demo".to_string(),
            purchase_order_number: "PO-2026-1042".to_string(),
            invoice_number: "INV-99813".to_string(),
            currency: "USD".to_string(),
            unit_price_tolerance_pct: dec!(0.50),
            quantity_tolerance_pct: dec!(0.00),
            tax_tolerance_abs: dec!(1.00),
            po_lines: vec![sample_line("SENSOR-TX9", dec!(50), dec!(100.00))],
            invoice_lines: vec![sample_line("SENSOR-TX9", dec!(50), dec!(104.50))],
            po_tax_total: dec!(500.00),
            invoice_tax_total: dec!(522.50),
        };

        let res = reconcile(&req);
        assert_eq!(res.decision, ReconciliationDecision::HoldForHumanApproval);
        assert_eq!(res.line_comparisons[0].status, LineMatchStatus::PriceVarianceExceeded);
        assert!(!res.exceptions.is_empty());
    }

    #[test]
    fn unbilled_or_missing_po_line_is_flagged() {
        let req = ReconcileRequest {
            tenant_id: "ratvic-demo".to_string(),
            purchase_order_number: "PO-2026-1043".to_string(),
            invoice_number: "INV-99814".to_string(),
            currency: "INR".to_string(),
            unit_price_tolerance_pct: dec!(0.50),
            quantity_tolerance_pct: dec!(0.00),
            tax_tolerance_abs: dec!(1.00),
            po_lines: vec![sample_line("GASKET-A1", dec!(10), dec!(50.00))],
            invoice_lines: vec![
                sample_line("GASKET-A1", dec!(10), dec!(50.00)),
                sample_line("SURCHARGE-FRT", dec!(1), dec!(250.00)),
            ],
            po_tax_total: dec!(90.00),
            invoice_tax_total: dec!(90.00),
        };

        let res = reconcile(&req);
        assert_eq!(res.decision, ReconciliationDecision::HoldForHumanApproval);
        assert!(res
            .line_comparisons
            .iter()
            .any(|l| l.status == LineMatchStatus::MissingPoLine));
    }

    #[test]
    fn tax_variance_exceeding_tolerance_holds_for_approval() {
        let req = ReconcileRequest {
            tenant_id: "ratvic-demo".to_string(),
            purchase_order_number: "PO-2026-1044".to_string(),
            invoice_number: "INV-99815".to_string(),
            currency: "INR".to_string(),
            unit_price_tolerance_pct: dec!(0.50),
            quantity_tolerance_pct: dec!(0.00),
            tax_tolerance_abs: dec!(5.00),
            po_lines: vec![sample_line("VALVE-SS316", dec!(10), dec!(100.00))],
            invoice_lines: vec![sample_line("VALVE-SS316", dec!(10), dec!(100.00))],
            po_tax_total: dec!(180.00),
            invoice_tax_total: dec!(210.00),
        };

        let res = reconcile(&req);
        assert_eq!(res.decision, ReconciliationDecision::HoldForHumanApproval);
        assert!(res.exceptions.iter().any(|e| e.to_lowercase().contains("tax")));
    }

    #[test]
    fn batch_reconcile_aggregates_counts_and_deterministic_digest() {
        let ok_req = ReconcileRequest {
            tenant_id: "ratvic-demo".to_string(),
            purchase_order_number: "PO-2026-2001".to_string(),
            invoice_number: "INV-2001".to_string(),
            currency: "INR".to_string(),
            unit_price_tolerance_pct: dec!(0.50),
            quantity_tolerance_pct: dec!(0.00),
            tax_tolerance_abs: dec!(1.00),
            po_lines: vec![sample_line("VALVE-A", dec!(10), dec!(100.00))],
            invoice_lines: vec![sample_line("VALVE-A", dec!(10), dec!(100.00))],
            po_tax_total: dec!(180.00),
            invoice_tax_total: dec!(180.00),
        };
        let hold_req = ReconcileRequest {
            tenant_id: "ratvic-demo".to_string(),
            purchase_order_number: "PO-2026-2002".to_string(),
            invoice_number: "INV-2002".to_string(),
            currency: "INR".to_string(),
            unit_price_tolerance_pct: dec!(0.50),
            quantity_tolerance_pct: dec!(0.00),
            tax_tolerance_abs: dec!(1.00),
            po_lines: vec![sample_line("SENSOR-B", dec!(10), dec!(100.00))],
            invoice_lines: vec![sample_line("SENSOR-B", dec!(10), dec!(115.00))],
            po_tax_total: dec!(180.00),
            invoice_tax_total: dec!(207.00),
        };

        let batch = reconcile_batch(&[ok_req, hold_req]);
        assert_eq!(batch.total_items, 2);
        assert_eq!(batch.auto_approved_count, 1);
        assert_eq!(batch.hold_for_human_approval_count, 1);
        assert_eq!(batch.total_po_grand_sum, dec!(2360.00));
        assert_eq!(batch.total_invoice_grand_sum, dec!(2537.00));
        assert_eq!(batch.total_net_variance_sum, dec!(177.00));
        assert_eq!(batch.batch_digest_sha256.len(), 64);
    }
}
