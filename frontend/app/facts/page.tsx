"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Newspaper,
  Search,
  Plus,
  FileText,
  ThumbsUp,
  BookOpen,
  MessageSquare,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getFacts } from "@/lib/api";
import {
  FACT_CATEGORY_LABELS,
  FACT_EVIDENCE_META,
  authorRoleBadgeText,
} from "@/lib/factHelpers";
import { Fact, FactCategory, FactEvidenceLevel } from "@/types/workout";

export default function FactsFeedPage() {
  const { user } = useAuth();
  const [facts, setFacts] = useState<Fact[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [category, setCategory] = useState<string>("all");
  const [evidenceLevel, setEvidenceLevel] = useState<string>("all");
  const [sort, setSort] = useState<"latest" | "most_helpful">("latest");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [minVotesNote, setMinVotesNote] = useState(5);

  const fetchFeed = async (targetPage = page) => {
    setIsLoading(true);
    setLoadError(null);
    const res = await getFacts({
      category,
      evidence_level: evidenceLevel,
      search,
      sort,
      page: targetPage,
    });
    if (!res) {
      setLoadError("Gagal memuat daftar fakta. Silakan coba lagi.");
      setIsLoading(false);
      return;
    }
    setFacts(res.data);
    setLastPage(res.meta.last_page);
    setMinVotesNote(res.meta.most_helpful_min_votes);
    setIsLoading(false);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await getFacts({
        category,
        evidence_level: evidenceLevel,
        search,
        sort,
        page,
      });
      if (!active) return;
      if (!res) {
        setLoadError("Gagal memuat daftar fakta. Silakan coba lagi.");
        setIsLoading(false);
        return;
      }
      setLoadError(null);
      setFacts(res.data);
      setLastPage(res.meta.last_page);
      setMinVotesNote(res.meta.most_helpful_min_votes);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [category, evidenceLevel, sort, search, page]);

  const categories: Array<{ key: "all" | FactCategory; label: string }> = [
    { key: "all", label: "Semua" },
    { key: "training", label: FACT_CATEGORY_LABELS.training },
    { key: "nutrition", label: FACT_CATEGORY_LABELS.nutrition },
    { key: "recovery", label: FACT_CATEGORY_LABELS.recovery },
    { key: "myth", label: FACT_CATEGORY_LABELS.myth },
  ];

  return (
    <main className="flex-1 bg-[#F5F6F3] text-[#141916]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* Editorial Header */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#DCE1D8]">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#A83D0B] uppercase tracking-wider">
              <Newspaper className="w-4 h-4" />
              <span>Riset & Edukasi Komunitas</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#141916]">
              Fakta Gym Berbasis Riset
            </h1>
            <p className="text-sm sm:text-base text-[#48524C] leading-relaxed">
              Kumpulan ringkasan riset latihan, nutrisi, pemulihan, dan pelurusan mitos gym.
              Setiap kiriman komunitas wajib menyertakan sumber ilmiah dan ditinjau Admin sebelum terbit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {user ? (
              <>
                <Link
                  href="/facts/my"
                  className="min-h-[44px] px-4 bg-white hover:bg-[#ECEFE9] border border-[#8E9891] text-[#141916] font-semibold rounded-xl text-sm inline-flex items-center gap-2 transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  <span>Fakta Saya</span>
                </Link>
                <Link
                  href="/facts/submit"
                  className="min-h-[44px] px-5 bg-[#C84B11] hover:bg-[#A83D0B] text-white font-semibold rounded-xl text-sm inline-flex items-center gap-2 transition-colors shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Ajukan Fakta</span>
                </Link>
              </>
            ) : (
              <Link
                href="/login"
                className="min-h-[44px] px-5 bg-[#C84B11] hover:bg-[#A83D0B] text-white font-semibold rounded-xl text-sm inline-flex items-center gap-2 transition-colors shadow-xs"
              >
                <span>Masuk untuk Vote & Ajukan Fakta</span>
              </Link>
            )}
          </div>
        </section>

        {/* Filters Bar */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => {
              const active = category === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => {
                    setCategory(cat.key);
                    setPage(1);
                    setIsLoading(true);
                  }}
                  className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#141916] text-white border-[#141916]"
                      : "bg-white text-[#48524C] border-[#DCE1D8] hover:border-[#8E9891] hover:text-[#141916]"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-[#626E67] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                  setIsLoading(true);
                }}
                placeholder="Cari topik riset (mis. protein, frekuensi, tidur)..."
                aria-label="Cari fakta riset"
                className="w-full min-h-[44px] pl-10 pr-4 bg-white border border-[#DCE1D8] focus:border-[#C84B11] rounded-xl text-sm text-[#141916] outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={evidenceLevel}
                onChange={(e) => {
                  setEvidenceLevel(e.target.value);
                  setPage(1);
                  setIsLoading(true);
                }}
                aria-label="Filter tingkat bukti"
                className="w-full min-h-[44px] px-3.5 bg-white border border-[#DCE1D8] focus:border-[#C84B11] rounded-xl text-sm text-[#141916] outline-none"
              >
                <option value="all">Semua Tingkat Bukti</option>
                <option value="strong">Bukti Kuat</option>
                <option value="moderate">Bukti Sedang</option>
                <option value="limited">Bukti Terbatas</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as "latest" | "most_helpful");
                  setPage(1);
                  setIsLoading(true);
                }}
                aria-label="Urutkan fakta"
                className="w-full min-h-[44px] px-3.5 bg-white border border-[#DCE1D8] focus:border-[#C84B11] rounded-xl text-sm text-[#141916] outline-none"
              >
                <option value="latest">Terbaru Terbit</option>
                <option value="most_helpful">
                  Paling Membantu (min. {minVotesNote} vote)
                </option>
              </select>
            </div>
          </div>
        </section>

        {/* Content Area */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-pulse">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-56 bg-white border border-[#DCE1D8] rounded-2xl p-6"
              />
            ))}
          </div>
        ) : loadError ? (
          <div className="bg-white border border-[#FECDD3] rounded-2xl p-8 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-[#BE123C] mx-auto" />
            <p className="text-sm font-medium text-[#141916]">{loadError}</p>
            <button
              type="button"
              onClick={() => fetchFeed(page)}
              className="min-h-[44px] px-5 bg-[#C84B11] text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : facts.length === 0 ? (
          <div className="bg-white border border-[#DCE1D8] rounded-2xl p-10 text-center space-y-3">
            <Newspaper className="w-9 h-9 text-[#8E9891] mx-auto" />
            <h2 className="text-base font-bold text-[#141916]">
              Belum ada fakta yang cocok
            </h2>
            <p className="text-sm text-[#48524C] max-w-md mx-auto">
              Coba ubah filter kategori atau kata kunci pencarian Anda.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {facts.map((fact) => {
              const evMeta = FACT_EVIDENCE_META[fact.evidence_level as FactEvidenceLevel];
              return (
                <article
                  key={fact.id}
                  className="bg-white border border-[#DCE1D8] hover:border-[#8E9891] rounded-2xl p-6 flex flex-col justify-between gap-5 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[#ECEFE9] text-[#141916] border border-[#DCE1D8]">
                          {FACT_CATEGORY_LABELS[fact.category]}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${evMeta.badgeClass}`}
                        >
                          {evMeta.label}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-[#047857] inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Ditinjau Admin</span>
                      </span>
                    </div>

                    <Link
                      href={`/facts/${fact.slug}`}
                      className="block group"
                    >
                      <h2 className="text-lg font-bold text-[#141916] group-hover:text-[#A83D0B] transition-colors leading-snug">
                        {fact.title}
                      </h2>
                    </Link>

                    <p className="text-sm text-[#48524C] leading-relaxed line-clamp-3">
                      {fact.summary}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#ECEFE9] flex flex-wrap items-center justify-between gap-3 text-xs text-[#626E67]">
                    <div className="flex flex-wrap items-center gap-3">
                      <span>{authorRoleBadgeText(fact.author?.role)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <BookOpen className="w-3.5 h-3.5 text-[#8E9891]" />
                        {fact.sources_count} sumber
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <ThumbsUp className="w-3.5 h-3.5 text-[#8E9891]" />
                        {fact.helpful_ratio !== null
                          ? `${fact.helpful_ratio}% (${fact.total_votes_count})`
                          : "Belum ada vote"}
                      </span>
                      {fact.critiques_count > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <MessageSquare className="w-3.5 h-3.5 text-[#8E9891]" />
                          {fact.critiques_count}
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/facts/${fact.slug}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#A83D0B] hover:underline"
                    >
                      <span>Baca</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {lastPage > 1 && (
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                setIsLoading(true);
              }}
              className="min-h-[44px] px-4 bg-white border border-[#DCE1D8] disabled:opacity-50 rounded-xl text-sm font-semibold cursor-pointer"
            >
              Sebelumnya
            </button>
            <span className="text-xs font-mono tabular-nums text-[#48524C] px-3">
              Halaman {page} / {lastPage}
            </span>
            <button
              type="button"
              disabled={page >= lastPage}
              onClick={() => {
                setPage((p) => Math.min(lastPage, p + 1));
                setIsLoading(true);
              }}
              className="min-h-[44px] px-4 bg-white border border-[#DCE1D8] disabled:opacity-50 rounded-xl text-sm font-semibold cursor-pointer"
            >
              Berikutnya
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
