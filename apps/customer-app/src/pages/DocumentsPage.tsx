import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  Eye,
  FilePlus2,
  PencilLine,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  Tabs,
  TextInput,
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
  type DataColumn,
} from "../components/ui/DashboardPrimitives";

function inferDocTypeFromFilename(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.includes("grn") || lower.includes("receipt")) return "GOODS_RECEIPT";
  if (lower.includes("pack")) return "PACKING_LIST";
  if (lower.includes("po") || lower.includes("purchase")) return "PURCHASE_ORDER";
  return "VENDOR_INVOICE";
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
  const quickFileRef = useRef<HTMLInputElement>(null);

  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "amount_desc" | "amount_asc">("newest");
  const [search, setSearch] = useState("");

  // Upload workflow state
  const [uploadStage, setUploadStage] = useState<
    "idle" | "uploading" | "validating" | "extracting" | "ready" | "error"
  >("idle");
  const [uploadFileMeta, setUploadFileMeta] = useState<{
    file: File;
    name: string;
    sizeKb: number;
    url: string;
    mime: string;
  } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [sessionFiles, setSessionFiles] = useState<
    Record<string, { url: string; mime: string; name: string }>
  >({});

  // Manual Entry Modal state
  const [manualOpen, setManualOpen] = useState(false);
  const [mType, setMType] = useState("VENDOR_INVOICE");
  const [mNumber, setMNumber] = useState("INV-2026-991");
  const [mVendor, setMVendor] = useState("Apex Industrial Valves");
  const [mCurrency, setMCurrency] = useState("INR");
  const [mSku, setMSku] = useState("VALVE-SS316");
  const [mDesc, setMDesc] = useState("SS316 High-Pressure Check Valve");
  const [mQty, setMQty] = useState("100");
  const [mPrice, setMPrice] = useState("478.00");
  const [savingManual, setSavingManual] = useState(false);

  // Two-column Document Detail Workspace state
  const [inspectDoc, setInspectDoc] = useState<DocumentRecordItem | null>(null);
  const [viewerZoom, setViewerZoom] = useState(100);
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editType, setEditType] = useState("");
  const [editNumber, setEditNumber] = useState("");
  const [editVendor, setEditVendor] = useState("");
  const [editCurrency, setEditCurrency] = useState("INR");
  const [editLines, setEditLines] = useState<LineItemInput[]>([]);

  const [toast, setToast] = useState<{
    variant: "success" | "error" | "info";
    title: string;
    description?: string;
  } | null>(null);

  const { data: docs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "documents"],
    queryFn: apiClient.app.getDocuments,
  });

  const processUploadFile = async (file: File) => {
    const allowed = ["application/pdf", "image/png", "image/jpeg", "image/jpg"];
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    const url = URL.createObjectURL(file);
    const mime =
      file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png");

    setUploadFileMeta({ file, name: file.name, sizeKb, url, mime });
    setUploadError(null);
    setUploadStage("uploading");

    if (!allowed.includes(file.type) && !/\.(pdf|png|jpe?g)$/i.test(file.name)) {
      setUploadStage("error");
      setUploadError("Unsupported file format. Upload a PDF, PNG, JPG, or JPEG file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadStage("error");
      setUploadError("File exceeds the 10 MB maximum upload size.");
      return;
    }

    setUploadStage("validating");

    const baseNumber =
      file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-zA-Z0-9-_]+/g, "-")
        .toUpperCase()
        .slice(0, 32) || `DOC-${Date.now()}`;
    const docType = inferDocTypeFromFilename(file.name);

    try {
      setUploadStage("extracting");
      const created = await apiClient.app.createDocument({
        documentType: docType,
        documentNumber: baseNumber,
        vendorName: "Pending Supplier Review",
        currency: "INR",
        lineItems: [
          {
            sku: baseNumber,
            description: `Uploaded source file (${file.name})`,
            quantity: 1,
            unitPrice: 0,
          },
        ],
      });

      setSessionFiles((prev) => ({
        ...prev,
        [created.documentNumber.toUpperCase()]: { url, mime, name: file.name },
      }));
      await qc.invalidateQueries({ queryKey: ["app"] });
      setUploadStage("ready");
      setToast({
        variant: "success",
        title: `Document ${created.documentNumber} ready for review`,
        description: "Click Review on any row to inspect the scan and verify supplier details.",
      });
    } catch (err) {
      setUploadStage("error");
      setUploadError(
        err instanceof ApiError ? err.message : "Document upload and extraction failed."
      );
    }
  };

  const handleManualSave = async () => {
    if (!mNumber.trim() || !mVendor.trim()) {
      setToast({
        variant: "error",
        title: "Missing required fields",
        description: "Document number and supplier name are required.",
      });
      return;
    }
    setSavingManual(true);
    try {
      const created = await apiClient.app.createDocument({
        documentType: mType,
        documentNumber: mNumber.trim(),
        vendorName: mVendor.trim(),
        currency: mCurrency.trim().toUpperCase() || "INR",
        lineItems: [
          {
            sku: mSku.trim() || "ITEM-1",
            description: mDesc.trim() || `${mVendor.trim()} Line Item`,
            quantity: Number(mQty) || 1,
            unitPrice: Number(mPrice) || 0,
          },
        ],
      });
      setManualOpen(false);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: `${formatDocTypeLabel(created.documentType)} ${created.documentNumber} added`,
      });
    } catch (err) {
      setToast({
        variant: "error",
        title: "Could not save document",
        description: err instanceof ApiError ? err.message : "Submission failed.",
      });
    } finally {
      setSavingManual(false);
    }
  };

  const openDocumentWorkspace = (doc: DocumentRecordItem) => {
    setViewerZoom(100);
    setEditing(false);
    setEditType(doc.documentType);
    setEditNumber(doc.documentNumber);
    setEditVendor(doc.vendorName);
    setEditCurrency(doc.currency);
    setEditLines(
      doc.lineItems && doc.lineItems.length > 0
        ? doc.lineItems.map((l) => ({ ...l }))
        : [{ sku: "ITEM-1", description: doc.vendorName, quantity: 1, unitPrice: doc.totalAmount }]
    );
    setInspectDoc(doc);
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
        extractionStatus: "VERIFIED",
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

  const counts = useMemo(
    () => ({
      ALL: docs.length,
      PURCHASE_ORDER: docs.filter((d) => d.documentType === "PURCHASE_ORDER").length,
      VENDOR_INVOICE: docs.filter((d) => d.documentType === "VENDOR_INVOICE").length,
      GOODS_RECEIPT: docs.filter((d) => d.documentType === "GOODS_RECEIPT").length,
      PACKING_LIST: docs.filter((d) => d.documentType === "PACKING_LIST").length,
    }),
    [docs]
  );

  const visibleDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = docs.filter((d) => {
      const matchType = typeFilter === "ALL" || d.documentType === typeFilter;
      const matchStatus =
        statusFilter === "ALL" || d.extractionStatus.toUpperCase() === statusFilter;
      const matchSearch =
        !q ||
        d.documentNumber.toLowerCase().includes(q) ||
        d.vendorName.toLowerCase().includes(q) ||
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
  }, [docs, typeFilter, statusFilter, search, sortBy]);

  const columns: DataColumn<DocumentRecordItem>[] = [
    {
      key: "documentNumber",
      header: "Document Number",
      sortValue: (d) => d.documentNumber,
      render: (d) => (
        <span className="font-mono font-medium text-[#E8EDF2]">{d.documentNumber}</span>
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
          {d.lineItems?.length ? `${d.lineItems.length} item${d.lineItems.length === 1 ? "" : "s"} (${d.lineItems[0].sku})` : "Summary"}
        </span>
      ),
    },
    {
      key: "totalAmount",
      header: "Amount",
      sortValue: (d) => d.totalAmount,
      render: (d) => (
        <span className="font-mono font-medium text-[#3DDC97]">
          {d.currency} {d.totalAmount.toFixed(2)}
        </span>
      ),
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
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openDocumentWorkspace(d);
            }}
            className="inline-flex items-center gap-1 rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-[11px] text-[#E8EDF2] hover:border-[#007A74]"
          >
            <Eye className="h-3 w-3 text-[#3DDC97]" /> Review
          </button>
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
        description="Manage your purchase orders, supplier invoices, and goods receipt documents in one secure workspace."
        actions={
          <>
            <SecondaryButton type="button" onClick={() => setManualOpen(true)} className="py-2 text-xs">
              <FilePlus2 className="h-3.5 w-3.5" /> Add Document Details Manually
            </SecondaryButton>
            <PrimaryButton
              type="button"
              onClick={() => quickFileRef.current?.click()}
              className="py-2 text-xs"
            >
              <Upload className="h-3.5 w-3.5" /> Upload Document
            </PrimaryButton>
            <input
              ref={quickFileRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void processUploadFile(f);
                e.currentTarget.value = "";
              }}
            />
          </>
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

      {/* Primary Drag-and-Drop Upload Panel */}
      <UploadDropzone
        onFileSelected={(f) => void processUploadFile(f)}
        processingStage={uploadStage}
        selectedFileName={uploadFileMeta?.name}
        selectedFileSizeKb={uploadFileMeta?.sizeKb}
        errorMessage={uploadError}
        onRetry={uploadFileMeta ? () => void processUploadFile(uploadFileMeta.file) : undefined}
      />

      {/* Category Tabs */}
      <Tabs
        items={[
          { id: "ALL", label: `All Documents (${counts.ALL})` },
          { id: "PURCHASE_ORDER", label: `Purchase Orders (${counts.PURCHASE_ORDER})` },
          { id: "VENDOR_INVOICE", label: `Vendor Invoices (${counts.VENDOR_INVOICE})` },
          { id: "GOODS_RECEIPT", label: `Goods Receipts (${counts.GOODS_RECEIPT})` },
          { id: "PACKING_LIST", label: `Packing Lists (${counts.PACKING_LIST})` },
        ]}
        activeId={typeFilter}
        onChange={setTypeFilter}
      />

      {/* Filter & Search Bar */}
      <FilterBar
        rightSlot={
          <>
            <select
              aria-label="Filter by processing status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
            >
              <option value="ALL">All Statuses</option>
              <option value="EXTRACTED">Ready for Review</option>
              <option value="VERIFIED">Verified</option>
              <option value="PROCESSING">Processing</option>
              <option value="FAILED">Failed</option>
            </select>
            <select
              aria-label="Sort documents"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "newest" | "oldest" | "amount_desc" | "amount_asc")
              }
              className="rounded-md border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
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
          placeholder="Search document #, supplier, or SKU..."
          className="w-full sm:w-72"
        />
      </FilterBar>

      {/* Documents Table */}
      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState description="Could not load workspace documents." onRetry={() => void refetch()} />
      ) : visibleDocs.length === 0 ? (
        <EmptyState
          title="Your document workspace is ready."
          description="Upload your first purchase order or supplier invoice above, or add document details manually."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <PrimaryButton
                type="button"
                className="py-2 text-xs"
                onClick={() => quickFileRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" /> Upload Document
              </PrimaryButton>
              <SecondaryButton
                type="button"
                className="py-2 text-xs"
                onClick={() => setManualOpen(true)}
              >
                Add Manually
              </SecondaryButton>
            </div>
          }
        />
      ) : (
        <DataTable
          data={visibleDocs}
          columns={columns}
          rowKey={(d) => d.id}
          pageSize={8}
          onRowClick={openDocumentWorkspace}
        />
      )}

      {/* Secondary Manual Entry Modal */}
      <Modal
        open={manualOpen}
        title="Add Document Details Manually"
        onClose={() => setManualOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-xs text-[#94A3B8]">
            Create a structured purchase order, supplier invoice, or goods receipt record directly.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              id="m-doc-type"
              label="Document Type"
              value={mType}
              onChange={(e) => setMType(e.target.value)}
            >
              <option value="VENDOR_INVOICE">Vendor Invoice</option>
              <option value="PURCHASE_ORDER">Purchase Order</option>
              <option value="GOODS_RECEIPT">Goods Receipt</option>
              <option value="PACKING_LIST">Packing List</option>
            </SelectField>
            <TextInput
              id="m-doc-num"
              label="Document Number"
              value={mNumber}
              onChange={(e) => setMNumber(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <TextInput
                id="m-doc-vendor"
                label="Supplier Name"
                value={mVendor}
                onChange={(e) => setMVendor(e.target.value)}
              />
            </div>
            <TextInput
              id="m-doc-ccy"
              label="Currency"
              value={mCurrency}
              onChange={(e) => setMCurrency(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput
              id="m-doc-sku"
              label="Line Item SKU"
              value={mSku}
              onChange={(e) => setMSku(e.target.value)}
            />
            <TextInput
              id="m-doc-desc"
              label="Item Description"
              value={mDesc}
              onChange={(e) => setMDesc(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput
              id="m-doc-qty"
              label="Quantity"
              type="number"
              value={mQty}
              onChange={(e) => setMQty(e.target.value)}
            />
            <TextInput
              id="m-doc-price"
              label="Unit Price"
              type="number"
              step="0.01"
              value={mPrice}
              onChange={(e) => setMPrice(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setManualOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton
              type="button"
              disabled={savingManual}
              onClick={() => void handleManualSave()}
            >
              {savingManual ? "Saving..." : "Save Document"}
            </PrimaryButton>
          </div>
        </div>
      </Modal>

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
            className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-md border border-[#26313B] bg-[#141A20] shadow-2xl"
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
                  <SecondaryButton
                    type="button"
                    className="py-1.5 text-xs"
                    onClick={() => setEditing(true)}
                  >
                    <PencilLine className="h-3.5 w-3.5" /> Edit Extracted Details
                  </SecondaryButton>
                ) : (
                  <>
                    <SecondaryButton
                      type="button"
                      className="py-1.5 text-xs"
                      onClick={() => openDocumentWorkspace(inspectDoc)}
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
              {/* Left Panel: PDF / Image / Structured Document Viewer */}
              <div className="bg-[#0B0F14] p-5 lg:col-span-7">
                <DocumentViewer
                  title={`${formatDocTypeLabel(inspectDoc.documentType)} Preview`}
                  documentType={inspectDoc.documentType}
                  documentNumber={inspectDoc.documentNumber}
                  vendorName={inspectDoc.vendorName}
                  currency={inspectDoc.currency}
                  status={inspectDoc.extractionStatus}
                  fileEntry={sessionFiles[inspectDoc.documentNumber.toUpperCase()]}
                  lineItems={inspectDoc.lineItems || []}
                  zoom={viewerZoom}
                  onZoomIn={() => setViewerZoom((z) => Math.min(175, z + 25))}
                  onZoomOut={() => setViewerZoom((z) => Math.max(75, z - 25))}
                  onAttachFile={(f) => {
                    const url = URL.createObjectURL(f);
                    const mime =
                      f.type || (f.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png");
                    setSessionFiles((prev) => ({
                      ...prev,
                      [inspectDoc.documentNumber.toUpperCase()]: { url, mime, name: f.name },
                    }));
                  }}
                />
              </div>

              {/* Right Panel: Extracted Metadata & Editable Corrections */}
              <div className="space-y-5 p-5 lg:col-span-5">
                <div className="rounded-md border border-[#26313B] bg-[#0B0F14] p-4 space-y-3">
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
                      value={`${editing ? editCurrency : inspectDoc.currency} ${(editing
                        ? editedTotal
                        : inspectDoc.totalAmount
                      ).toFixed(2)}`}
                      mono
                    />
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
                            { sku: `ITEM-${prev.length + 1}`, description: "Line Item", quantity: 1, unitPrice: 0 },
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
                          className="grid grid-cols-12 gap-2 rounded border border-[#26313B] bg-[#0B0F14] p-2.5"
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
                            className="col-span-4 rounded border border-[#26313B] bg-[#141A20] px-2 py-1 font-mono text-xs text-[#E8EDF2]"
                          />
                          <input
                            aria-label={`Quantity ${idx + 1}`}
                            type="number"
                            value={li.quantity}
                            onChange={(e) =>
                              setEditLines((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, quantity: Number(e.target.value) || 0 } : item
                                )
                              )
                            }
                            placeholder="Qty"
                            className="col-span-3 rounded border border-[#26313B] bg-[#141A20] px-2 py-1 font-mono text-xs text-[#E8EDF2]"
                          />
                          <input
                            aria-label={`Unit Price ${idx + 1}`}
                            type="number"
                            step="0.01"
                            value={li.unitPrice}
                            onChange={(e) =>
                              setEditLines((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, unitPrice: Number(e.target.value) || 0 } : item
                                )
                              )
                            }
                            placeholder="Price"
                            className="col-span-4 rounded border border-[#26313B] bg-[#141A20] px-2 py-1 font-mono text-xs text-[#E8EDF2]"
                          />
                          <button
                            type="button"
                            disabled={editLines.length <= 1}
                            onClick={() =>
                              setEditLines((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove line item"
                            className="col-span-1 flex items-center justify-center text-[#94A3B8] hover:text-[#EF4444] disabled:opacity-30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="divide-y divide-[#26313B] rounded-md border border-[#26313B] bg-[#0B0F14]">
                      {(inspectDoc.lineItems || []).length === 0 ? (
                        <p className="p-3 text-xs text-[#94A3B8]">No itemized lines recorded.</p>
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

                <PrimaryButton
                  type="button"
                  className="w-full py-2.5 text-xs"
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
      )}
    </div>
  );
}
