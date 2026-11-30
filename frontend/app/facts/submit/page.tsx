"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Send,
  BookOpen,
  AlertCircle,
  CheckCircle2,
  Info,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { createFact, getFactDetail, updateFact } from "@/lib/api";
import { FACT_CATEGORY_LABELS, FACT_EVIDENCE_META } from "@/lib/factHelpers";
import { FactCategory, FactEvidenceLevel, FactPayload } from "@/types/workout";

interface SourceDraft {
  title: string;
  authors: string;
  year: string;
  journal: string;
  doi_or_url: string;
}

const emptySource = (): SourceDraft => ({
  title: "",
  authors: "",
  year: "",
  journal: "",
  doi_or_url: "",
});

function SubmitFactInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editIdParam = searchParams.get("edit");
  const editId = editIdParam ? Number(editIdParam) : null;

  const { user, isLoading: authLoading } = useAuth();
  const [isLoadingEdit, setIsLoadingEdit] = useState(Boolean(editId));
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<FactCategory>("training");
  const [practicalTakeaway, setPracticalTakeaway] = useState("");
  const [evidenceLevel, setEvidenceLevel] = useState<FactEvidenceLevel>("moderate");
  const [sources, setSources] = useState<SourceDraft[]>([emptySource()]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!editId || authLoading || !user) return;
    let active = true;
    (async () => {
      const res = await getFactDetail(editId);
      if (!active) return;
      if (res.success && res.data) {
        const f = res.data;
        setTitle(f.title);
        setSummary(f.summary);
        setBody(f.body);
        setCategory(f.category);
        setPracticalTakeaway(f.practical_takeaway);
        setEvidenceLevel(f.evidence_level);
        if (f.sources && f.sources.length > 0) {
          setSources(
            f.sources.map((s) => ({
              title: s.title || "",
              authors: s.authors || "",
              year: s.year ? String(s.year) : "",
              journal: s.journal || "",
              doi_or_url: s.doi_or_url || "",
            }))
          );
        }
      } else {
        setFeedback({
          type: "error",
          text: res.message || "Gagal memuat fakta untuk diedit.",
        });
      }
      setIsLoadingEdit(false);
    })();
    return () => {
      active = false;
    };
  }, [editId, authLoading, user]);

  const handleSourceChange = (
    idx: number,
    key: keyof SourceDraft,
    val: string
  ) => {
    setSources((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, [key]: val } : s))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setFieldErrors({});
    setIsSubmitting(true);

    const payload: FactPayload = {
      title: title.trim(),
      summary: summary.trim(),
      body: body.trim(),
      category,
      practical_takeaway: practicalTakeaway.trim(),
      evidence_level: evidenceLevel,
      sources: sources.map((s) => ({
        title: s.title.trim(),
        authors: s.authors.trim() || null,
        year: s.year.trim() ? Number(s.year.trim()) : null,
        journal: s.journal.trim() || null,
        doi_or_url: s.doi_or_url.trim(),
      })),
    };

    const res = editId
      ? await updateFact(editId, payload)
      : await createFact(payload);

    setIsSubmitting(false);

    if (!res.success) {
      setFeedback({ type: "error", text: res.message });
      if (res.errors) setFieldErrors(res.errors);
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setTimeout(() => {
      router.push(user?.role === "admin" ? "/facts" : "/facts/my");
    }, 900);
  };

  if (authLoading || isLoadingEdit) {
    return (
      <main className="flex-1 bg-[#F5F6F3]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-4 animate-pulse">
          <div className="h-12 bg-[#ECEFE9] rounded-xl" />
          <div className="h-96 bg-white border border-[#DCE1D8] rounded-2xl" />
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-[#F5F6F3] text-[#141916]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/facts"
            className="min-h-[44px] px-3.5 bg-white hover:bg-[#ECEFE9] border border-[#DCE1D8] rounded-xl text-sm font-semibold inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Fakta</span>
          </Link>

          <Link
            href="/facts/my"
            className="min-h-[44px] px-3.5 bg-white hover:bg-[#ECEFE9] border border-[#8E9891] rounded-xl text-sm font-semibold inline-flex items-center"
          >
            Fakta Saya
          </Link>
        </div>

        <section className="bg-white border border-[#DCE1D8] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5 border-b border-[#ECEFE9] pb-5">
            <h1 className="text-2xl font-bold text-[#141916]">
              {editId ? "Edit & Kirim Ulang Fakta" : "Ajukan Fakta Riset Gym"}
            </h1>
            <p className="text-xs sm:text-sm text-[#48524C]">
              {user?.role === "admin"
                ? "Sebagai Admin, fakta yang Anda buat akan langsung dipublikasikan."
                : "Fakta Anda akan masuk antrean tinjauan Admin sebelum terbit. Mengedit fakta yang sudah terbit akan mengembalikannya ke status menunggu review."}
            </p>
          </div>

          <div className="p-4 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl text-xs text-[#1D4ED8] flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Panduan Penulisan Ilmiah:</p>
              <p className="text-[#141916]">
                Gunakan bahasa yang hati-hati (&quot;cenderung&quot;, &quot;pada sebagian besar orang&quot;), hindari klaim pengobatan medis atau promosi suplemen, dan sertakan minimal 1 sumber jurnal/DOI/URL yang valid.
              </p>
            </div>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-medium flex items-start gap-2 ${
                feedback.type === "success"
                  ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
                  : "bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-[#48524C] mb-1.5">
                Judul Fakta (min. 10 karakter)
              </label>
              <input
                type="text"
                required
                minLength={10}
                maxLength={255}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Melatih Setiap Otot 2x Seminggu Cenderung Lebih Efektif untuk Hipertrofi"
                className="w-full min-h-[44px] px-3.5 bg-[#F5F6F3] border border-[#DCE1D8] focus:border-[#C84B11] focus:bg-white rounded-xl text-sm outline-none"
              />
              {fieldErrors.title && (
                <p className="text-xs text-[#BE123C] mt-1">{fieldErrors.title[0]}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#48524C] mb-1.5">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FactCategory)}
                  className="w-full min-h-[44px] px-3.5 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl text-sm outline-none"
                >
                  {(Object.keys(FACT_CATEGORY_LABELS) as FactCategory[]).map((k) => (
                    <option key={k} value={k}>
                      {FACT_CATEGORY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#48524C] mb-1.5">
                  Saran Tingkat Bukti (Final ditentukan Admin)
                </label>
                <select
                  value={evidenceLevel}
                  onChange={(e) =>
                    setEvidenceLevel(e.target.value as FactEvidenceLevel)
                  }
                  className="w-full min-h-[44px] px-3.5 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl text-sm outline-none"
                >
                  {(Object.keys(FACT_EVIDENCE_META) as FactEvidenceLevel[]).map((k) => (
                    <option key={k} value={k}>
                      {FACT_EVIDENCE_META[k].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#48524C] mb-1.5">
                Ringkasan Singkat (1–2 kalimat, maks. 400 karakter)
              </label>
              <textarea
                rows={2}
                required
                minLength={20}
                maxLength={400}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Ringkasan temuan utama penelitian..."
                className="w-full p-3.5 bg-[#F5F6F3] border border-[#DCE1D8] focus:border-[#C84B11] focus:bg-white rounded-xl text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#48524C] mb-1.5">
                Penjelasan Lengkap (min. 40 karakter)
              </label>
              <textarea
                rows={5}
                required
                minLength={40}
                maxLength={10000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Jelaskan mekanisme, konteks penelitian, serta batasan temuannya..."
                className="w-full p-3.5 bg-[#F5F6F3] border border-[#DCE1D8] focus:border-[#C84B11] focus:bg-white rounded-xl text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#48524C] mb-1.5">
                Saran Penerapan Praktis (Practical Takeaway)
              </label>
              <textarea
                rows={2}
                required
                minLength={10}
                maxLength={2000}
                value={practicalTakeaway}
                onChange={(e) => setPracticalTakeaway(e.target.value)}
                placeholder="Bagaimana member bisa menerapkannya di jadwal latihan atau nutrisi harian?"
                className="w-full p-3.5 bg-[#F5F6F3] border border-[#DCE1D8] focus:border-[#C84B11] focus:bg-white rounded-xl text-sm outline-none"
              />
            </div>

            {/* Sources */}
            <div className="space-y-3 pt-2 border-t border-[#ECEFE9]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#141916] flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#A83D0B]" />
                  <span>Sumber Ilmiah (Wajib minimal 1)</span>
                </h2>
                {sources.length < 5 && (
                  <button
                    type="button"
                    onClick={() => setSources((prev) => [...prev, emptySource()])}
                    className="min-h-[36px] px-3 bg-[#ECEFE9] hover:bg-[#DCE1D8] rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Sumber</span>
                  </button>
                )}
              </div>

              {sources.map((src, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#48524C]">
                      Sumber #{idx + 1}
                    </span>
                    {sources.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSources((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-xs text-[#BE123C] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    required
                    value={src.title}
                    onChange={(e) => handleSourceChange(idx, "title", e.target.value)}
                    placeholder="Judul artikel / paper ilmiah *"
                    className="w-full min-h-[44px] px-3 bg-white border border-[#DCE1D8] rounded-xl text-sm outline-none"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={src.authors}
                      onChange={(e) => handleSourceChange(idx, "authors", e.target.value)}
                      placeholder="Penulis (mis. Schoenfeld et al.)"
                      className="w-full min-h-[44px] px-3 bg-white border border-[#DCE1D8] rounded-xl text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={src.journal}
                      onChange={(e) => handleSourceChange(idx, "journal", e.target.value)}
                      placeholder="Jurnal (mis. Sports Medicine)"
                      className="w-full min-h-[44px] px-3 bg-white border border-[#DCE1D8] rounded-xl text-xs outline-none"
                    />
                    <input
                      type="number"
                      min={1950}
                      max={new Date().getFullYear() + 1}
                      value={src.year}
                      onChange={(e) => handleSourceChange(idx, "year", e.target.value)}
                      placeholder="Tahun (mis. 2016)"
                      className="w-full min-h-[44px] px-3 bg-white border border-[#DCE1D8] rounded-xl text-xs outline-none"
                    />
                  </div>

                  <div>
                    <input
                      type="text"
                      required
                      value={src.doi_or_url}
                      onChange={(e) =>
                        handleSourceChange(idx, "doi_or_url", e.target.value)
                      }
                      placeholder="URL (https://...) atau DOI (10.1007/...) *"
                      className="w-full min-h-[44px] px-3 bg-white border border-[#DCE1D8] rounded-xl text-xs font-mono outline-none"
                    />
                    <p className="text-[11px] text-[#626E67] mt-1">
                      Format valid: tautan https://... atau nomor DOI diawali 10.xxxx/...
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[44px] px-6 bg-[#C84B11] hover:bg-[#A83D0B] disabled:opacity-60 text-white font-semibold rounded-xl text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? "Mengirim..."
                    : editId
                    ? "Simpan & Kirim Ulang"
                    : "Kirim Pengajuan"}
                </span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}

export default function SubmitFactPage() {
  return (
    <Suspense
      fallback={
        <main className="flex-1 bg-[#F5F6F3] p-8 text-center text-sm text-[#48524C]">
          Memuat formulir...
        </main>
      }
    >
      <SubmitFactInner />
    </Suspense>
  );
}
