// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, FileText, ShieldCheck } from "lucide-react";
import { apiClient, ApiError } from "../lib/api";

type CandidateField = { value?: string; confidence?: number; evidence?: string; sourceVerified?: boolean };
type ReviewCandidate = {
  documentType?: string;
  fields?: Record<string, CandidateField>;
  lineItems?: Array<Record<string, unknown>>;
};

function fieldValue(fields: Record<string, CandidateField>, key: string): string {
  return String(fields[key]?.value ?? "");
}

function cleanDecimalInput(value: string): string {
  return value.replace(/[,\s]+/g, "").trim();
}

export default function StructuredDocumentReviewPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [documentType, setDocumentType] = useState("INVOICE");
  const [documentNumber, setDocumentNumber] = useState("");
  const [vendorName, setVendorName] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [totalAmount, setTotalAmount] = useState("");
  const [subtotalAmount, setSubtotalAmount] = useState("0.00");
  const [taxAmount, setTaxAmount] = useState("0.00");
  const [discountTotal, setDiscountTotal] = useState("0.00");
  const [supplierGstin, setSupplierGstin] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [lineItemsJson, setLineItemsJson] = useState("[]");
  const [fileUrl, setFileUrl] = useState("");
  const [fileMime, setFileMime] = useState("");
  const [fileError, setFileError] = useState("");
  const [error, setError] = useState("");

  const candidateQuery = useQuery({
    queryKey: ["app", "structured-candidate", id],
    queryFn: () => apiClient.app.getStructuredCandidate(id),
    enabled: Boolean(id),
  });
  const candidate = candidateQuery.data;
  const ai = (candidate?.candidate || {}) as ReviewCandidate;
  const fields = ai.fields || {};

  useEffect(() => {
    if (!candidate) return;
    const rawDocType = String(ai.documentType || candidate.document.documentType || "VENDOR_INVOICE").toUpperCase();
    const inferredType = ["PURCHASE_ORDER", "GOODS_RECEIPT", "PACKING_LIST", "VENDOR_INVOICE"].includes(rawDocType)
      ? rawDocType
      : "VENDOR_INVOICE";
    setDocumentType(inferredType);
    setDocumentNumber(fieldValue(fields, inferredType === "PURCHASE_ORDER" ? "purchaseOrderNumber" : "invoiceNumber")
      || String(candidate.document.documentNumber || ""));
    setVendorName(fieldValue(fields, "supplierName") || String(candidate.document.vendorName || ""));
    setCurrency(fieldValue(fields, "currency") || String(candidate.document.currency || "INR"));
    setTotalAmount(cleanDecimalInput(fieldValue(fields, "totalAmount") || String(candidate.document.totalAmount ?? "")));
    setSubtotalAmount(cleanDecimalInput(fieldValue(fields, "subtotal") || fieldValue(fields, "subtotalAmount") || String(candidate.document.subtotalAmount ?? "0.00")));
    setTaxAmount(cleanDecimalInput(fieldValue(fields, "taxAmount") || String(candidate.document.taxTotal ?? "0.00")));
    setDiscountTotal(cleanDecimalInput(String(candidate.document.discountTotal ?? "0.00")));
    setSupplierGstin(fieldValue(fields, "supplierGstin") || String(candidate.document.supplierGstin || ""));
    setInvoiceDate(fieldValue(fields, "invoiceDate") || String(candidate.document.invoiceDate || ""));
    setDueDate(fieldValue(fields, "dueDate") || String(candidate.document.dueDate || ""));
    setLineItemsJson(JSON.stringify(ai.lineItems || [], null, 2));
  }, [candidate]);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    apiClient.app.fetchDocumentFileBlob(id).then((result) => {
      objectUrl = result.blobUrl;
      if (active) {
        setFileUrl(objectUrl);
        setFileMime((result.mime || "").toLowerCase());
      } else {
        URL.revokeObjectURL(objectUrl);
      }
    }).catch((err) => {
      if (active) setFileError(err instanceof ApiError ? err.message : "Original file preview is unavailable.");
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);

  const approveMutation = useMutation({
    mutationFn: () => {
      let rawParsed: unknown;
      try {
        rawParsed = JSON.parse(lineItemsJson);
      } catch {
        throw new Error("Line items must be valid JSON syntax.");
      }
      if (!Array.isArray(rawParsed) || rawParsed.length === 0) {
        throw new Error("Provide at least 1 reviewed line item in the JSON array.");
      }
      const parsedLines = rawParsed.map((entry, idx) => {
        if (!entry || typeof entry !== "object") {
          throw new Error(`Line item #${idx + 1} must be an object.`);
        }
        const row = entry as Record<string, unknown>;
        const description = String(row.description ?? "").trim();
        const sku = String(row.sku ?? "").trim() || `ITEM-${idx + 1}`;
        return {
          ...row,
          sku,
          description: description || sku,
          quantity: cleanDecimalInput(String(row.quantity ?? "1")),
          unitPrice: cleanDecimalInput(String(row.unitPrice ?? "0")),
          ...(row.taxRatePct !== undefined && row.taxRatePct !== null && String(row.taxRatePct).trim() !== ""
            ? { taxRatePct: cleanDecimalInput(String(row.taxRatePct)) }
            : {}),
        };
      });
      return apiClient.app.approveStructuredCandidate(id, {
        documentType,
        documentNumber: documentNumber.trim(),
        vendorName: vendorName.trim(),
        currency: currency.trim().toUpperCase(),
        subtotalAmount: cleanDecimalInput(subtotalAmount),
        taxAmount: cleanDecimalInput(taxAmount),
        discountTotal: cleanDecimalInput(discountTotal),
        totalAmount: cleanDecimalInput(totalAmount),
        supplierGstin: supplierGstin.trim() || undefined,
        invoiceDate: invoiceDate || undefined,
        dueDate: dueDate || undefined,
        lineItems: parsedLines,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["app"] });
      await qc.invalidateQueries({ queryKey: ["app", "structured-candidate", id] });
      navigate("/documents");
    },
    onError: (err) => setError(err instanceof Error ? err.message : "Could not approve this document."),
  });

  const evidenceRows = useMemo(() => Object.entries(fields), [candidate]);
  if (candidateQuery.isLoading) {
    return (
      <div className="space-y-3 p-8">
        <h1 className="text-xl font-semibold text-[#E8EDF2]">Structured Document Review</h1>
        <p className="text-sm text-[#94A3B8]">Loading extraction candidate…</p>
      </div>
    );
  }
  if (candidateQuery.isError || !candidate) return (
    <div className="space-y-4 p-8">
      <button onClick={() => navigate("/documents")} className="inline-flex items-center gap-2 text-sm text-[#94A3B8] hover:text-[#E8EDF2]"><ArrowLeft size={16}/> Documents</button>
      <h1 className="text-xl font-semibold text-[#E8EDF2]">Structured Document Review</h1>
      <div role="alert" className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#EF4444]">
        {candidateQuery.error instanceof Error ? candidateQuery.error.message : "No structured candidate is available for this document."}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <button onClick={() => navigate("/documents")} className="mb-3 inline-flex items-center gap-2 text-xs text-[#94A3B8] hover:text-[#E8EDF2]"><ArrowLeft size={14}/> Back to documents</button>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#3DDC97]">HUMAN VERIFICATION REQUIRED</p>
          <h1 className="mt-1 text-2xl font-semibold text-[#E8EDF2]">Review extracted fields</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">AI suggestions are unverified. Compare each value with the original file before approval.</p>
        </div>
        <span className="inline-flex items-center gap-2 border border-[#D97706]/40 bg-[#D97706]/10 px-3 py-2 text-xs text-[#FBBF24]"><ShieldCheck size={14}/> {candidate.reviewStatus}</span>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(420px,0.9fr)]">
        <section className="min-h-[620px] overflow-hidden border border-[#26313B] bg-[#10161D]">
          <div className="flex items-center gap-2 border-b border-[#26313B] px-4 py-3 text-sm font-medium text-[#E8EDF2]"><FileText size={15}/> Original source document</div>
          {fileUrl ? (
            fileMime.startsWith("image/") ? (
              <img src={fileUrl} alt="Original source document" className="max-h-[620px] w-full object-contain bg-[#0B0F14]" />
            ) : (
              <iframe title="Original document" src={fileUrl} className="h-[620px] w-full bg-white" />
            )
          ) : (
            <div className="p-6 text-sm text-[#94A3B8]">{fileError || "Loading original file…"}</div>
          )}
        </section>

        <section className="space-y-5 border border-[#26313B] bg-[#10161D] p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#E8EDF2]">Confirm canonical fields</h2>
            <p className="mt-1 text-xs text-[#94A3B8]">Edit any incorrect suggestion. Approval saves only these reviewed fields.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs text-[#94A3B8]">Document type
              <select value={documentType} onChange={e=>setDocumentType(e.target.value)} className="w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-sm text-[#E8EDF2]">
                <option value="VENDOR_INVOICE">Vendor Invoice</option>
                <option value="PURCHASE_ORDER">Purchase Order</option>
                <option value="GOODS_RECEIPT">Goods Receipt</option>
                <option value="PACKING_LIST">Packing List</option>
              </select>
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">Document number
              <input value={documentNumber} onChange={e=>setDocumentNumber(e.target.value)} className="w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-sm text-[#E8EDF2]"/>
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">Supplier name
              <input value={vendorName} onChange={e=>setVendorName(e.target.value)} className="w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-sm text-[#E8EDF2]"/>
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">Supplier GSTIN / Tax ID
              <input value={supplierGstin} onChange={e=>setSupplierGstin(e.target.value)} className="w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-sm text-[#E8EDF2]"/>
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">Currency
              <input value={currency} maxLength={3} onChange={e=>setCurrency(e.target.value.toUpperCase())} className="w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-sm text-[#E8EDF2]"/>
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">Subtotal amount
              <input inputMode="decimal" value={subtotalAmount} onChange={e=>setSubtotalAmount(e.target.value)} className="w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-sm text-[#E8EDF2]"/>
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">Tax amount (human verified)
              <input inputMode="decimal" value={taxAmount} onChange={e=>setTaxAmount(e.target.value)} className="w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-sm text-[#E8EDF2]"/>
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">Discount total
              <input inputMode="decimal" value={discountTotal} onChange={e=>setDiscountTotal(e.target.value)} className="w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-sm text-[#E8EDF2]"/>
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8] sm:col-span-2">Total amount
              <input inputMode="decimal" value={totalAmount} onChange={e=>setTotalAmount(e.target.value)} className="w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-sm text-[#E8EDF2]"/>
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">Invoice date
              <input type="date" value={invoiceDate} onChange={e=>setInvoiceDate(e.target.value)} className="w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-sm text-[#E8EDF2]"/>
            </label>
            <label className="space-y-1 text-xs text-[#94A3B8]">Due date
              <input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)} className="w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-sm text-[#E8EDF2]"/>
            </label>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#E8EDF2]">AI evidence (read-only)</h3>
            {evidenceRows.length ? evidenceRows.map(([key, value]) => (
              <div key={key} className="border border-[#26313B] bg-[#0B0F14] p-3">
                <div className="flex items-center justify-between gap-2 text-xs"><span className="font-medium text-[#E8EDF2]">{key}</span><span className="font-mono text-[#94A3B8]">{Math.round((value.confidence || 0)*100)}% confidence</span></div>
                <p className="mt-1 text-xs text-[#94A3B8]">Suggested: {value.value || "Not detected"}</p>
                {value.evidence && <blockquote className="mt-2 border-l-2 border-[#007A74] pl-2 text-xs text-[#3DDC97]">“{value.evidence}”</blockquote>}
              </div>
            )) : <p className="text-xs text-[#94A3B8]">No field-level evidence was returned. Enter values manually from the source.</p>}
          </div>

          <label className="block space-y-1 text-xs text-[#94A3B8]">Line items (JSON array; verify against source)
            <textarea rows={6} value={lineItemsJson} onChange={e=>setLineItemsJson(e.target.value)} className="w-full border border-[#26313B] bg-[#0B0F14] p-3 font-mono text-xs text-[#E8EDF2]"/>
          </label>
          {error && <p role="alert" className="border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#EF4444]">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#26313B] pt-4">
            <p className="max-w-[240px] text-[10px] leading-4 text-[#94A3B8]">Approval is attributed to your account and written to the audit log. No ERP write-back occurs.</p>
            <button disabled={candidate.reviewStatus !== "PENDING" || approveMutation.isPending} onClick={()=>{setError("");approveMutation.mutate();}} className="inline-flex items-center gap-2 bg-[#007A74] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#008C83] disabled:cursor-not-allowed disabled:opacity-50">
              <CheckCircle2 size={16}/>{approveMutation.isPending ? "Saving…" : "Approve reviewed fields"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
