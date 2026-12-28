// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  Eye,
  Loader2,
  PencilLine,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  Tabs,
  Toast,
} from "../../../../packages/ui/src";
import type { DocumentRecordItem, LineItemInput } from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";
import {
  DataTable,
  DocumentViewer,
  ExtractionField,
  FilterBar,
  PageHeader,
  SearchInput,
  StatusBadge,
  UploadDropzone,
  ConfirmationDialog,
  type DataColumn,
  type UploadQueueItem,
} from "../components/ui/DashboardPrimitives";

function inferDocTypeFromFilename(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.includes("grn") || lower.includes("receipt")) return "GOODS_RECEIPT";
  if (lower.includes("pack")) return "PACKING_LIST";
  if (lower.includes("po") || lower.includes("purchase")) return "PURCHASE_ORDER";
  return "VENDOR_INVOICE";
}

function inferDocNumberFromFilename(filename: string): string {
  return (
    filename
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9-_]+/g, "-")
      .toUpperCase()
      .slice(0, 40) || `DOC-${Date.now()}`
  );
}

function formatDocTypeLabel(docType: string): string {
  const map: Record<string, string> = {
    PURCHASE_ORDER: "Purchase Order",
    VENDOR_INVOICE: "Vendor Invoice",
    GOODS_RECEIPT: "Goods Receipt",
    PACKING_LIST: "Packing List",
    CONTRACT: "Contract",
  };
  return map[docType] || docType.replace(/_/g, " ");
}

