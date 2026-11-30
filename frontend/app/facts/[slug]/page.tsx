"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ShieldCheck,
  BookOpen,
  ExternalLink,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  MessageSquare,
  Flag,
  Pencil,
  Trash2,
  Lightbulb,
  AlertCircle,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  getFactDetail,
  voteFact,
  removeFactVote,
  createFactCritique,
  updateFactCritique,
  deleteFactCritique,
  reportFact,
} from "@/lib/api";
import {
  FACT_CATEGORY_LABELS,
  FACT_EVIDENCE_META,
  FACT_REPORT_REASON_LABELS,
  FACT_STATUS_META,
  authorRoleBadgeText,
  resolveSourceHref,
} from "@/lib/factHelpers";
import { Fact, FactReportReason, FactVoteValue } from "@/types/workout";

export default function FactDetailPage() {
  const params = useParams();
  const slug = String(params?.slug || "");
  const { user } = useAuth();

  const [fact, setFact] = useState<Fact | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Vote state
  const [isVoting, setIsVoting] = useState(false);

  // Critique form state
  const [critiqueBody, setCritiqueBody] = useState("");
  const [isSubmittingCritique, setIsSubmittingCritique] = useState(false);
  const [critiqueFeedback, setCritiqueFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [editingCritiqueId, setEditingCritiqueId] = useState<number | null>(null);
  const [editingCritiqueBody, setEditingCritiqueBody] = useState("");

  // Report modal state
  const [reportTarget, setReportTarget] = useState<{
    factId: number;
    critiqueId?: number | null;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState<FactReportReason>("inaccurate");
  const [reportDetails, setReportDetails] = useState("");
  const [isReporting, setIsReporting] = useState(false);
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  const reloadDetail = async () => {
    const res = await getFactDetail(slug);
    if (!res.success || !res.data) {
      setErrorMsg(res.message || "Fakta tidak ditemukan atau belum dipublikasikan.");
      setIsLoading(false);
      return;
    }
    setFact(res.data);
    setErrorMsg(null);
    setIsLoading(false);
  };

  useEffect(() => {
    if (!slug) return;
    let active = true;
    (async () => {
      const res = await getFactDetail(slug);
      if (!active) return;
      if (!res.success || !res.data) {
        setErrorMsg(res.message || "Fakta tidak ditemukan atau belum dipublikasikan.");
        setIsLoading(false);
        return;
      }
      setFact(res.data);
      setErrorMsg(null);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [slug, user?.id]);

  const handleVote = async (value: FactVoteValue) => {
    if (!fact || isVoting) return;
    setIsVoting(true);
    const res =
      fact.user_vote === value
        ? await removeFactVote(fact.id)
        : await voteFact(fact.id, value);
    setIsVoting(false);
    if (res.success && res.data) {
      setFact({
        ...fact,
        helpful_votes_count: res.data.helpful_votes_count,
        not_helpful_votes_count: res.data.not_helpful_votes_count,
        total_votes_count: res.data.total_votes_count,
        helpful_ratio: res.data.helpful_ratio,
        user_vote: res.data.user_vote,
      });
    }
  };

  const handleUndoVote = async () => {
    if (!fact || isVoting || !fact.user_vote) return;
    setIsVoting(true);
    const res = await removeFactVote(fact.id);
    setIsVoting(false);
    if (res.success && res.data) {
      setFact({
        ...fact,
        helpful_votes_count: res.data.helpful_votes_count,
        not_helpful_votes_count: res.data.not_helpful_votes_count,
        total_votes_count: res.data.total_votes_count,
        helpful_ratio: res.data.helpful_ratio,
        user_vote: null,
      });
    }
  };

  const handleCreateCritique = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fact) return;
    setCritiqueFeedback(null);
    setIsSubmittingCritique(true);
    const res = await createFactCritique(fact.id, critiqueBody);
    setIsSubmittingCritique(false);

    if (!res.success) {
      setCritiqueFeedback({ type: "error", text: res.message });
      return;
    }

    setCritiqueBody("");
    setCritiqueFeedback({ type: "success", text: res.message });
    reloadDetail();
  };

  const handleSaveEditCritique = async (critiqueId: number) => {
    setCritiqueFeedback(null);
    const res = await updateFactCritique(critiqueId, editingCritiqueBody);
    if (!res.success) {
      setCritiqueFeedback({ type: "error", text: res.message });
      return;
    }
    setEditingCritiqueId(null);
    setEditingCritiqueBody("");
    reloadDetail();
  };

  const handleDeleteCritique = async (critiqueId: number) => {
    if (!confirm("Hapus kritik Anda pada fakta ini?")) return;
    const res = await deleteFactCritique(critiqueId);
    if (res.success) {
      reloadDetail();
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setIsReporting(true);
    setReportMsg(null);
    const res = await reportFact(reportTarget.factId, {
      fact_critique_id: reportTarget.critiqueId ?? null,
      reason: reportReason,
      details: reportDetails.trim() || undefined,
    });
    setIsReporting(false);
    setReportMsg(res.message);
    if (res.success) {
      setTimeout(() => {
        setReportTarget(null);
        setReportDetails("");
        setReportMsg(null);
      }, 1200);
    }
  };

  if (isLoading) {
    return (
      <main className="flex-1 bg-[#F5F6F3]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6 animate-pulse">
          <div className="h-8 w-40 bg-[#ECEFE9] rounded-lg" />
          <div className="h-64 bg-white border border-[#DCE1D8] rounded-2xl" />
          <div className="h-44 bg-white border border-[#DCE1D8] rounded-2xl" />
        </div>
      </main>
    );
  }

  if (errorMsg || !fact) {
    return (
      <main className="flex-1 bg-[#F5F6F3] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#DCE1D8] rounded-2xl p-6 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-[#BE123C] mx-auto" />
          <h1 className="text-lg font-bold text-[#141916]">Fakta Tidak Tersedia</h1>
          <p className="text-sm text-[#48524C]">{errorMsg}</p>
          <Link
            href="/facts"
            className="min-h-[44px] px-5 bg-[#C84B11] text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Fakta</span>
          </Link>
        </div>
      </main>
    );
  }

  const evMeta = FACT_EVIDENCE_META[fact.evidence_level];
  const statusMeta = FACT_STATUS_META[fact.status];
  const userHasCritiqued = Boolean(
    user && fact.critiques?.some((c) => c.user_id === user.id)
  );
  const canInteract = Boolean(fact.permissions?.can_vote);
  const isAuthor = Boolean(user && user.id === fact.author_id);

  return (
    <main className="flex-1 bg-[#F5F6F3] text-[#141916]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/facts"
            className="min-h-[44px] px-3.5 bg-white hover:bg-[#ECEFE9] border border-[#DCE1D8] rounded-xl text-sm font-semibold text-[#141916] inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Semua Fakta</span>
          </Link>

          {fact.permissions?.can_edit && (
            <Link
              href={`/facts/submit?edit=${fact.id}`}
              className="min-h-[44px] px-4 bg-white hover:bg-[#ECEFE9] border border-[#8E9891] rounded-xl text-sm font-semibold text-[#141916] inline-flex items-center gap-2"
            >
              <Pencil className="w-4 h-4" />
              <span>Edit Fakta</span>
            </Link>
          )}
        </div>

        {/* Article Card */}
        <article className="bg-white border border-[#DCE1D8] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#ECEFE9] text-[#141916] border border-[#DCE1D8]">
              {FACT_CATEGORY_LABELS[fact.category]}
            </span>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-md border ${evMeta.badgeClass}`}
              title={evMeta.description}
            >
              {evMeta.label}
            </span>
            {fact.status !== "approved" && (
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-md border ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
            )}
          </div>

          <header className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141916] leading-tight">
              {fact.title}
            </h1>
            <p className="text-base text-[#48524C] leading-relaxed font-medium">
              {fact.summary}
            </p>

            {/* Clear distinction: Author role vs Admin Review */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs text-[#626E67]">
              <span>
                {authorRoleBadgeText(fact.author?.role)}
                {fact.author?.name ? ` (${fact.author.name})` : ""}
              </span>
              {fact.status === "approved" && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#047857]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    Ditinjau oleh Admin
                    {fact.reviewer?.name ? ` (${fact.reviewer.name})` : ""}
                  </span>
                </span>
              )}
            </div>
          </header>

          {fact.status === "rejected" && fact.rejection_reason && (
            <div className="p-4 bg-[#FFF1F2] border border-[#FECDD3] rounded-xl text-xs text-[#BE123C] space-y-1">
              <p className="font-bold">Catatan Perbaikan dari Admin:</p>
              <p>{fact.rejection_reason}</p>
            </div>
          )}

          {/* Body paragraphs (plain text only, never raw HTML) */}
          <div className="space-y-4 text-sm sm:text-base text-[#141916] leading-relaxed whitespace-pre-line">
            {fact.body}
          </div>

          {/* Practical Takeaway */}
          <div className="p-5 bg-[#FFF1EA] border border-[#F4C4AC] rounded-2xl space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A83D0B]">
              <Lightbulb className="w-4 h-4" />
              <span>Penerapan Praktis</span>
            </div>
            <p className="text-sm text-[#141916] leading-relaxed font-medium">
              {fact.practical_takeaway}
            </p>
          </div>

          {/* Sources */}
          <section className="pt-4 border-t border-[#ECEFE9] space-y-3">
            <h2 className="text-sm font-bold text-[#141916] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#A83D0B]" />
              <span>Sumber & Referensi ({fact.sources?.length ?? 0})</span>
            </h2>
            <ul className="space-y-2.5">
              {(fact.sources || []).map((src, i) => {
                const href = resolveSourceHref(src.doi_or_url);
                return (
                  <li
                    key={src.id || i}
                    className="p-3.5 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl text-xs space-y-1"
                  >
                    <p className="font-semibold text-[#141916]">{src.title}</p>
                    <p className="text-[#48524C]">
                      {[src.authors, src.journal, src.year].filter(Boolean).join(" · ") ||
                        "Detail sitasi belum dilengkapi"}
                    </p>
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#A83D0B] hover:underline break-all"
                      >
                        <span>{src.doi_or_url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ) : src.doi_or_url ? (
                      <span className="text-[#626E67] font-mono break-all">
                        {src.doi_or_url}
                      </span>
                    ) : (
                      <span className="text-[#B45309] italic">
                        DOI/URL belum diverifikasi Admin
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Vote & Report Bar */}
          {fact.status === "approved" && (
            <section className="pt-5 border-t border-[#ECEFE9] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!canInteract || isVoting}
                  onClick={() => handleVote("helpful")}
                  className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    fact.user_vote === "helpful"
                      ? "bg-[#ECFDF5] border-[#047857] text-[#047857]"
                      : "bg-white border-[#DCE1D8] text-[#141916] hover:bg-[#ECEFE9]"
                  }`}
                >
                  <ThumbsUp className="w-4 h-4" />
                  <span>Membantu</span>
                  <span className="font-mono tabular-nums">
                    ({fact.helpful_votes_count})
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!canInteract || isVoting}
                  onClick={() => handleVote("not_helpful")}
                  className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    fact.user_vote === "not_helpful"
                      ? "bg-[#FFF1F2] border-[#BE123C] text-[#BE123C]"
                      : "bg-white border-[#DCE1D8] text-[#141916] hover:bg-[#ECEFE9]"
                  }`}
                >
                  <ThumbsDown className="w-4 h-4" />
                  <span>Kurang Tepat</span>
                  <span className="font-mono tabular-nums">
                    ({fact.not_helpful_votes_count})
                  </span>
                </button>

                {fact.user_vote && (
                  <button
                    type="button"
                    disabled={isVoting}
                    onClick={handleUndoVote}
                    className="min-h-[44px] px-3 text-xs font-semibold text-[#626E67] hover:text-[#141916] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Batalkan Vote</span>
                  </button>
                )}

                {!user && (
                  <span className="text-xs text-[#626E67]">
                    <Link href="/login" className="text-[#A83D0B] font-semibold hover:underline">
                      Masuk
                    </Link>{" "}
                    untuk memberi vote.
                  </span>
                )}
                {isAuthor && (
                  <span className="text-xs text-[#626E67]">
                    Anda tidak dapat memberi vote pada fakta sendiri.
                  </span>
                )}
              </div>

              {user && (
                <button
                  type="button"
                  onClick={() =>
                    setReportTarget({
                      factId: fact.id,
                      critiqueId: null,
                      label: "Laporkan Fakta Ini",
                    })
                  }
                  className="min-h-[44px] px-3.5 text-xs font-semibold text-[#626E67] hover:text-[#BE123C] inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Laporkan</span>
                </button>
              )}
            </section>
          )}
        </article>

        {/* Public Critiques Section */}
        {fact.status === "approved" && (
          <section className="bg-white border border-[#DCE1D8] rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-[#141916] flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#A83D0B]" />
                <span>
                  Kritik & Catatan Ilmiah ({fact.critiques?.length ?? 0})
                </span>
              </h2>
              <p className="text-xs text-[#626E67] mt-1">
                Masukan konstruktif, konteks tambahan, atau bukti pembanding dari member & trainer.
              </p>
            </div>

            {critiqueFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs font-medium ${
                  critiqueFeedback.type === "success"
                    ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
                    : "bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]"
                }`}
              >
                {critiqueFeedback.text}
              </div>
            )}

            {/* Add Critique Form (1 per user, non-author client/trainer) */}
            {fact.permissions?.can_critique && !userHasCritiqued && (
              <form onSubmit={handleCreateCritique} className="space-y-3">
                <label
                  htmlFor="critique-input"
                  className="block text-xs font-semibold text-[#48524C]"
                >
                  Tulis Kritik Konstruktif (minimal 20 karakter, maksimal 1 kritik per fakta)
                </label>
                <textarea
                  id="critique-input"
                  rows={3}
                  minLength={20}
                  maxLength={1000}
                  required
                  value={critiqueBody}
                  onChange={(e) => setCritiqueBody(e.target.value)}
                  placeholder="Contoh: Perlu dicatat bahwa mayoritas subjek penelitian ini adalah dewasa muda terlatih..."
                  className="w-full p-3.5 bg-[#F5F6F3] border border-[#DCE1D8] focus:border-[#C84B11] focus:bg-white rounded-xl text-sm text-[#141916] outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono tabular-nums text-[#626E67]">
                    {critiqueBody.length}/1000
                  </span>
                  <button
                    type="submit"
                    disabled={isSubmittingCritique || critiqueBody.trim().length < 20}
                    className="min-h-[44px] px-5 bg-[#C84B11] hover:bg-[#A83D0B] disabled:opacity-50 text-white text-sm font-semibold rounded-xl cursor-pointer"
                  >
                    {isSubmittingCritique ? "Mengirim..." : "Kirim Kritik"}
                  </button>
                </div>
              </form>
            )}

            {/* Critique List */}
            {(fact.critiques || []).length === 0 ? (
              <p className="text-sm text-[#626E67] py-4 text-center border border-dashed border-[#DCE1D8] rounded-xl">
                Belum ada kritik atau catatan tambahan untuk fakta ini.
              </p>
            ) : (
              <div className="space-y-3">
                {(fact.critiques || []).map((c) => (
                  <div
                    key={c.id}
                    className="p-4 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold text-[#141916]">
                          {c.user?.name || "Pengguna"}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-[#DCE1D8] text-[#48524C] font-semibold">
                          {c.user?.role === "trainer" ? "Trainer" : "Member"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {c.can_edit && editingCritiqueId !== c.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCritiqueId(c.id);
                              setEditingCritiqueBody(c.body);
                            }}
                            className="min-h-[36px] px-2.5 text-xs font-semibold text-[#48524C] hover:text-[#141916] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        )}
                        {c.can_delete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCritique(c.id)}
                            className="min-h-[36px] px-2.5 text-xs font-semibold text-[#BE123C] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                        {user && user.id !== c.user_id && (
                          <button
                            type="button"
                            onClick={() =>
                              setReportTarget({
                                factId: fact.id,
                                critiqueId: c.id,
                                label: "Laporkan Kritik Ini",
                              })
                            }
                            className="min-h-[36px] px-2 text-xs text-[#626E67] hover:text-[#BE123C] cursor-pointer"
                            aria-label="Laporkan kritik"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {editingCritiqueId === c.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={3}
                          value={editingCritiqueBody}
                          onChange={(e) => setEditingCritiqueBody(e.target.value)}
                          className="w-full p-3 bg-white border border-[#DCE1D8] rounded-xl text-sm outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingCritiqueId(null)}
                            className="min-h-[36px] px-3 text-xs font-semibold border border-[#DCE1D8] bg-white rounded-lg cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEditCritique(c.id)}
                            className="min-h-[36px] px-3 text-xs font-semibold bg-[#C84B11] text-white rounded-lg cursor-pointer"
                          >
                            Simpan
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-[#141916] leading-relaxed whitespace-pre-line">
                        {c.body}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Report Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141916]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReportTarget(null);
          }}
        >
          <div className="w-full max-w-md bg-white border border-[#DCE1D8] rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#141916] flex items-center gap-2">
                <Flag className="w-4 h-4 text-[#BE123C]" />
                <span>{reportTarget.label}</span>
              </h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="h-9 w-9 rounded-lg bg-[#ECEFE9] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {reportMsg && (
              <p className="p-3 bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs rounded-xl">
                {reportMsg}
              </p>
            )}

            <form onSubmit={handleSubmitReport} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#48524C] mb-1">
                  Alasan Laporan
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value as FactReportReason)}
                  className="w-full min-h-[44px] px-3 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl text-sm"
                >
                  {(Object.keys(FACT_REPORT_REASON_LABELS) as FactReportReason[]).map(
                    (key) => (
                      <option key={key} value={key}>
                        {FACT_REPORT_REASON_LABELS[key]}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#48524C] mb-1">
                  Keterangan Tambahan (Opsional)
                </label>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Jelaskan bagian mana yang perlu diperiksa Admin..."
                  className="w-full p-3 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="min-h-[44px] px-4 border border-[#8E9891] rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isReporting}
                  className="min-h-[44px] px-4 bg-[#BE123C] text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {isReporting ? "Mengirim..." : "Kirim Laporan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
