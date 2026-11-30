import {
  FactCategory,
  FactEvidenceLevel,
  FactReportReason,
  FactStatus,
  UserRole,
} from "@/types/workout";

export const FACT_CATEGORY_LABELS: Record<FactCategory, string> = {
  training: "Latihan",
  nutrition: "Nutrisi",
  recovery: "Pemulihan",
  myth: "Mitos vs Fakta",
};

export const FACT_EVIDENCE_META: Record<
  FactEvidenceLevel,
  { label: string; badgeClass: string; description: string }
> = {
  strong: {
    label: "Bukti Kuat",
    badgeClass: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    description: "Didukung meta-analisis atau banyak uji terkontrol yang konsisten.",
  },
  moderate: {
    label: "Bukti Sedang",
    badgeClass: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
    description: "Didukung beberapa studi dengan hasil yang cukup konsisten.",
  },
  limited: {
    label: "Bukti Terbatas",
    badgeClass: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    description: "Temuan awal atau sampel terbatas; masih butuh penelitian lanjutan.",
  },
};

export const FACT_STATUS_META: Record<
  FactStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "Menunggu Review",
    badgeClass: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  },
  approved: {
    label: "Dipublikasikan",
    badgeClass: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
  },
  rejected: {
    label: "Perlu Perbaikan",
    badgeClass: "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]",
  },
  archived: {
    label: "Diarsipkan",
    badgeClass: "bg-[#ECEFE9] text-[#48524C] border-[#DCE1D8]",
  },
};

export const FACT_REPORT_REASON_LABELS: Record<FactReportReason, string> = {
  inaccurate: "Klaim tidak akurat",
  misleading_source: "Sumber tidak relevan / menyesatkan",
  medical_claim: "Mengandung klaim medis / pengobatan",
  promotion: "Promosi produk / suplemen",
  abusive: "Bahasa kasar / tidak konstruktif",
  other: "Lainnya",
};

export function authorRoleBadgeText(role?: UserRole | null): string {
  if (role === "admin") return "Tim Editorial Admin";
  if (role === "trainer") return "Diposting oleh Trainer";
  return "Diposting oleh Member";
}

export function resolveSourceHref(doiOrUrl?: string | null): string | null {
  if (!doiOrUrl) return null;
  const trimmed = doiOrUrl.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^10\.\d{4,9}\//i.test(trimmed)) return `https://doi.org/${trimmed}`;
  return null;
}
