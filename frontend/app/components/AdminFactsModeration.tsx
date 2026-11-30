"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Archive,
  Flag,
  BookOpen,
  ExternalLink,
  EyeOff,
  Eye,
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";
import {
  getAdminFactsQueue,
  reviewAdminFact,
  toggleHideFactCritique,
  resolveAdminFactReport,
} from "@/lib/api";
import {
  FACT_CATEGORY_LABELS,
  FACT_EVIDENCE_META,
  FACT_REPORT_REASON_LABELS,
  FACT_STATUS_META,
  authorRoleBadgeText,
  resolveSourceHref,
} from "@/lib/factHelpers";
import { AdminFactsQueueResponse, Fact, FactEvidenceLevel } from "@/types/workout";

const REVIEW_CHECKLIST = [
  "Sumber ilmiah tersedia, valid, dan relevan dengan topik.",
  "Klaim dalam ringkasan sesuai dengan kesimpulan sumber.",
  "Bahasa berhati-hati (mis. 'cenderung', 'pada sebagian besar orang').",
  "Tidak ada klaim medis / pengobatan penyakit.",
  "Tidak ada promosi suplemen atau produk komersial.",
];

export default function AdminFactsModeration({
  onToast,
}: {
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<"pending" | "flagged" | "reported" | "all">("pending");
  const [facts, setFacts] = useState<Fact[]>([]);
  const [counts, setCounts] = useState<AdminFactsQueueResponse["meta"]>({
    pending_count: 0,
    flagged_count: 0,
    reported_count: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  // Selected fact for detailed review panel
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [finalEvidence, setFinalEvidence] = useState<FactEvidenceLevel>("moderate");
  const [rejectReason, setRejectReason] = useState("");
  const [isActing, setIsActing] = useState(false);

  const reloadQueue = async (activeTab = tab) => {
    setIsLoading(true);
    const res = await getAdminFactsQueue(activeTab);
    if (res) {
      setFacts(res.data);
      setCounts(res.meta);
      if (res.data.length > 0 && !res.data.some((f) => f.id === selectedId)) {
        setSelectedId(res.data[0].id);
        setFinalEvidence(res.data[0].evidence_level);
      } else if (res.data.length === 0) {
        setSelectedId(null);
      }
    }
    setIsLoading(false);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await getAdminFactsQueue(tab);
      if (!active) return;
      if (res) {
        setFacts(res.data);
        setCounts(res.meta);
        if (res.data.length > 0) {
          setSelectedId(res.data[0].id);
          setFinalEvidence(res.data[0].evidence_level);
        } else {
          setSelectedId(null);
        }
      }
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [tab]);

  const selectedFact = facts.find((f) => f.id === selectedId) || null;
  const allChecklistChecked = REVIEW_CHECKLIST.every((_, i) => checkedItems[i]);

  const handleSelectFact = (fact: Fact) => {
    setSelectedId(fact.id);
    setFinalEvidence(fact.evidence_level);
    setRejectReason("");
    setCheckedItems({});
  };

  const handleAction = async (
    action: "approve" | "reject" | "archive" | "dismiss_flag"
  ) => {
    if (!selectedFact) return;
    if (action === "reject" && rejectReason.trim().length < 10) {
      onToast("Isi alasan penolakan minimal 10 karakter.");
      return;
    }

    setIsActing(true);
    const res = await reviewAdminFact(selectedFact.id, {
      action,
      evidence_level: action === "approve" ? finalEvidence : undefined,
      rejection_reason: action === "reject" ? rejectReason.trim() : undefined,
    });
    setIsActing(false);
    onToast(res.message);
    if (res.success) {
      setRejectReason("");
      setCheckedItems({});
      reloadQueue(tab);
    }
  };

  const handleToggleCritique = async (critiqueId: number) => {
    const res = await toggleHideFactCritique(critiqueId);
    onToast(res.message);
    if (res.success) reloadQueue(tab);
  };

  const handleResolveReport = async (
    reportId: number,
    status: "reviewed" | "dismissed"
  ) => {
    const res = await resolveAdminFactReport(reportId, status);
    onToast(res.message);
    if (res.success) reloadQueue(tab);
  };

  return (
    <div className="space-y-6">
      {/* Queue Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "pending", label: `Menunggu Review (${counts.pending_count})` },
            { key: "flagged", label: `Auto-Flagged (${counts.flagged_count})` },
            { key: "reported", label: `Dilaporkan (${counts.reported_count})` },
            { key: "all", label: "Semua Fakta" },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setTab(t.key);
              setIsLoading(true);
            }}
            className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              tab === t.key
                ? "bg-[#141916] text-white border-[#141916]"
                : "bg-white text-[#48524C] border-[#DCE1D8] hover:bg-[#ECEFE9]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-64 bg-white border border-[#DCE1D8] rounded-2xl animate-pulse" />
      ) : facts.length === 0 ? (
        <div className="bg-white border border-[#DCE1D8] rounded-2xl p-10 text-center space-y-2">
          <ShieldCheck className="w-9 h-9 text-[#047857] mx-auto" />
          <p className="text-sm font-bold text-[#141916]">
            Antrean moderasi bersih
          </p>
          <p className="text-xs text-[#626E67]">
            Tidak ada fakta pada tab ini saat ini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Queue List */}
          <div className="lg:col-span-5 space-y-2.5">
            {facts.map((fact) => {
              const active = fact.id === selectedFact?.id;
              const st = FACT_STATUS_META[fact.status];
              return (
                <button
                  key={fact.id}
                  type="button"
                  onClick={() => handleSelectFact(fact)}
                  className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer space-y-2 ${
                    active
                      ? "bg-[#FFF1EA] border-[#C84B11]"
                      : "bg-white border-[#DCE1D8] hover:border-[#8E9891]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${st.badgeClass}`}
                    >
                      {st.label}
                    </span>
                    {fact.is_flagged && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        Flagged
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-[#141916] line-clamp-2">
                    {fact.title}
                  </p>
                  <p className="text-[11px] text-[#626E67]">
                    {authorRoleBadgeText(fact.author?.role)} ({fact.author?.name}) ·{" "}
                    {FACT_CATEGORY_LABELS[fact.category]}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Review Screen */}
          {selectedFact && (
            <div className="lg:col-span-7 bg-white border border-[#DCE1D8] rounded-2xl p-6 space-y-6">
              <div className="space-y-2 border-b border-[#ECEFE9] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#ECEFE9] border border-[#DCE1D8]">
                    {FACT_CATEGORY_LABELS[selectedFact.category]}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${
                      FACT_EVIDENCE_META[selectedFact.evidence_level].badgeClass
                    }`}
                  >
                    Saran Penulis: {FACT_EVIDENCE_META[selectedFact.evidence_level].label}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-[#141916]">
                  {selectedFact.title}
                </h2>
                <p className="text-xs text-[#626E67]">
                  {authorRoleBadgeText(selectedFact.author?.role)} ·{" "}
                  {selectedFact.author?.name}
                </p>
              </div>

              {selectedFact.is_flagged && selectedFact.flagged_reason && (
                <div className="p-3.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl text-xs text-[#B45309] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Alasan Auto-Flag:</p>
                    <p>{selectedFact.flagged_reason}</p>
                  </div>
                </div>
              )}

              <div className="space-y-3 text-sm text-[#141916]">
                <p className="font-medium text-[#48524C]">{selectedFact.summary}</p>
                <p className="whitespace-pre-line leading-relaxed">{selectedFact.body}</p>
                <div className="p-3.5 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl text-xs">
                  <span className="font-bold text-[#A83D0B]">Saran Praktis: </span>
                  {selectedFact.practical_takeaway}
                </div>
              </div>

              {/* Sources Verification */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#48524C] flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Sumber yang Dilampirkan ({selectedFact.sources?.length ?? 0})</span>
                </h3>
                {(selectedFact.sources || []).map((src, i) => {
                  const href = resolveSourceHref(src.doi_or_url);
                  return (
                    <div
                      key={src.id || i}
                      className="p-3 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl text-xs space-y-1"
                    >
                      <p className="font-semibold">{src.title}</p>
                      <p className="text-[#626E67]">
                        {[src.authors, src.journal, src.year].filter(Boolean).join(" · ")}
                      </p>
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#A83D0B] font-semibold hover:underline break-all"
                        >
                          <span>{src.doi_or_url}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[#626E67] font-mono">
                          {src.doi_or_url || "Tidak ada tautan"}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Reviewer Checklist */}
              <div className="p-4 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl space-y-2.5">
                <p className="text-xs font-bold text-[#141916]">
                  Checklist Peninjau Admin:
                </p>
                {REVIEW_CHECKLIST.map((item, idx) => (
                  <label
                    key={idx}
                    className="flex items-start gap-2.5 text-xs text-[#48524C] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checkedItems[idx])}
                      onChange={(e) =>
                        setCheckedItems((prev) => ({
                          ...prev,
                          [idx]: e.target.checked,
                        }))
                      }
                      className="mt-0.5 accent-[#C84B11]"
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </div>

              {/* Admin Decision Controls */}
              <div className="space-y-3 pt-2 border-t border-[#ECEFE9]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#48524C] mb-1">
                      Tetapkan Tingkat Bukti Final
                    </label>
                    <select
                      value={finalEvidence}
                      onChange={(e) =>
                        setFinalEvidence(e.target.value as FactEvidenceLevel)
                      }
                      className="w-full min-h-[44px] px-3 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl text-xs font-semibold"
                    >
                      <option value="strong">Bukti Kuat</option>
                      <option value="moderate">Bukti Sedang</option>
                      <option value="limited">Bukti Terbatas</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#48524C] mb-1">
                      Alasan Penolakan (wajib jika ditolak)
                    </label>
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Jelaskan apa yang perlu diperbaiki..."
                      className="w-full min-h-[44px] px-3 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isActing || !allChecklistChecked}
                    onClick={() => handleAction("approve")}
                    title={
                      allChecklistChecked
                        ? "Setujui & terbitkan"
                        : "Centang semua poin checklist terlebih dahulu"
                    }
                    className="min-h-[44px] px-4 bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Setujui & Terbitkan</span>
                  </button>

                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => handleAction("reject")}
                    className="min-h-[44px] px-4 bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FECDD3] text-[#BE123C] text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Tolak</span>
                  </button>

                  {selectedFact.is_flagged && (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => handleAction("dismiss_flag")}
                      className="min-h-[44px] px-4 bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Flag className="w-4 h-4" />
                      <span>Bersihkan Flag</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => handleAction("archive")}
                    className="min-h-[44px] px-4 bg-white hover:bg-[#ECEFE9] border border-[#8E9891] text-[#48524C] text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Archive className="w-4 h-4" />
                    <span>Arsipkan</span>
                  </button>
                </div>
              </div>

              {/* Critiques Moderation */}
              {(selectedFact.critiques || []).length > 0 && (
                <div className="space-y-2.5 pt-4 border-t border-[#ECEFE9]">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#48524C]">
                    Kritik pada Fakta Ini ({selectedFact.critiques?.length})
                  </h3>
                  {(selectedFact.critiques || []).map((c) => (
                    <div
                      key={c.id}
                      className="p-3 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <p className="font-bold">
                          {c.user?.name}{" "}
                          {c.is_hidden && (
                            <span className="text-[#BE123C]">(Disembunyikan)</span>
                          )}
                        </p>
                        <p className="text-[#48524C]">{c.body}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleCritique(c.id)}
                        className="min-h-[36px] px-3 bg-white border border-[#DCE1D8] rounded-lg font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {c.is_hidden ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Tampilkan</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Sembunyikan</span>
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* User Reports */}
              {(selectedFact.reports || []).length > 0 && (
                <div className="space-y-2.5 pt-4 border-t border-[#ECEFE9]">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#BE123C]">
                    Laporan Pengguna ({selectedFact.reports?.length})
                  </h3>
                  {(selectedFact.reports || []).map((r) => (
                    <div
                      key={r.id}
                      className="p-3 bg-[#FFF1F2]/60 border border-[#FECDD3] rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold text-[#141916]">
                          {FACT_REPORT_REASON_LABELS[r.reason]} ·{" "}
                          <span className="font-normal text-[#626E67]">
                            oleh {r.reporter?.name} ({r.status})
                          </span>
                        </p>
                        {r.details && <p className="text-[#48524C]">{r.details}</p>}
                      </div>
                      {r.status === "pending" && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleResolveReport(r.id, "reviewed")}
                            className="min-h-[36px] px-3 bg-white border border-[#DCE1D8] rounded-lg font-semibold cursor-pointer"
                          >
                            Tandai Ditinjau
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResolveReport(r.id, "dismissed")}
                            className="min-h-[36px] px-3 bg-white border border-[#DCE1D8] rounded-lg font-semibold text-[#626E67] cursor-pointer"
                          >
                            Abaikan
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
