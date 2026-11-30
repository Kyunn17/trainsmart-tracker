"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Eye,
  AlertCircle,
  FileText,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { deleteFact, getMyFacts } from "@/lib/api";
import {
  FACT_CATEGORY_LABELS,
  FACT_EVIDENCE_META,
  FACT_STATUS_META,
} from "@/lib/factHelpers";
import { Fact, MyFactsResponse } from "@/types/workout";

export default function MyFactsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [facts, setFacts] = useState<Fact[]>([]);
  const [meta, setMeta] = useState<MyFactsResponse["meta"] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = async () => {
    setIsLoading(true);
    const res = await getMyFacts();
    if (!res) {
      setLoadError("Gagal memuat daftar fakta Anda.");
      setIsLoading(false);
      return;
    }
    setFacts(res.data);
    setMeta(res.meta);
    setLoadError(null);
    setIsLoading(false);
  };

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    (async () => {
      const res = await getMyFacts();
      if (!active) return;
      if (!res) {
        setLoadError("Gagal memuat daftar fakta Anda.");
        setIsLoading(false);
        return;
      }
      setFacts(res.data);
      setMeta(res.meta);
      setLoadError(null);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const handleDelete = async (fact: Fact) => {
    if (!confirm(`Hapus pengajuan fakta "${fact.title}"?`)) return;
    const res = await deleteFact(fact.id);
    if (res.success) {
      reload();
    }
  };

  if (authLoading || isLoading) {
    return (
      <main className="flex-1 bg-[#F5F6F3]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-4 animate-pulse">
          <div className="h-16 bg-[#ECEFE9] rounded-xl" />
          <div className="h-44 bg-white border border-[#DCE1D8] rounded-2xl" />
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-[#F5F6F3] text-[#141916]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE1D8]">
          <div className="space-y-2">
            <Link
              href="/facts"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#48524C] hover:text-[#141916]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Feed Fakta</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#141916]">
              Fakta Saya
            </h1>
            {meta && (
              <p className="text-xs sm:text-sm text-[#48524C]">
                Total {meta.total} kiriman ·{" "}
                <span className="font-mono tabular-nums">
                  {meta.pending_count}
                </span>{" "}
                menunggu review ·{" "}
                <span className="font-mono tabular-nums">
                  {meta.approved_count}
                </span>{" "}
                terbit
                {meta.daily_submissions_limit !== null && (
                  <>
                    {" "}
                    · Kuota hari ini:{" "}
                    <span className="font-mono tabular-nums font-semibold">
                      {meta.daily_submissions_used}/{meta.daily_submissions_limit}
                    </span>
                  </>
                )}
              </p>
            )}
          </div>

          <Link
            href="/facts/submit"
            className="min-h-[44px] px-5 bg-[#C84B11] hover:bg-[#A83D0B] text-white font-semibold rounded-xl text-sm inline-flex items-center gap-2 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Ajukan Fakta Baru</span>
          </Link>
        </div>

        {loadError ? (
          <div className="bg-white border border-[#FECDD3] rounded-2xl p-6 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-[#BE123C] mx-auto" />
            <p className="text-sm">{loadError}</p>
            <button
              type="button"
              onClick={reload}
              className="min-h-[44px] px-4 bg-[#C84B11] text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              Muat Ulang
            </button>
          </div>
        ) : facts.length === 0 ? (
          <div className="bg-white border border-[#DCE1D8] rounded-2xl p-10 text-center space-y-3">
            <FileText className="w-9 h-9 text-[#8E9891] mx-auto" />
            <h2 className="text-base font-bold">Belum ada fakta yang Anda ajukan</h2>
            <p className="text-sm text-[#48524C] max-w-md mx-auto">
              Bagikan wawasan riset latihan atau nutrisi lengkap dengan sumber jurnal ilmiah untuk ditinjau Admin.
            </p>
            <Link
              href="/facts/submit"
              className="min-h-[44px] px-5 bg-[#C84B11] text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Ajukan Fakta Pertama</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {facts.map((fact) => {
              const statusMeta = FACT_STATUS_META[fact.status];
              const evMeta = FACT_EVIDENCE_META[fact.evidence_level];
              return (
                <div
                  key={fact.id}
                  className="bg-white border border-[#DCE1D8] rounded-2xl p-5 sm:p-6 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-md border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#ECEFE9] border border-[#DCE1D8]">
                        {FACT_CATEGORY_LABELS[fact.category]}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-md border ${evMeta.badgeClass}`}
                      >
                        {evMeta.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/facts/${fact.slug}`}
                        className="min-h-[44px] px-3.5 bg-[#F5F6F3] hover:bg-[#ECEFE9] border border-[#DCE1D8] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat</span>
                      </Link>
                      {fact.permissions?.can_edit && (
                        <Link
                          href={`/facts/submit?edit=${fact.id}`}
                          className="min-h-[44px] px-3.5 bg-white hover:bg-[#ECEFE9] border border-[#8E9891] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>
                            {fact.status === "rejected" ? "Perbaiki & Kirim Ulang" : "Edit"}
                          </span>
                        </Link>
                      )}
                      {fact.permissions?.can_delete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(fact)}
                          className="min-h-[44px] px-3.5 bg-white hover:bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <h2 className="text-lg font-bold text-[#141916]">{fact.title}</h2>
                  <p className="text-sm text-[#48524C]">{fact.summary}</p>

                  {fact.status === "rejected" && fact.rejection_reason && (
                    <div className="p-3.5 bg-[#FFF1F2] border border-[#FECDD3] rounded-xl text-xs text-[#BE123C] space-y-1">
                      <p className="font-bold">Alasan Penolakan Admin:</p>
                      <p>{fact.rejection_reason}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
