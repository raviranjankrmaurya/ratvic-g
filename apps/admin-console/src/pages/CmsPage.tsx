// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Eye, FileText, Image as ImageIcon, Plus } from "lucide-react";
import {
  Drawer,
  LoadingSkeleton,
  Modal,
  PrimaryButton,
  SecondaryButton,
  Tabs,
  TextAreaField,
  TextInput,
} from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import type { AdminCmsArticleItem } from "../../../../packages/types/src";
import { AdminPageHeader, ConfirmDialog, FilterToolbar, formatTimestamp, QueryErrorBanner, StatusBadge } from "../components/AdminPrimitives";

export function CmsPage() {
  const qc = useQueryClient();
  const [subTab, setSubTab] = useState("articles");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [pendingArticleStatus, setPendingArticleStatus] = useState<{ id: string; title: string; status: string } | null>(null);
  const [pendingFaqToggle, setPendingFaqToggle] = useState<{ id: string; question: string; status: string } | null>(null);
  const [scheduleDate, setScheduleDate] = useState("");

  // Article authoring / editing state
  const [createOpen, setCreateOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<AdminCmsArticleItem | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [articleForm, setArticleForm] = useState({
    title: "",
    slug: "",
    category: "Architecture",
    status: "DRAFT",
    excerpt: "",
    bodyMarkdown: "## Architecture Note\n\nWrite technical guidance in Markdown.",
    readTimeMinutes: "6",
    seoTitle: "",
    seoDescription: "",
    imagePath: "/images/insights/default-architecture.png",
  });

  // Catalog edit modal (Services / Solutions / Industries / Case Studies)
  const [catalogModal, setCatalogModal] = useState<{
    type: "SERVICE" | "SOLUTION" | "INDUSTRY" | "CASE_STUDY";
    id: string;
    title: string;
    summary: string;
    status: string;
    seoTitle: string;
    seoDescription: string;
    classificationLabel?: string;
  } | null>(null);

  // FAQ & Media modal state
  const [faqForm, setFaqForm] = useState({ question: "", answer: "", category: "GENERAL", status: "PUBLISHED" });
  const [mediaForm, setMediaForm] = useState({
    title: "",
    fileName: "architecture-diagram.png",
    contentType: "image/png",
    storageUrl: "/images/diagrams/architecture.png",
    altText: "",
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-cms"],
    queryFn: apiClient.admin.getCmsSummary,
  });

  const revisionsQuery = useQuery({
    queryKey: ["admin-cms-revisions", editingArticle?.id],
    queryFn: () => apiClient.admin.getCmsRevisions("ARTICLE", editingArticle!.id),
    enabled: Boolean(editingArticle),
  });

  const createArticle = useMutation({
    mutationFn: () =>
      apiClient.admin.publishArticle({
        ...articleForm,
        published: articleForm.status === "PUBLISHED",
        readTimeMinutes: Number(articleForm.readTimeMinutes || "5"),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setArticleForm({
        title: "",
        slug: "",
        category: "Architecture",
        status: "DRAFT",
        excerpt: "",
        bodyMarkdown: "## Architecture Note\n\nWrite technical guidance in Markdown.",
        readTimeMinutes: "6",
        seoTitle: "",
        seoDescription: "",
        imagePath: "/images/insights/default-architecture.png",
      });
      void qc.invalidateQueries({ queryKey: ["admin-cms"] });
    },
  });

  const saveArticleEdit = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => apiClient.admin.updateArticle(id, body),
    onSuccess: (updated) => {
      setEditingArticle(updated);
      void qc.invalidateQueries({ queryKey: ["admin-cms"] });
      void qc.invalidateQueries({ queryKey: ["admin-cms-revisions", updated.id] });
    },
  });

  const transitionStatus = useMutation({
    mutationFn: ({ id, status, scheduledFor }: { id: string; status: string; scheduledFor?: string }) =>
      apiClient.admin.transitionArticleStatus(id, status, scheduledFor),
    onSuccess: (updated) => {
      setPendingArticleStatus(null);
      if (editingArticle?.id === updated.id) setEditingArticle(updated);
      void qc.invalidateQueries({ queryKey: ["admin-cms"] });
    },
  });

  const previewMd = useMutation({
    mutationFn: (md: string) => apiClient.admin.previewMarkdown(md),
    onSuccess: (res) => setPreviewHtml(res.sanitizedHtml),
  });

  const updateCatalog = useMutation({
    mutationFn: async () => {
      if (!catalogModal) return;
      const payload: Record<string, unknown> = {
        title: catalogModal.title,
        summary: catalogModal.summary,
        status: catalogModal.status,
        seoTitle: catalogModal.seoTitle,
        seoDescription: catalogModal.seoDescription,
      };
      if (catalogModal.type === "SERVICE") return apiClient.admin.updateCmsService(catalogModal.id, payload);
      if (catalogModal.type === "SOLUTION") return apiClient.admin.updateCmsSolution(catalogModal.id, payload);
      if (catalogModal.type === "INDUSTRY") return apiClient.admin.updateCmsIndustry(catalogModal.id, payload);
      if (catalogModal.classificationLabel) payload.classificationLabel = catalogModal.classificationLabel;
      return apiClient.admin.updateCmsCaseStudy(catalogModal.id, payload);
    },
    onSuccess: () => {
      setCatalogModal(null);
      void qc.invalidateQueries({ queryKey: ["admin-cms"] });
    },
  });

  const addFaq = useMutation({
    mutationFn: () => apiClient.admin.createFaq(faqForm),
    onSuccess: () => {
      setFaqForm({ question: "", answer: "", category: "GENERAL", status: "PUBLISHED" });
      void qc.invalidateQueries({ queryKey: ["admin-cms"] });
    },
  });

  const toggleFaqStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => apiClient.admin.updateFaq(id, { status }),
    onSuccess: () => {
      setPendingFaqToggle(null);
      void qc.invalidateQueries({ queryKey: ["admin-cms"] });
    },
  });

  const addMedia = useMutation({
    mutationFn: () => apiClient.admin.registerCmsMedia(mediaForm),
    onSuccess: () => {
      setMediaForm({
        title: "",
        fileName: "architecture-diagram.png",
        contentType: "image/png",
        storageUrl: "/images/diagrams/architecture.png",
        altText: "",
      });
      void qc.invalidateQueries({ queryKey: ["admin-cms"] });
    },
  });

  if (isLoading) return <LoadingSkeleton rows={5} />;
  if (isError) return <QueryErrorBanner error={error} onRetry={() => void refetch()} />;
  if (!data) return null;

  const q = search.trim().toLowerCase();
  const articles = data.articles.filter((a) => {
    const st = a.status || (a.published === false ? "DRAFT" : "PUBLISHED");
    const matchSt = statusFilter === "ALL" || st === statusFilter;
    const matchQ =
      !q || a.title.toLowerCase().includes(q) || a.category.toLowerCase().includes(q) || a.slug.toLowerCase().includes(q);
    return matchSt && matchQ;
  });

  return (
    <div className="space-y-4">
      <AdminPageHeader eyebrow="Public Website Governance" title="CMS & Catalog" />
      <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] px-4 py-2.5 text-xs text-[#94A3B8]">
        Public website API routes (<code className="text-[#3DDC97]">/api/v1/public/*</code>) strictly return{" "}
        <strong className="text-[#E8EDF2]">PUBLISHED</strong> entities. Draft, Review, Scheduled, and Archived items stay hidden from public visitors.
      </div>

      {(transitionStatus.isError || saveArticleEdit.isError || previewMd.isError || updateCatalog.isError || addFaq.isError || toggleFaqStatus.isError || addMedia.isError) && (
        <QueryErrorBanner
          error={
            transitionStatus.error ||
            saveArticleEdit.error ||
            previewMd.error ||
            updateCatalog.error ||
            addFaq.error ||
            toggleFaqStatus.error ||
            addMedia.error
          }
        />
      )}

      <Tabs
        activeId={subTab}
        onChange={setSubTab}
        items={[
          { id: "articles", label: `Articles (${data.articles.length})` },
          { id: "services", label: `Services (${data.services.length})` },
          { id: "solutions", label: `Solutions (${data.solutions.length})` },
          { id: "industries", label: `Industries (${data.industries.length})` },
          { id: "caseStudies", label: `Case Studies (${data.caseStudies.length})` },
          { id: "faqs", label: `FAQs (${(data.faqs || []).length})` },
          { id: "media", label: `Media (${(data.mediaAssets || []).length})` },
          { id: "revisions", label: `Revisions (${(data.recentRevisions || []).length})` },
        ]}
      />

      {subTab === "articles" && (
        <div className="space-y-4">
          <FilterToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search articles by title, slug, category..."
            filters={
              <select
                aria-label="Filter articles by publication status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
              >
                <option value="ALL">All Statuses</option>
                <option value="DRAFT">DRAFT</option>
                <option value="IN_REVIEW">IN_REVIEW</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="SCHEDULED">SCHEDULED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            }
            rightAction={
              <PrimaryButton onClick={() => setCreateOpen(true)} className="px-3.5 py-2 text-xs">
                <Plus className="h-3.5 w-3.5" /> New Article / Draft
              </PrimaryButton>
            }
          />

          <div className="space-y-3">
            {articles.map((a) => {
              const st = a.status || (a.published === false ? "DRAFT" : "PUBLISHED");
              return (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={st} />
                      <p className="font-medium text-[#E8EDF2]">{a.title}</p>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                      /{a.slug} · {a.category} · {a.readTimeMinutes}m read · {a.publishedDate}
                    </p>
                    <p className="mt-1 text-xs text-[#94A3B8]">{a.excerpt}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <SecondaryButton
                      onClick={() => {
                        setEditingArticle(a);
                        setPreviewHtml(null);
                        setScheduleDate(a.scheduledFor ? a.scheduledFor.slice(0, 16) : "");
                      }}
                      className="px-2.5 py-1 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit / Preview
                    </SecondaryButton>
                    {st !== "PUBLISHED" && (
                      <PrimaryButton
                        onClick={() => setPendingArticleStatus({ id: a.id, title: a.title, status: "PUBLISHED" })}
                        className="px-2.5 py-1 text-xs"
                      >
                        Publish
                      </PrimaryButton>
                    )}
                    {st === "PUBLISHED" && (
                      <SecondaryButton
                        onClick={() => setPendingArticleStatus({ id: a.id, title: a.title, status: "DRAFT" })}
                        className="px-2.5 py-1 text-xs"
                      >
                        Unpublish
                      </SecondaryButton>
                    )}
                    {st !== "ARCHIVED" && (
                      <SecondaryButton
                        onClick={() => setPendingArticleStatus({ id: a.id, title: a.title, status: "ARCHIVED" })}
                        className="px-2.5 py-1 text-xs"
                      >
                        Archive
                      </SecondaryButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(subTab === "services" || subTab === "solutions" || subTab === "industries" || subTab === "caseStudies") && (
        <div className="space-y-3">
          {(subTab === "services"
            ? data.services.map((x) => ({ ...x, type: "SERVICE" as const, extra: x.deliveryModel }))
            : subTab === "solutions"
              ? data.solutions.map((x) => ({ ...x, type: "SOLUTION" as const, extra: x.domain }))
              : subTab === "industries"
                ? data.industries.map((x) => ({ ...x, type: "INDUSTRY" as const, extra: x.slug }))
                : data.caseStudies.map((x) => ({ ...x, type: "CASE_STUDY" as const, extra: x.classificationLabel }))
          ).map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={item.status || (item.published === false ? "DRAFT" : "PUBLISHED")} />
                  <p className="font-medium text-[#E8EDF2]">{item.title}</p>
                  <span className="font-mono text-[11px] text-[#3DDC97]">{item.extra}</span>
                </div>
                <p className="mt-1 text-xs text-[#94A3B8]">{item.summary}</p>
              </div>
              <SecondaryButton
                onClick={() =>
                  setCatalogModal({
                    type: item.type,
                    id: item.id,
                    title: item.title,
                    summary: item.summary,
                    status: item.status || (item.published === false ? "DRAFT" : "PUBLISHED"),
                    seoTitle: item.seoTitle || "",
                    seoDescription: item.seoDescription || "",
                    classificationLabel: item.type === "CASE_STUDY" ? item.extra : undefined,
                  })
                }
                className="px-3 py-1.5 text-xs"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit &amp; SEO
              </SecondaryButton>
            </div>
          ))}
        </div>
      )}

      {subTab === "faqs" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
            <h4 className="text-sm font-semibold text-[#E8EDF2]">Add Public FAQ Entry</h4>
            <TextInput id="faq-q" label="Question" value={faqForm.question} onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })} />
            <TextAreaField id="faq-a" label="Answer" rows={4} value={faqForm.answer} onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput id="faq-cat" label="Category" value={faqForm.category} onChange={(e) => setFaqForm({ ...faqForm, category: e.target.value })} />
              <div>
                <label htmlFor="faq-status" className="block text-xs font-medium text-[#E8EDF2]">Status</label>
                <select
                  id="faq-status"
                  value={faqForm.status}
                  onChange={(e) => setFaqForm({ ...faqForm, status: e.target.value })}
                  className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
                >
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="DRAFT">DRAFT</option>
                </select>
              </div>
            </div>
            <PrimaryButton disabled={!faqForm.question.trim() || !faqForm.answer.trim() || addFaq.isPending} onClick={() => addFaq.mutate()}>
              Save FAQ
            </PrimaryButton>
          </div>
          <div className="space-y-2">
            {(data.faqs || []).map((f) => (
              <div key={f.id} className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-[#E8EDF2]">{f.question}</p>
                  <button
                    type="button"
                    aria-label={`Toggle FAQ status for ${f.question}`}
                    onClick={() => setPendingFaqToggle({ id: f.id, question: f.question, status: f.published ? "DRAFT" : "PUBLISHED" })}
                  >
                    <StatusBadge status={f.status} />
                  </button>
                </div>
                <p className="mt-1.5 text-[#94A3B8]">{f.answer}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "media" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-[#E8EDF2]">
              <ImageIcon className="h-4 w-4 text-[#3DDC97]" /> Register Validated Media Asset
            </h4>
            <TextInput id="med-title" label="Asset Title" value={mediaForm.title} onChange={(e) => setMediaForm({ ...mediaForm, title: e.target.value })} />
            <TextInput id="med-file" label="Filename" value={mediaForm.fileName} onChange={(e) => setMediaForm({ ...mediaForm, fileName: e.target.value })} />
            <TextInput id="med-url" label="CDN / Storage Path" value={mediaForm.storageUrl} onChange={(e) => setMediaForm({ ...mediaForm, storageUrl: e.target.value })} />
            <TextInput id="med-alt" label="Alt Text (Accessibility)" value={mediaForm.altText} onChange={(e) => setMediaForm({ ...mediaForm, altText: e.target.value })} />
            <div>
              <label htmlFor="med-mime-type" className="block text-xs font-medium text-[#E8EDF2]">Validated MIME Type</label>
              <select
                id="med-mime-type"
                value={mediaForm.contentType}
                onChange={(e) => setMediaForm({ ...mediaForm, contentType: e.target.value })}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
              >
                <option value="image/png">image/png</option>
                <option value="image/jpeg">image/jpeg</option>
                <option value="image/webp">image/webp</option>
                <option value="application/pdf">application/pdf</option>
              </select>
            </div>
            <PrimaryButton disabled={!mediaForm.title.trim() || !mediaForm.storageUrl.trim() || addMedia.isPending} onClick={() => addMedia.mutate()}>
              Register Asset
            </PrimaryButton>
          </div>
          <div className="space-y-2">
            {(data.mediaAssets || []).length === 0 ? (
              <p className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-6 text-center text-xs text-[#94A3B8]">No custom media assets registered yet.</p>
            ) : (
              (data.mediaAssets || []).map((m) => (
                <div key={m.id} className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#E8EDF2]">{m.title}</span>
                    <span className="font-mono text-[11px] text-[#3DDC97]">{m.contentType}</span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">{m.storageUrl}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === "revisions" && (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
              <tr>
                <th className="px-4 py-2.5">Type / Slug</th>
                <th className="px-4 py-2.5">Rev #</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Author</th>
                <th className="px-4 py-2.5">Note</th>
                <th className="px-4 py-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {(data.recentRevisions || []).map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2 font-mono text-[#E8EDF2]">{r.entityType} /{r.slug}</td>
                  <td className="px-4 py-2 font-mono text-[#3DDC97]">v{r.versionNumber}</td>
                  <td className="px-4 py-2"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-2 text-[#94A3B8]">{r.changedByEmail || "system"}</td>
                  <td className="px-4 py-2 text-[#94A3B8]">{r.changeNote || "—"}</td>
                  <td className="px-4 py-2 font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* New Article Modal */}
      <Modal open={createOpen} title="Author Insights Article" onClose={() => setCreateOpen(false)}>
        <div className="space-y-3">
          {createArticle.isError && <QueryErrorBanner error={createArticle.error} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="art-title" label="Article Title *" value={articleForm.title} onChange={(e) => setArticleForm({ ...articleForm, title: e.target.value })} />
            <TextInput id="art-slug" label="Slug (optional)" value={articleForm.slug} onChange={(e) => setArticleForm({ ...articleForm, slug: e.target.value })} />
            <TextInput id="art-cat" label="Category" value={articleForm.category} onChange={(e) => setArticleForm({ ...articleForm, category: e.target.value })} />
            <div>
              <label htmlFor="art-lifecycle-state" className="block text-xs font-medium text-[#E8EDF2]">Lifecycle State</label>
              <select
                id="art-lifecycle-state"
                value={articleForm.status}
                onChange={(e) => setArticleForm({ ...articleForm, status: e.target.value })}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
              >
                <option value="DRAFT">DRAFT (Private)</option>
                <option value="IN_REVIEW">IN_REVIEW</option>
                <option value="PUBLISHED">PUBLISHED (Live)</option>
              </select>
            </div>
          </div>
          <TextInput id="art-excerpt" label="Summary Excerpt *" value={articleForm.excerpt} onChange={(e) => setArticleForm({ ...articleForm, excerpt: e.target.value })} />
          <div className="grid gap-3 sm:grid-cols-3">
            <TextInput id="art-read-time" label="Read Time (min)" type="number" value={articleForm.readTimeMinutes} onChange={(e) => setArticleForm({ ...articleForm, readTimeMinutes: e.target.value })} />
            <TextInput id="art-seo-t" label="SEO Title" value={articleForm.seoTitle} onChange={(e) => setArticleForm({ ...articleForm, seoTitle: e.target.value })} />
            <TextInput id="art-seo-d" label="SEO Description" value={articleForm.seoDescription} onChange={(e) => setArticleForm({ ...articleForm, seoDescription: e.target.value })} />
          </div>
          <TextInput id="art-img" label="Cover Image Path" value={articleForm.imagePath} onChange={(e) => setArticleForm({ ...articleForm, imagePath: e.target.value })} />
          <TextAreaField id="art-md" label="Markdown Body *" rows={5} value={articleForm.bodyMarkdown} onChange={(e) => setArticleForm({ ...articleForm, bodyMarkdown: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton disabled={!articleForm.title.trim() || !articleForm.excerpt.trim() || createArticle.isPending} onClick={() => createArticle.mutate()}>
              {createArticle.isPending ? "Saving..." : articleForm.status === "PUBLISHED" ? "Publish Article" : "Save Draft"}
            </PrimaryButton>
          </div>
        </div>
      </Modal>

      {/* Article Editor & Sanitized Preview Drawer */}
      <Drawer
        open={Boolean(editingArticle)}
        title={editingArticle ? `CMS Editor: ${editingArticle.title}` : ""}
        onClose={() => setEditingArticle(null)}
      >
        {editingArticle && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3">
              <span className="font-mono text-[#3DDC97]">/{editingArticle.slug}</span>
              <StatusBadge status={editingArticle.status || (editingArticle.published ? "PUBLISHED" : "DRAFT")} />
            </div>
            <TextInput
              id="edit-art-title"
              label="Title"
              value={editingArticle.title}
              onChange={(e) => setEditingArticle({ ...editingArticle, title: e.target.value })}
            />
            <TextInput
              id="edit-art-excerpt"
              label="Excerpt"
              value={editingArticle.excerpt}
              onChange={(e) => setEditingArticle({ ...editingArticle, excerpt: e.target.value })}
            />
            <TextAreaField
              id="edit-art-md"
              label="Markdown Content"
              rows={7}
              value={editingArticle.bodyMarkdown}
              onChange={(e) => setEditingArticle({ ...editingArticle, bodyMarkdown: e.target.value })}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput
                id="edit-art-seo"
                label="SEO Title"
                value={editingArticle.seoTitle || ""}
                onChange={(e) => setEditingArticle({ ...editingArticle, seoTitle: e.target.value })}
              />
              <TextInput
                id="edit-art-seo-desc"
                label="SEO Description"
                value={editingArticle.seoDescription || ""}
                onChange={(e) => setEditingArticle({ ...editingArticle, seoDescription: e.target.value })}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <PrimaryButton
                disabled={saveArticleEdit.isPending}
                onClick={() =>
                  saveArticleEdit.mutate({
                    id: editingArticle.id,
                    body: {
                      title: editingArticle.title,
                      excerpt: editingArticle.excerpt,
                      bodyMarkdown: editingArticle.bodyMarkdown,
                      seoTitle: editingArticle.seoTitle,
                      seoDescription: editingArticle.seoDescription,
                    },
                  })
                }
                className="px-3 py-1.5 text-xs"
              >
                Save Revision
              </PrimaryButton>
              <SecondaryButton disabled={previewMd.isPending} onClick={() => previewMd.mutate(editingArticle.bodyMarkdown)} className="px-3 py-1.5 text-xs">
                <Eye className="h-3.5 w-3.5" /> {previewMd.isPending ? "Rendering..." : "Sanitized Preview"}
              </SecondaryButton>
            </div>
            <div className="flex flex-wrap items-end gap-2 rounded-xl border border-[#26313B] bg-[#0B0F14] p-3">
              <div className="flex-1">
                <label htmlFor="edit-art-schedule" className="block text-[11px] font-medium text-[#94A3B8]">
                  Schedule Publication (UTC/Local)
                </label>
                <input
                  id="edit-art-schedule"
                  type="datetime-local"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="mt-1 w-full border border-[#26313B] bg-[#141A20] px-2.5 py-1 text-xs text-[#E8EDF2]"
                />
              </div>
              <SecondaryButton
                disabled={!scheduleDate || transitionStatus.isPending}
                onClick={() =>
                  transitionStatus.mutate({
                    id: editingArticle.id,
                    status: "SCHEDULED",
                    scheduledFor: new Date(scheduleDate).toISOString(),
                  })
                }
                className="px-3 py-1.5 text-xs"
              >
                Schedule
              </SecondaryButton>
            </div>

            {previewHtml !== null && (
              <div className="border border-[#26313B] bg-[#0B0F14] p-3">
                <p className="mb-2 font-mono text-[11px] uppercase text-[#3DDC97]">
                  <FileText className="mr-1 inline h-3.5 w-3.5" /> Sanitized HTML Preview Output
                </p>
                <div className="space-y-2 text-xs text-[#E8EDF2]" dangerouslySetInnerHTML={{ __html: previewHtml }} />
              </div>
            )}

            <div>
              <h4 className="mb-2 font-mono text-[11px] uppercase text-[#94A3B8]">Version History</h4>
              <div className="space-y-2">
                {(revisionsQuery.data || []).map((r) => (
                  <div key={r.id} className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[#E8EDF2]">v{r.versionNumber} · {r.status}</span>
                      <span className="font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(r.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#94A3B8]">{r.changeNote} · {r.changedByEmail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Catalog Item Edit Modal */}
      <Modal open={Boolean(catalogModal)} title={catalogModal ? `Configure ${catalogModal.type}` : ""} onClose={() => setCatalogModal(null)}>
        {catalogModal && (
          <div className="space-y-3">
            <TextInput
              id="cat-title"
              label="Title"
              value={catalogModal.title}
              onChange={(e) => setCatalogModal({ ...catalogModal, title: e.target.value })}
            />
            {catalogModal.type === "CASE_STUDY" && (
              <TextInput
                id="cat-class"
                label="Classification Label (PRODUCT_DEMONSTRATION / CONCEPT_PROJECT / CLIENT_IMPLEMENTATION)"
                value={catalogModal.classificationLabel || ""}
                onChange={(e) => setCatalogModal({ ...catalogModal, classificationLabel: e.target.value })}
              />
            )}
            <TextAreaField
              id="cat-sum"
              label="Summary"
              rows={3}
              value={catalogModal.summary}
              onChange={(e) => setCatalogModal({ ...catalogModal, summary: e.target.value })}
            />
            <TextInput
              id="cat-seo-t"
              label="SEO Title"
              value={catalogModal.seoTitle}
              onChange={(e) => setCatalogModal({ ...catalogModal, seoTitle: e.target.value })}
            />
            <TextInput
              id="cat-seo-d"
              label="SEO Description"
              value={catalogModal.seoDescription}
              onChange={(e) => setCatalogModal({ ...catalogModal, seoDescription: e.target.value })}
            />
            <div>
              <label htmlFor="cat-visibility" className="block text-xs font-medium text-[#E8EDF2]">Publishing Visibility</label>
              <select
                id="cat-visibility"
                value={catalogModal.status}
                onChange={(e) => setCatalogModal({ ...catalogModal, status: e.target.value })}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
              >
                <option value="PUBLISHED">PUBLISHED (Visible on ratvic.in)</option>
                <option value="DRAFT">DRAFT (Hidden from public API)</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton onClick={() => setCatalogModal(null)}>Cancel</SecondaryButton>
              <PrimaryButton disabled={updateCatalog.isPending} onClick={() => updateCatalog.mutate()}>
                {updateCatalog.isPending ? "Saving..." : "Save Catalog Item"}
              </PrimaryButton>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingArticleStatus)}
        danger={pendingArticleStatus?.status === "ARCHIVED"}
        title={`Transition Article → ${pendingArticleStatus?.status}`}
        description={`Confirm publication workflow transition for "${pendingArticleStatus?.title}". Public API visibility updates immediately for PUBLISHED articles.`}
        confirmLabel={`Mark ${pendingArticleStatus?.status || "Updated"}`}
        disabled={transitionStatus.isPending}
        onCancel={() => { if (!transitionStatus.isPending) setPendingArticleStatus(null); }}
        onConfirm={() => {
          if (pendingArticleStatus) {
            transitionStatus.mutate({ id: pendingArticleStatus.id, status: pendingArticleStatus.status });
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingFaqToggle)}
        title={`Set FAQ Visibility → ${pendingFaqToggle?.status}`}
        description={`Toggle public website visibility for "${pendingFaqToggle?.question}".`}
        confirmLabel={`Set ${pendingFaqToggle?.status || "Status"}`}
        disabled={toggleFaqStatus.isPending}
        onCancel={() => { if (!toggleFaqStatus.isPending) setPendingFaqToggle(null); }}
        onConfirm={() => {
          if (pendingFaqToggle) {
            toggleFaqStatus.mutate({ id: pendingFaqToggle.id, status: pendingFaqToggle.status });
          }
        }}
      />
    </div>
  );
}