export default function DocumentsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const quickFileRef = useRef<HTMLInputElement>(null);

  const rangeParam = searchParams.get("range") || "all";

  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "amount_desc" | "amount_asc">("newest");
  const [search, setSearch] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<DocumentRecordItem | null>(null);
  const [deletingDocument, setDeletingDocument] = useState(false);
  const [restoringDocId, setRestoringDocId] = useState<string | null>(null);

  // Multi-file upload queue
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [cachedFileUrls, setCachedFileUrls] = useState<
    Record<string, { url: string; mime: string; name: string }>
  >({});
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Two-column Document Detail Workspace state
  const [inspectDoc, setInspectDoc] = useState<DocumentRecordItem | null>(null);
  const [viewerZoom, setViewerZoom] = useState(100);
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [verifyingDocument, setVerifyingDocument] = useState(false);
  const [verifyingChecksum, setVerifyingChecksum] = useState(false);
  const [editType, setEditType] = useState("");
  const [editNumber, setEditNumber] = useState("");
  const [editVendor, setEditVendor] = useState("");
  const [editCurrency, setEditCurrency] = useState("INR");
  const [editSupplierGstin, setEditSupplierGstin] = useState("");
  const [editInvoiceDate, setEditInvoiceDate] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editTaxTotal, setEditTaxTotal] = useState("0");
  const [editDiscountTotal, setEditDiscountTotal] = useState("0");
  const [editLines, setEditLines] = useState<LineItemInput[]>([]);

  const [toast, setToast] = useState<{
    variant: "success" | "error" | "info" | "warning";
    title: string;
    description?: string;
  } | null>(null);

  const { data: org } = useQuery({
    queryKey: ["app", "organization"],
    queryFn: apiClient.app.getOrganization,
  });
  const memberRoleUpper = (org?.memberRole || "").toUpperCase();
  const isViewer = memberRoleUpper === "VIEWER";
  const canStructuredReview = ["OWNER", "ADMIN", "OPERATOR"].includes(memberRoleUpper);

  const { data: docs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "documents"],
    queryFn: apiClient.app.getDocuments,
  });

  const { data: archivedDocs = [], isLoading: archivedLoading, error: archivedError, refetch: refetchArchived } = useQuery({
    queryKey: ["app", "documents", "archived"],
    queryFn: apiClient.app.getArchivedDocuments,
    enabled: typeFilter === "ARCHIVED",
  });

  const cachedUrlsRef = useRef(cachedFileUrls);
  cachedUrlsRef.current = cachedFileUrls;
  useEffect(() => {
    return () => {
      Object.values(cachedUrlsRef.current).forEach((entry) => {
        if (entry?.url) URL.revokeObjectURL(entry.url);
      });
    };
  }, []);

  const updateQueueItem = (id: string, patch: Partial<UploadQueueItem>) => {
    setUploadQueue((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const uploadSingleFile = async (
    itemId: string,
    file: File,
    replaceDuplicate = false
  ) => {
    const mimeByExtension: Record<string, string[]> = {
      pdf: ["application/pdf"],
      png: ["image/png"],
      jpg: ["image/jpeg", "image/jpg"],
      jpeg: ["image/jpeg", "image/jpg"],
    };
    updateQueueItem(itemId, { stage: "validating", errorMessage: undefined });

    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    const expectedMimeTypes = mimeByExtension[extension];
    const validExtension = Boolean(expectedMimeTypes);
    const validMime = !file.type || Boolean(expectedMimeTypes?.includes(file.type.toLowerCase()));
    if (!validExtension || !validMime) {
      updateQueueItem(itemId, {
        stage: "error",
        errorMessage: "Unsupported file. Upload a genuine PDF, PNG, JPG or JPEG file.",
      });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      updateQueueItem(itemId, {
        stage: "error",
        errorMessage: "File exceeds the 10 MB maximum upload size.",
      });
      return;
    }

    const docType = inferDocTypeFromFilename(file.name);
    const docNumber = inferDocNumberFromFilename(file.name);

    // Client-side duplicate warning check before hitting server unless replacing
    const dupExists =
      !replaceDuplicate &&
      docs.some(
        (d) =>
          d.documentType === docType &&
          d.documentNumber.toLowerCase() === docNumber.toLowerCase()
      );
    if (dupExists) {
      updateQueueItem(itemId, {
        stage: "duplicate",
        errorMessage: `A ${formatDocTypeLabel(docType)} numbered '${docNumber}' already exists.`,
      });
      return;
    }

    updateQueueItem(itemId, { stage: "extracting" });

    try {
      const saved = await apiClient.app.uploadDocument(file, {
        documentType: docType,
        documentNumber: docNumber,
        replaceDuplicate,
      });

      const blobUrl = URL.createObjectURL(file);
      const mime =
        file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png");
      setCachedFileUrls((prev) => ({
        ...prev,
        [saved.id]: { url: blobUrl, mime, name: saved.fileName || file.name },
      }));

      updateQueueItem(itemId, { stage: "ready" });
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: `${saved.documentNumber} uploaded and ready for review`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === "DUPLICATE_DOCUMENT") {
        updateQueueItem(itemId, {
          stage: "duplicate",
          errorMessage: err.message,
        });
        return;
      }
      updateQueueItem(itemId, {
        stage: "error",
        errorMessage: err instanceof ApiError ? err.message : "Upload failed. Please retry.",
      });
    }
  };

  const handleFilesSelected = (files: File[]) => {
    const newItems: UploadQueueItem[] = files.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
      fileName: file.name,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
      stage: "uploading",
    }));
    setUploadQueue((prev) => [...newItems, ...prev].slice(0, 12));
    for (const item of newItems) {
      void uploadSingleFile(item.id, item.file, false);
    }
  };

  const openDocumentWorkspace = async (doc: DocumentRecordItem) => {
    setViewerZoom(100);
    setEditing(false);
    setEditType(doc.documentType);
    setEditNumber(doc.documentNumber);
    setEditVendor(doc.vendorName);
    setEditCurrency(doc.currency);
    setEditSupplierGstin(doc.supplierGstin || "");
    setEditInvoiceDate(doc.invoiceDate || "");
    setEditDueDate(doc.dueDate || "");
    setEditTaxTotal(doc.taxTotal != null ? String(doc.taxTotal) : "0");
    setEditDiscountTotal(doc.discountTotal != null ? String(doc.discountTotal) : "0");
    setEditLines((doc.lineItems || []).map((line) => ({ ...line })));
    setInspectDoc(doc);

    if (doc.hasFile && !cachedFileUrls[doc.id]) {
      setLoadingPreview(true);
      try {
        const res = await apiClient.app.fetchDocumentFileBlob(doc.id);
        setCachedFileUrls((prev) => ({
          ...prev,
          [doc.id]: {
            url: res.blobUrl,
            mime: doc.contentType || res.mime,
            name: doc.fileName || `${doc.documentNumber}.pdf`,
          },
        }));
      } catch {
        // Fallback digital view remains available cleanly
      } finally {
        setLoadingPreview(false);
      }
    }
  };

  const saveDocumentCorrections = async () => {
    if (!inspectDoc) return;
    if (!editNumber.trim() || !editVendor.trim()) {
      setToast({
        variant: "error",
        title: "Document number and supplier cannot be empty.",
      });
      return;
    }
    setSavingEdit(true);
    try {
      const updated = await apiClient.app.updateDocument(inspectDoc.id, {
        documentType: editType,
        documentNumber: editNumber.trim(),
        vendorName: editVendor.trim(),
        currency: editCurrency.trim().toUpperCase() || "INR",
        supplierGstin: editSupplierGstin.trim() || undefined,
        invoiceDate: editInvoiceDate || undefined,
        dueDate: editDueDate || undefined,
        taxTotal: Number(editTaxTotal) || 0,
        discountTotal: Number(editDiscountTotal) || 0,
        lineItems: editLines,
      });
      setInspectDoc(updated);
      setEditing(false);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: `Saved corrections for ${updated.documentNumber}`,
        description: "Updates persisted and recorded in workspace audit logs.",
      });
    } catch (err) {
      setToast({
        variant: "error",
        title: "Failed to save changes",
        description: err instanceof ApiError ? err.message : "Permission denied or validation error.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const verifyDocument = async () => {
    if (!inspectDoc) return;
    setVerifyingDocument(true);
    try {
      const verified = await apiClient.app.verifyDocument(inspectDoc.id);
      setInspectDoc(verified);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: "Document verified",
        description: "Human review was recorded in the workspace audit log.",
      });
    } catch (err) {
      setToast({
        variant: "error",
        title: "Document verification failed",
        description: err instanceof ApiError ? err.message : "Complete the review and try again.",
      });
    } finally {
      setVerifyingDocument(false);
    }
  };

  const dateFilteredDocs = useMemo(() => {
    if (rangeParam === "all") return docs;
    const days = rangeParam === "7d" ? 7 : rangeParam === "30d" ? 30 : rangeParam === "90d" ? 90 : null;
    if (!days) return docs;
    const cutoff = Date.now() - days * 86_400_000;
    return docs.filter((d) => {
      const t = Date.parse(d.createdAt);
      return Number.isNaN(t) || t >= cutoff;
    });
  }, [docs, rangeParam]);

  const counts = useMemo(
    () => ({
      ALL: dateFilteredDocs.length,
      PURCHASE_ORDER: dateFilteredDocs.filter((d) => d.documentType === "PURCHASE_ORDER").length,
      VENDOR_INVOICE: dateFilteredDocs.filter((d) => d.documentType === "VENDOR_INVOICE").length,
      GOODS_RECEIPT: dateFilteredDocs.filter((d) => d.documentType === "GOODS_RECEIPT").length,
      PACKING_LIST: dateFilteredDocs.filter((d) => d.documentType === "PACKING_LIST").length,
    }),
    [dateFilteredDocs]
  );

  const visibleDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = dateFilteredDocs.filter((d) => {
      const matchType = typeFilter === "ALL" || d.documentType === typeFilter;
      const matchStatus =
        statusFilter === "ALL" || d.extractionStatus.toUpperCase() === statusFilter;
      const matchSearch =
        !q ||
        d.documentNumber.toLowerCase().includes(q) ||
        d.vendorName.toLowerCase().includes(q) ||
        (d.fileName || "").toLowerCase().includes(q) ||
        (d.lineItems || []).some((li) => li.sku.toLowerCase().includes(q));
      return matchType && matchStatus && matchSearch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "amount_desc") return b.totalAmount - a.totalAmount;
      if (sortBy === "amount_asc") return a.totalAmount - b.totalAmount;
      const ta = Date.parse(a.createdAt) || 0;
      const tb = Date.parse(b.createdAt) || 0;
      return sortBy === "oldest" ? ta - tb : tb - ta;
    });
  }, [dateFilteredDocs, typeFilter, statusFilter, search, sortBy]);

  const restoreDocument = async (doc: DocumentRecordItem) => {
    if (restoringDocId) return;
    setRestoringDocId(doc.id);
    try {
      await apiClient.app.restoreDocument(doc.id);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: "Document restored",
        description: `${doc.documentNumber} is active again in your document workspace.`,
      });
    } catch (err) {
      setToast({
        variant: "error",
        title: "Restore failed",
        description: err instanceof ApiError ? err.message : "Could not restore archived document.",
      });
    } finally {
      setRestoringDocId(null);
    }
  };

  const columns: DataColumn<DocumentRecordItem>[] = [
    {
      key: "documentNumber",
      header: "Document Number",
      sortValue: (d) => d.documentNumber,
      render: (d) => (
        <div>
          <span className="font-mono font-medium text-[#E8EDF2]">{d.documentNumber}</span>
          {d.fileName && (
            <p className="text-[10px] text-[#94A3B8] truncate max-w-[160px]">{d.fileName}</p>
          )}
        </div>
      ),
    },
    {
      key: "documentType",
      header: "Document Type",
      sortValue: (d) => d.documentType,
      render: (d) => (
        <span className="rounded border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 text-[11px] text-[#94A3B8]">
          {formatDocTypeLabel(d.documentType)}
        </span>
      ),
    },
    {
      key: "vendorName",
      header: "Supplier",
      sortValue: (d) => d.vendorName,
      render: (d) => <span className="font-medium text-[#E8EDF2]">{d.vendorName}</span>,
    },
    {
      key: "items",
      header: "Items / Reference",
      render: (d) => (
        <span className="font-mono text-[11px] text-[#94A3B8]">
          {d.lineItems?.length
            ? `${d.lineItems.length} item${d.lineItems.length === 1 ? "" : "s"} (${d.lineItems[0].sku})`
            : "Summary"}
        </span>
      ),
    },
    {
      key: "totalAmount",
      header: "Amount",
      sortValue: (d) => (d.amountState === "MISSING" ? -1 : d.totalAmount),
      render: (d) => {
        if (d.amountState === "MISSING") {
          return <span className="font-mono text-xs text-[#F59E0B]">Pending Extraction</span>;
        }
        if (d.amountState === "UNVERIFIED" && d.totalAmount === 0) {
          return <span className="font-mono text-xs text-[#94A3B8]">Amount Unverified</span>;
        }
        return (
          <span className="font-mono font-medium text-[#3DDC97]">
            {d.currency} {d.totalAmount.toFixed(2)}
          </span>
        );
      },
    },
    {
      key: "createdAt",
      header: "Upload Date",
      sortValue: (d) => Date.parse(d.createdAt) || 0,
      render: (d) => (
        <span className="text-[#94A3B8]">
          {new Date(d.createdAt).toLocaleDateString([], {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </span>
      ),
    },
    {
      key: "status",
      header: "Processing Status",
      sortValue: (d) => d.extractionStatus,
      render: (d) => <StatusBadge status={d.extractionStatus} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (d) => (
        <div className="inline-flex items-center gap-2">
          {canStructuredReview &&
          ((d.extractionStatus || "").includes("TEXT") || (d.extractionStatus || "").includes("STRUCTURED")) ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/documents/${d.id}/structured-review`);
              }}
              className="inline-flex items-center gap-1 rounded border border-[#007A74] bg-[#007A74]/15 px-2.5 py-1 text-[11px] font-medium text-[#3DDC97] hover:bg-[#007A74]/25"
            >
              <Check className="h-3 w-3" /> AI Review
            </button>
          ) : null}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void openDocumentWorkspace(d);
            }}
            className="inline-flex items-center gap-1 rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-[11px] text-[#E8EDF2] hover:border-[#007A74]"
          >
            <Eye className="h-3 w-3 text-[#3DDC97]" /> Review
          </button>
          {!isViewer && (
            <button
              type="button"
              aria-label={`Delete ${d.documentNumber}`}
              onClick={(e) => {
                e.stopPropagation();
                setConfirmDelete(d);
              }}
              className="inline-flex items-center justify-center rounded border border-[#EF4444]/40 bg-[#EF4444]/10 p-1.5 text-[#EF4444] hover:bg-[#EF4444]/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate("/reconciliation", { state: { doc: d } });
            }}
            className="inline-flex items-center gap-1 rounded border border-[#007A74] bg-[#007A74]/15 px-2.5 py-1 text-[11px] font-medium text-[#3DDC97] hover:bg-[#007A74]/25"
          >
            Reconcile <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      ),
    },
  ];

  const editedTotal = editLines.reduce(
    (sum, li) => sum + (Number(li.quantity) || 0) * (Number(li.unitPrice) || 0),
    0
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="DOCUMENT WORKSPACE"
        title="Documents"
        description="Upload PDF or image documents by browsing or dragging them into the secure workspace. Manual record creation is disabled."
        actions={
          !isViewer ? (
            <>
              <PrimaryButton
                type="button"
                onClick={() => quickFileRef.current?.click()}
                className="py-2 text-xs"
              >
                <Upload className="h-3.5 w-3.5" /> Upload Documents
              </PrimaryButton>
              <input
                ref={quickFileRef}
                type="file"
                aria-label="Upload documents"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                className="hidden"
                onChange={(e) => {
                  const list = Array.from(e.target.files || []);
                  if (list.length > 0) handleFilesSelected(list);
                  e.currentTarget.value = "";
                }}
              />
            </>
          ) : undefined
        }
      />

      {toast && (
        <Toast
          variant={toast.variant}
          title={toast.title}
          description={toast.description}
          onDismiss={() => setToast(null)}
        />
      )}

      {/* Multi-File Drag-and-Drop Upload Panel */}
      <UploadDropzone
        onFilesSelected={handleFilesSelected}
        queue={uploadQueue}
        onRetryItem={(id) => {
          const item = uploadQueue.find((u) => u.id === id);
          if (item) void uploadSingleFile(id, item.file, false);
        }}
        onReplaceDuplicate={(id) => {
          const item = uploadQueue.find((u) => u.id === id);
          if (item) void uploadSingleFile(id, item.file, true);
        }}
        onDismissItem={(id) => setUploadQueue((prev) => prev.filter((u) => u.id !== id))}
      />

      {/* Category Tabs */}
      <Tabs
        items={[
          { id: "ALL", label: `All Documents (${counts.ALL})` },
          { id: "PURCHASE_ORDER", label: `Purchase Orders (${counts.PURCHASE_ORDER})` },
          { id: "VENDOR_INVOICE", label: `Vendor Invoices (${counts.VENDOR_INVOICE})` },
          { id: "GOODS_RECEIPT", label: `Goods Receipts (${counts.GOODS_RECEIPT})` },
          { id: "PACKING_LIST", label: `Packing Lists (${counts.PACKING_LIST})` },
          { id: "ARCHIVED", label: "Archived" },
        ]}
        activeId={typeFilter}
        onChange={setTypeFilter}
      />

      {/* Filter & Search Bar */}
      <FilterBar
        rightSlot={
          <>
            {rangeParam !== "all" && (
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.delete("range");
                  setSearchParams(next);
                }}
                className="rounded border border-[#007A74] bg-[#007A74]/15 px-2.5 py-1.5 text-xs text-[#3DDC97]"
              >
                Range: {rangeParam.toUpperCase()} · Show All
              </button>
            )}
            <select
              aria-label="Filter by processing status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING_EXTRACTION">Awaiting Review</option>
              <option value="EXTRACTED">Ready for Review</option>
              <option value="VERIFIED">Verified</option>
              <option value="QUARANTINED">Quarantined</option>
            </select>
            <select
              aria-label="Sort documents"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "newest" | "oldest" | "amount_desc" | "amount_asc")
              }
              className="rounded-xl border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="amount_desc">Amount: High to Low</option>
              <option value="amount_asc">Amount: Low to High</option>
            </select>
          </>
        }
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search doc #, supplier, SKU..."
          ariaLabel="Search documents by number, supplier, filename, or SKU"
          className="w-full sm:w-80"
        />
      </FilterBar>

      {/* Documents Table */}
      {typeFilter === "ARCHIVED" ? (
        archivedLoading ? (
          <LoadingSkeleton rows={4} />
        ) : archivedError ? (
          <ErrorState
            title="Unable to load archived documents"
            description="There was a problem loading archived documents for your workspace."
            onRetry={() => void refetchArchived()}
          />
        ) : archivedDocs.length === 0 ? (
          <EmptyState
            title="No archived documents"
            description="Soft-deleted documents appear here for compliance review and one-click restoration."
          />
        ) : (
          <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
            {archivedDocs.map((doc) => (
              <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                <div className="min-w-0">
                  <p className="font-mono font-medium text-[#E8EDF2]">
                    {doc.documentNumber} · {formatDocTypeLabel(doc.documentType)}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    {doc.vendorName} · {doc.currency} {doc.totalAmount.toFixed(2)}
                    {doc.fileName ? ` · ${doc.fileName}` : ""}
                  </p>
                </div>
                {!isViewer && (
                  <SecondaryButton
                    type="button"
                    disabled={restoringDocId === doc.id}
                    onClick={() => void restoreDocument(doc)}
                    className="py-1.5 text-xs"
                  >
                    <RotateCcw className={`h-3.5 w-3.5 ${restoringDocId === doc.id ? "animate-spin" : ""}`} />
                    {restoringDocId === doc.id ? "Restoring..." : "Restore"}
                  </SecondaryButton>
                )}
              </div>
            ))}
          </div>
        )
      ) : isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState
          title="Unable to load documents"
          description="There was a problem loading documents for your workspace."
          onRetry={() => void refetch()}
        />
      ) : visibleDocs.length === 0 ? (
        <EmptyState
          title={
            docs.length === 0
              ? "Your document workspace is ready."
              : "No documents match your active filters."
          }
          description={
            docs.length === 0
              ? "Upload your first purchase order or supplier invoice above, or add document details manually."
              : "Clear search terms, document type tabs, or date range filters to view all workspace documents."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {docs.length > 0 ? (
                <SecondaryButton
                  type="button"
                  className="py-2 text-xs"
                  onClick={() => {
                    setTypeFilter("ALL");
                    setStatusFilter("ALL");
                    setSearch("");
                    const next = new URLSearchParams(searchParams);
                    next.delete("range");
                    setSearchParams(next);
                  }}
                >
                  Clear All Filters
                </SecondaryButton>
              ) : !isViewer ? (
                <PrimaryButton
                  type="button"
                  className="py-2 text-xs"
                  onClick={() => quickFileRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" /> Upload Document
                </PrimaryButton>
              ) : null}
            </div>
          }
        />
      ) : (
        <DataTable
          data={visibleDocs}
          columns={columns}
          rowKey={(d) => d.id}
          pageSize={8}
          onRowClick={(d) => void openDocumentWorkspace(d)}
        />
      )}

      <ConfirmationDialog
        open={confirmDelete !== null}
        title={confirmDelete ? `Delete document ${confirmDelete.documentNumber}?` : "Delete document?"}
        description="This archives the document from the active workspace. The original file and audit history are retained for recovery and compliance."
        confirmLabel={deletingDocument ? "Archiving..." : "Archive Document"}
        danger
        onCancel={() => {
          if (!deletingDocument) setConfirmDelete(null);
        }}
        onConfirm={async () => {
          if (!confirmDelete || deletingDocument) return;
          setDeletingDocument(true);
          try {
            await apiClient.app.deleteDocument(confirmDelete.id);
            setConfirmDelete(null);
            if (inspectDoc?.id === confirmDelete.id) setInspectDoc(null);
            const cached = cachedFileUrls[confirmDelete.id];
            if (cached?.url) URL.revokeObjectURL(cached.url);
            setCachedFileUrls((prev) => {
              const next = { ...prev };
              delete next[confirmDelete.id];
              return next;
            });
            await qc.invalidateQueries({ queryKey: ["app", "documents"] });
            setToast({
              variant: "success",
              title: "Document archived",
              description: "The document and its file are retained; the archive action was recorded in the audit log.",
            });
          } catch (err) {
            setToast({
              variant: "error",
              title: "Could not delete document",
              description: err instanceof ApiError ? err.message : "Permission denied or deletion failed.",
            });
          } finally {
            setDeletingDocument(false);
          }
        }}
      />

      {/* Two-Column Document Detail Workspace */}
      {inspectDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Document Detail Workspace ${inspectDoc.documentNumber}`}
          onClick={() => setInspectDoc(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#26313B] px-5 py-3.5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#3DDC97]">
                  Document Review Workspace
                </p>
                <h3 className="text-sm font-semibold text-[#E8EDF2]">
                  {inspectDoc.documentNumber} · {inspectDoc.vendorName} (
                  {formatDocTypeLabel(inspectDoc.documentType)})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {!editing ? (
                  !isViewer ? (
                    <>
                      <SecondaryButton
                        type="button"
                        className="py-1.5 text-xs"
                        onClick={() => setEditing(true)}
                      >
                        <PencilLine className="h-3.5 w-3.5" /> Review / Edit Details
                      </SecondaryButton>
                      {!["VERIFIED", "HUMAN_VERIFIED"].includes(inspectDoc.extractionStatus.toUpperCase()) && (
                        <PrimaryButton
                          type="button"
                          className="py-1.5 text-xs"
                          disabled={verifyingDocument || !(inspectDoc.lineItems || []).length}
                          onClick={() => void verifyDocument()}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {verifyingDocument ? "Verifying..." : "Verify Document"}
                        </PrimaryButton>
                      )}
                    </>
                  ) : null
                ) : (
                  <>
                    <SecondaryButton
                      type="button"
                      className="py-1.5 text-xs"
                      onClick={() => void openDocumentWorkspace(inspectDoc)}
                    >
                      Cancel
                    </SecondaryButton>
                    <PrimaryButton
                      type="button"
                      disabled={savingEdit}
                      className="py-1.5 text-xs"
                      onClick={() => void saveDocumentCorrections()}
                    >
                      <Check className="h-3.5 w-3.5" /> {savingEdit ? "Saving..." : "Save Changes"}
                    </PrimaryButton>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setInspectDoc(null)}
                  className="rounded border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="grid flex-1 overflow-y-auto divide-y divide-[#26313B] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              {/* Left Panel: PDF / Image / Digital Preview */}
              <div className="bg-[#0B0F14] p-5 lg:col-span-7">
                {loadingPreview ? (
                  <div className="flex h-64 items-center justify-center gap-2 text-xs text-[#94A3B8]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#3DDC97]" /> Loading stored
                    document file...
                  </div>
                ) : (
                  <DocumentViewer
                    title={`${formatDocTypeLabel(inspectDoc.documentType)} Preview`}
                    documentType={inspectDoc.documentType}
                    documentNumber={inspectDoc.documentNumber}
                    vendorName={inspectDoc.vendorName}
                    currency={inspectDoc.currency}
                    status={inspectDoc.extractionStatus}
                    fileEntry={cachedFileUrls[inspectDoc.id]}
                    lineItems={inspectDoc.lineItems || []}
                    zoom={viewerZoom}
                    onZoomIn={() => setViewerZoom((z) => Math.min(175, z + 25))}
                    onZoomOut={() => setViewerZoom((z) => Math.max(75, z - 25))}
                    onAttachFile={async (f) => {
                      try {
                        const updated = await apiClient.app.uploadDocument(f, {
                          documentType: inspectDoc.documentType,
                          documentNumber: inspectDoc.documentNumber,
                          vendorName: inspectDoc.vendorName,
                          currency: inspectDoc.currency,
                          replaceDuplicate: true,
                        });
                        const url = URL.createObjectURL(f);
                        const mime =
                          f.type ||
                          (f.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png");
                        setCachedFileUrls((prev) => ({
                          ...prev,
                          [updated.id]: { url, mime, name: f.name },
                        }));
                        setInspectDoc(updated);
                        await qc.invalidateQueries({ queryKey: ["app"] });
                        setToast({
                          variant: "success",
                          title: `Attached ${f.name} to ${updated.documentNumber}`,
                        });
                      } catch (err) {
                        setToast({
                          variant: "error",
                          title: "Failed to attach file",
                          description:
                            err instanceof ApiError ? err.message : "Could not upload scan.",
                        });
                      }
                    }}
                  />
                )}
              </div>

              {/* Right Panel: Extracted Metadata & Editable Corrections */}
              <div className="space-y-5 p-5 lg:col-span-5">
                <div className="rounded-2xl border border-[#26313B] bg-[#0B0F14] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#3DDC97]">
                      Extracted Details
                    </p>
                    <StatusBadge status={inspectDoc.extractionStatus} />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <ExtractionField
                      label="Supplier Name"
                      value={editing ? editVendor : inspectDoc.vendorName}
                      editable={editing}
                      onChange={setEditVendor}
                    />
                    <ExtractionField
                      label="Document Number"
                      value={editing ? editNumber : inspectDoc.documentNumber}
                      editable={editing}
                      onChange={setEditNumber}
                      mono
                    />
                    {editing ? (
                      <SelectField
                        id="edit-doc-type"
                        label="Document Type"
                        value={editType}
                        onChange={(e) => setEditType(e.target.value)}
                      >
                        <option value="VENDOR_INVOICE">Vendor Invoice</option>
                        <option value="PURCHASE_ORDER">Purchase Order</option>
                        <option value="GOODS_RECEIPT">Goods Receipt</option>
                        <option value="PACKING_LIST">Packing List</option>
                      </SelectField>
                    ) : (
                      <ExtractionField
                        label="Document Type"
                        value={formatDocTypeLabel(inspectDoc.documentType)}
                      />
                    )}
                    <ExtractionField
                      label="Total Amount"
                      value={
                        !editing && inspectDoc.amountState === "MISSING"
                          ? "Pending Extraction"
                          : `${editing ? editCurrency : inspectDoc.currency} ${(editing
                              ? editedTotal
                              : inspectDoc.totalAmount
                            ).toFixed(2)}`
                      }
                      mono
                    />
                    <ExtractionField
                      label="Supplier GSTIN / Tax ID"
                      value={editing ? editSupplierGstin : inspectDoc.supplierGstin || "—"}
                      editable={editing}
                      onChange={setEditSupplierGstin}
                      mono
                    />
                    <ExtractionField
                      label="Tax Total"
                      value={editing ? editTaxTotal : `${inspectDoc.currency} ${(inspectDoc.taxTotal ?? 0).toFixed(2)}`}
                      editable={editing}
                      onChange={setEditTaxTotal}
                      mono
                    />
                    <ExtractionField
                      label="Discount Total"
                      value={editing ? editDiscountTotal : `${inspectDoc.currency} ${(inspectDoc.discountTotal ?? 0).toFixed(2)}`}
                      editable={editing}
                      onChange={setEditDiscountTotal}
                      mono
                    />
                    <ExtractionField
                      label="Invoice / Doc Date"
                      value={editing ? editInvoiceDate : inspectDoc.invoiceDate || "—"}
                      editable={editing}
                      onChange={setEditInvoiceDate}
                      mono
                    />
                    <ExtractionField
                      label="Due Date"
                      value={editing ? editDueDate : inspectDoc.dueDate || "—"}
                      editable={editing}
                      onChange={setEditDueDate}
                      mono
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[#94A3B8]">
                    <span>Version v{inspectDoc.version ?? 1}</span>
                    <span>·</span>
                    <span>Amount state: {inspectDoc.amountState || "UNVERIFIED"}</span>
                    {inspectDoc.extractionConfidence &&
                      Object.keys(inspectDoc.extractionConfidence).length > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-[#3DDC97]">
                            Confidence signals recorded
                          </span>
                        </>
                      )}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-[#E8EDF2]">Line Items</p>
                    {editing && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditLines((prev) => [
                            ...prev,
                            {
                              sku: `ITEM-${prev.length + 1}`,
                              description: "Line Item",
                              quantity: 1,
                              unitPrice: 0,
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#3DDC97] hover:underline"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Line
                      </button>
                    )}
                  </div>

                  {editing ? (
                    <div className="space-y-2">
                      {editLines.map((li, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-1 gap-2 rounded border border-[#26313B] bg-[#0B0F14] p-2.5 sm:grid-cols-12"
                        >
                          <input
                            aria-label={`SKU ${idx + 1}`}
                            value={li.sku}
                            onChange={(e) =>
                              setEditLines((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, sku: e.target.value } : item
                                )
                              )
                            }
                            placeholder="SKU"
                            className="rounded-xl border border-[#26313B] bg-[#141A20] px-2 py-1 font-mono text-xs text-[#E8EDF2] sm:col-span-3"
                          />
                          <input
                            aria-label={`Description ${idx + 1}`}
                            value={li.description || ""}
                            onChange={(e) =>
                              setEditLines((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, description: e.target.value } : item
                                )
                              )
                            }
                            placeholder="Description"
                            className="rounded-xl border border-[#26313B] bg-[#141A20] px-2 py-1 text-xs text-[#E8EDF2] sm:col-span-4"
                          />
                          <input
                            aria-label={`Quantity ${idx + 1}`}
                            type="number"
                            value={li.quantity}
                            onChange={(e) =>
                              setEditLines((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, quantity: Number(e.target.value) || 0 }
                                    : item
                                )
                              )
                            }
                            placeholder="Qty"
                            className="rounded-xl border border-[#26313B] bg-[#141A20] px-2 py-1 font-mono text-xs text-[#E8EDF2] sm:col-span-2"
                          />
                          <input
                            aria-label={`Unit Price ${idx + 1}`}
                            type="number"
                            step="0.01"
                            value={li.unitPrice}
                            onChange={(e) =>
                              setEditLines((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, unitPrice: Number(e.target.value) || 0 }
                                    : item
                                )
                              )
                            }
                            placeholder="Price"
                            className="rounded-xl border border-[#26313B] bg-[#141A20] px-2 py-1 font-mono text-xs text-[#E8EDF2] sm:col-span-2"
                          />
                          <button
                            type="button"
                            disabled={editLines.length <= 1}
                            onClick={() =>
                              setEditLines((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove line item"
                            className="flex items-center justify-center py-1 text-[#94A3B8] hover:text-[#EF4444] disabled:opacity-30 sm:col-span-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="divide-y divide-[#26313B] rounded-2xl border border-[#26313B] bg-[#0B0F14]">
                      {(inspectDoc.lineItems || []).length === 0 ? (
                        <p className="p-3 text-xs text-[#94A3B8]">No extracted line items yet. Edit the document to enter and review actual line details before verification.</p>
                      ) : (
                        (inspectDoc.lineItems || []).map((li, i) => (
                          <div key={i} className="flex items-center justify-between gap-3 p-3 text-xs">
                            <div>
                              <p className="font-mono font-medium text-[#E8EDF2]">{li.sku}</p>
                              <p className="text-[11px] text-[#94A3B8]">{li.description}</p>
                            </div>
                            <div className="text-right font-mono">
                              <p className="text-[#E8EDF2]">
                                {li.quantity} × {li.unitPrice.toFixed(2)}
                              </p>
                              <p className="text-[11px] text-[#3DDC97]">
                                {inspectDoc.currency} {(li.quantity * li.unitPrice).toFixed(2)}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <SecondaryButton
                    type="button"
                    className="flex-1 py-2.5 text-xs"
                    disabled={verifyingChecksum || !(inspectDoc.lineItems && inspectDoc.lineItems.length > 0)}
                    onClick={async () => {
                      if (!inspectDoc || !inspectDoc.lineItems?.length) return;
                      setVerifyingChecksum(true);
                      try {
                        const sub = Number(
                          inspectDoc.lineItems
                            .reduce((s, l) => s + l.quantity * l.unitPrice, 0)
                            .toFixed(2)
                        );
                        const discount = Number((inspectDoc.discountTotal ?? 0).toFixed(2));
                        const tax = inspectDoc.taxTotal !== undefined && inspectDoc.taxTotal !== null
                          ? Number(inspectDoc.taxTotal.toFixed(2))
                          : Number(Math.max(0, inspectDoc.totalAmount - sub + discount).toFixed(2));
                        const chk = await apiClient.verifyDocumentChecksum({
                          documentNumber: inspectDoc.documentNumber,
                          documentType: inspectDoc.documentType,
                          currency: inspectDoc.currency,
                          claimedSubtotal: sub,
                          claimedTaxTotal: tax > 0 ? tax : 0,
                          claimedGrandTotal: inspectDoc.totalAmount,
                          lines: inspectDoc.lineItems,
                        });
                        setToast({
                          variant: chk.arithmeticValid ? "success" : "warning",
                          title: chk.arithmeticValid
                            ? `Rust Checksum Valid (${chk.canonicalSha256.slice(0, 12)}...)`
                            : `Checksum Discrepancy (${chk.warnings.length} alert)`,
                          description: chk.arithmeticValid
                            ? `Subtotal ${chk.currency} ${chk.computedSubtotal.toFixed(2)} verified in Rust engine.`
                            : chk.warnings[0] || "Line arithmetic mismatch detected.",
                        });
                      } catch (err) {
                        setToast({
                          variant: "error",
                          title: "Checksum check failed",
                          description: err instanceof ApiError ? err.message : "Could not run Rust checksum.",
                        });
                      } finally {
                        setVerifyingChecksum(false);
                      }
                    }}
                  >
                    {verifyingChecksum ? "Verifying..." : "Verify Checksum (Rust)"}
                  </SecondaryButton>
                  <PrimaryButton
                    type="button"
                    className="flex-1 py-2.5 text-xs"
                    onClick={() => {
                      const target = inspectDoc;
                      setInspectDoc(null);
                      navigate("/reconciliation", { state: { doc: target } });
                    }}
                  >
                    Run Purchase Order Matching <ArrowRight className="h-3.5 w-3.5" />
                  </PrimaryButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
