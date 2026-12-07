"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User as UserIcon,
  Mail,
  Phone,
  Award,
  Calendar,
  Dumbbell,
  Users,
  ShieldAlert,
  Save,
  Lock,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  apiGetProfile,
  apiUpdateProfile,
  apiDeleteProfile,
} from "@/lib/api";
import { User } from "@/types/workout";

export default function ProfilePage() {
  const router = useRouter();
  const { user: authUser, isLoading: authLoading, refreshUser, clearAuthState } = useAuth();

  const [profile, setProfile] = useState<User | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Edit form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [showPasswordFields, setShowPasswordFields] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirmation, setNewPasswordConfirmation] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Delete modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadProfile = async () => {
    setIsLoadingProfile(true);
    setLoadError(null);
    const data = await apiGetProfile();
    if (!data) {
      setLoadError("Gagal memuat detail profil Anda. Silakan coba muat ulang.");
      setIsLoadingProfile(false);
      return;
    }
    setProfile(data);
    setName(data.name || "");
    setEmail(data.email || "");
    setPhone(data.phone || "");
    setSpecialization(data.specialization || "");
    setIsLoadingProfile(false);
  };

  useEffect(() => {
    if (authLoading || !authUser) return;

    let active = true;
    (async () => {
      const data = await apiGetProfile();
      if (!active) return;
      if (!data) {
        setLoadError("Gagal memuat detail profil Anda. Silakan coba muat ulang.");
        setIsLoadingProfile(false);
        return;
      }
      setLoadError(null);
      setProfile(data);
      setName(data.name || "");
      setEmail(data.email || "");
      setPhone(data.phone || "");
      setSpecialization(data.specialization || "");
      setIsLoadingProfile(false);
    })();

    return () => {
      active = false;
    };
  }, [authLoading, authUser]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);
    setFieldErrors({});
    setIsSaving(true);

    const payload: Parameters<typeof apiUpdateProfile>[0] = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || null,
    };

    if (profile?.role === "trainer") {
      payload.specialization = specialization.trim() || null;
    }

    if (showPasswordFields && newPassword.trim()) {
      payload.current_password = currentPassword;
      payload.new_password = newPassword;
      payload.new_password_confirmation = newPasswordConfirmation;
    }

    const res = await apiUpdateProfile(payload);
    setIsSaving(false);

    if (!res.success) {
      setSaveMessage({ type: "error", text: res.message });
      if (res.errors) setFieldErrors(res.errors);
      return;
    }

    if (res.user) {
      setProfile(res.user);
      setName(res.user.name || "");
      setEmail(res.user.email || "");
      setPhone(res.user.phone || "");
      setSpecialization(res.user.specialization || "");
    }

    setCurrentPassword("");
    setNewPassword("");
    setNewPasswordConfirmation("");
    setShowPasswordFields(false);
    setSaveMessage({ type: "success", text: res.message });
    await refreshUser();
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);

    if (!deletePassword.trim()) {
      setDeleteError("Masukkan kata sandi Anda untuk konfirmasi.");
      return;
    }

    setIsDeleting(true);
    const res = await apiDeleteProfile(deletePassword);
    setIsDeleting(false);

    if (!res.success) {
      setDeleteError(res.message);
      return;
    }

    clearAuthState();
    router.replace("/");
  };

  if (authLoading || (Boolean(authUser) && isLoadingProfile)) {
    return (
      <main className="flex-1 bg-[#F5F6F3] text-[#141916]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 animate-pulse">
          <div className="h-24 bg-[#ECEFE9] rounded-2xl" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 h-72 bg-white border border-[#DCE1D8] rounded-2xl" />
            <div className="lg:col-span-7 h-96 bg-white border border-[#DCE1D8] rounded-2xl" />
          </div>
        </div>
      </main>
    );
  }

  if (loadError || !profile) {
    return (
      <main className="flex-1 bg-[#F5F6F3] text-[#141916] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#DCE1D8] rounded-2xl p-6 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-[#BE123C] mx-auto" />
          <h1 className="text-lg font-bold text-[#141916]">
            Profil Tidak Dapat Dimuat
          </h1>
          <p className="text-sm text-[#48524C]">
            {loadError || "Silakan login kembali untuk mengakses halaman profil."}
          </p>
          <button
            type="button"
            onClick={loadProfile}
            className="min-h-[44px] px-5 bg-[#C84B11] hover:bg-[#A83D0B] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Muat Ulang
          </button>
        </div>
      </main>
    );
  }

  const roleBadge = {
    admin: {
      label: "Admin",
      cls: "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]",
      avatarCls: "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]",
    },
    trainer: {
      label: "Personal Trainer",
      cls: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
      avatarCls: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
    },
    client: {
      label: "Member",
      cls: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
      avatarCls: "bg-[#FFF1EA] text-[#A83D0B] border-[#F4C4AC]",
    },
  }[profile.role];

  const initials = profile.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("");

  const joinedDate = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "-";

  return (
    <main className="flex-1 bg-[#F5F6F3] text-[#141916]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* Header */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE1D8]">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${roleBadge.cls}`}
              >
                {roleBadge.label}
              </span>
              <span className="text-xs text-[#626E67] inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Bergabung {joinedDate}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141916]">
              Profil & Pengaturan Akun
            </h1>
            <p className="text-sm text-[#48524C] mt-1">
              Lihat detail akun, perbarui informasi pribadi, atau kelola keamanan akun Anda.
            </p>
          </div>

          <Link
            href={profile.role === "trainer" ? "/trainer" : profile.role === "admin" ? "/admin" : "/"}
            className="min-h-[44px] px-4 bg-white hover:bg-[#ECEFE9] border border-[#8E9891] text-[#141916] font-semibold rounded-xl text-sm inline-flex items-center gap-2 transition-colors self-start sm:self-auto"
          >
            <span>Kembali ke Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: View Profile Details */}
          <div className="lg:col-span-5 space-y-6">
            <section
              aria-labelledby="profile-overview-heading"
              className="bg-white border border-[#DCE1D8] rounded-2xl p-6 space-y-5"
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-14 h-14 rounded-2xl border flex items-center justify-center font-bold text-lg shrink-0 ${roleBadge.avatarCls}`}
                >
                  {initials || <UserIcon className="w-6 h-6" />}
                </div>
                <div className="min-w-0">
                  <h2
                    id="profile-overview-heading"
                    className="text-lg font-bold text-[#141916] truncate"
                  >
                    {profile.name}
                  </h2>
                  <p className="text-xs text-[#626E67] truncate">{profile.email}</p>
                </div>
              </div>

              <dl className="space-y-3 pt-4 border-t border-[#ECEFE9] text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[#626E67] inline-flex items-center gap-2 shrink-0">
                    <Mail className="w-4 h-4 text-[#8E9891]" />
                    <span>Email</span>
                  </dt>
                  <dd className="font-medium text-[#141916] text-right break-all">
                    {profile.email}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[#626E67] inline-flex items-center gap-2 shrink-0">
                    <Phone className="w-4 h-4 text-[#8E9891]" />
                    <span>Telepon</span>
                  </dt>
                  <dd className="font-medium text-[#141916] text-right font-mono tabular-nums">
                    {profile.phone || (
                      <span className="text-[#8E9891] font-sans font-normal">Belum diisi</span>
                    )}
                  </dd>
                </div>

                {profile.role === "trainer" && (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-[#626E67] inline-flex items-center gap-2 shrink-0">
                        <Award className="w-4 h-4 text-[#1D4ED8]" />
                        <span>Spesialisasi</span>
                      </dt>
                      <dd className="font-medium text-[#141916] text-right">
                        {profile.specialization || "General Fitness & Hypertrophy"}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[#626E67] inline-flex items-center gap-2 shrink-0">
                        <Users className="w-4 h-4 text-[#1D4ED8]" />
                        <span>Klien Aktif</span>
                      </dt>
                      <dd className="font-bold font-mono tabular-nums text-[#1D4ED8]">
                        {profile.clients_count ?? profile.clients?.length ?? 0} Klien
                      </dd>
                    </div>
                  </>
                )}

                {profile.role === "client" && (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-[#626E67] inline-flex items-center gap-2 shrink-0">
                        <Dumbbell className="w-4 h-4 text-[#C84B11]" />
                        <span>Split Aktif</span>
                      </dt>
                      <dd className="font-medium text-[#141916] text-right">
                        {profile.active_plan?.split?.name ? (
                          <span>
                            {profile.active_plan.split.name} (
                            <span className="font-mono tabular-nums">
                              {profile.active_plan.days_per_week}
                            </span>
                            x/mg)
                          </span>
                        ) : (
                          <Link
                            href="/onboarding"
                            className="text-[#C84B11] hover:underline font-semibold"
                          >
                            Belum dipilih
                          </Link>
                        )}
                      </dd>
                    </div>

                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-[#626E67] inline-flex items-center gap-2 shrink-0">
                        <Users className="w-4 h-4 text-[#047857]" />
                        <span>Personal Trainer</span>
                      </dt>
                      <dd className="font-medium text-[#141916] text-right">
                        {profile.trainer ? (
                          <span>{profile.trainer.name}</span>
                        ) : (
                          <Link
                            href="/client/trainer"
                            className="text-[#C84B11] hover:underline font-semibold"
                          >
                            Pilih Trainer
                          </Link>
                        )}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[#626E67] inline-flex items-center gap-2 shrink-0">
                        <CheckCircle2 className="w-4 h-4 text-[#047857]" />
                        <span>Total Set Tercatat</span>
                      </dt>
                      <dd className="font-bold font-mono tabular-nums text-[#141916]">
                        {profile.workout_logs_count ?? 0} set
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </section>

            {/* Danger Zone */}
            <section
              aria-labelledby="danger-zone-heading"
              className="bg-[#FFF1F2]/50 border border-[#FECDD3] rounded-2xl p-6 space-y-3"
            >
              <div className="flex items-center gap-2 text-[#BE123C]">
                <Trash2 className="w-4 h-4 shrink-0" />
                <h2 id="danger-zone-heading" className="text-sm font-bold">
                  Hapus Akun
                </h2>
              </div>

              {profile.role === "admin" ? (
                <p className="text-xs text-[#48524C] leading-relaxed">
                  Akun dengan peran Admin tidak dapat dihapus melalui halaman profil demi keamanan sistem.
                </p>
              ) : (
                <>
                  <p className="text-xs text-[#48524C] leading-relaxed">
                    {profile.role === "trainer"
                      ? "Menghapus akun akan menghapus profil trainer Anda secara permanen dan melepas tautan bimbingan dari klien Anda."
                      : "Menghapus akun akan menghapus profil, jadwal latihan, dan seluruh riwayat workout log Anda secara permanen."}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDeletePassword("");
                      setDeleteError(null);
                      setIsDeleteModalOpen(true);
                    }}
                    className="min-h-[44px] px-4 w-full bg-white hover:bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C] text-xs font-semibold rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus Profil Saya</span>
                  </button>
                </>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN: Edit Profile Form */}
          <div className="lg:col-span-7">
            <section
              aria-labelledby="edit-profile-heading"
              className="bg-white border border-[#DCE1D8] rounded-2xl p-6 space-y-6"
            >
              <div>
                <h2
                  id="edit-profile-heading"
                  className="text-lg font-bold text-[#141916]"
                >
                  Edit Informasi Profil
                </h2>
                <p className="text-xs text-[#626E67] mt-0.5">
                  Perubahan nama, kontak, dan spesialisasi akan langsung tampil di dashboard Anda.
                </p>
              </div>

              {saveMessage && (
                <div
                  role="status"
                  className={`p-3.5 rounded-xl border text-xs font-medium flex items-start gap-2.5 ${
                    saveMessage.type === "success"
                      ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
                      : "bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]"
                  }`}
                >
                  {saveMessage.type === "success" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{saveMessage.text}</span>
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-semibold text-[#48524C] mb-1.5"
                  >
                    Nama Lengkap
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama lengkap Anda"
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F5F6F3] border border-[#DCE1D8] focus:border-[#C84B11] focus:bg-white rounded-xl text-sm text-[#141916] outline-none transition-colors"
                  />
                  {fieldErrors.name && (
                    <p className="text-xs text-[#BE123C] mt-1">{fieldErrors.name[0]}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="profile-email"
                    className="block text-xs font-semibold text-[#48524C] mb-1.5"
                  >
                    Alamat Email
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@contoh.com"
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F5F6F3] border border-[#DCE1D8] focus:border-[#C84B11] focus:bg-white rounded-xl text-sm text-[#141916] outline-none transition-colors"
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-[#BE123C] mt-1">{fieldErrors.email[0]}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="profile-phone"
                    className="block text-xs font-semibold text-[#48524C] mb-1.5"
                  >
                    Nomor Telepon / WhatsApp
                  </label>
                  <input
                    id="profile-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F5F6F3] border border-[#DCE1D8] focus:border-[#C84B11] focus:bg-white rounded-xl text-sm text-[#141916] outline-none transition-colors"
                  />
                  {fieldErrors.phone && (
                    <p className="text-xs text-[#BE123C] mt-1">{fieldErrors.phone[0]}</p>
                  )}
                </div>

                {profile.role === "trainer" && (
                  <div>
                    <label
                      htmlFor="profile-specialization"
                      className="block text-xs font-semibold text-[#48524C] mb-1.5"
                    >
                      Spesialisasi Coaching
                    </label>
                    <input
                      id="profile-specialization"
                      type="text"
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      placeholder="Contoh: Hypertrophy, Strength & Body Recomposition"
                      className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F5F6F3] border border-[#DCE1D8] focus:border-[#1D4ED8] focus:bg-white rounded-xl text-sm text-[#141916] outline-none transition-colors"
                    />
                    {fieldErrors.specialization && (
                      <p className="text-xs text-[#BE123C] mt-1">
                        {fieldErrors.specialization[0]}
                      </p>
                    )}
                  </div>
                )}

                {/* Optional Password Update */}
                <div className="pt-2 border-t border-[#ECEFE9]">
                  <button
                    type="button"
                    onClick={() => setShowPasswordFields((prev) => !prev)}
                    className="min-h-[44px] px-3 -mx-3 text-xs font-semibold text-[#48524C] hover:text-[#141916] inline-flex items-center gap-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#A83D0B]" />
                    <span>
                      {showPasswordFields
                        ? "Batal Ubah Kata Sandi"
                        : "Ubah Kata Sandi (Opsional)"}
                    </span>
                  </button>

                  {showPasswordFields && (
                    <div className="mt-3 p-4 bg-[#F5F6F3] border border-[#DCE1D8] rounded-xl space-y-3">
                      <div>
                        <label
                          htmlFor="current-password"
                          className="block text-xs font-semibold text-[#48524C] mb-1"
                        >
                          Kata Sandi Saat Ini
                        </label>
                        <input
                          id="current-password"
                          type="password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#DCE1D8] focus:border-[#C84B11] rounded-xl text-sm text-[#141916] outline-none"
                        />
                        {fieldErrors.current_password && (
                          <p className="text-xs text-[#BE123C] mt-1">
                            {fieldErrors.current_password[0]}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="new-password"
                            className="block text-xs font-semibold text-[#48524C] mb-1"
                          >
                            Kata Sandi Baru (min. 8 karakter)
                          </label>
                          <input
                            id="new-password"
                            type="password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#DCE1D8] focus:border-[#C84B11] rounded-xl text-sm text-[#141916] outline-none"
                          />
                          {fieldErrors.new_password && (
                            <p className="text-xs text-[#BE123C] mt-1">
                              {fieldErrors.new_password[0]}
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="new-password-confirm"
                            className="block text-xs font-semibold text-[#48524C] mb-1"
                          >
                            Konfirmasi Kata Sandi Baru
                          </label>
                          <input
                            id="new-password-confirm"
                            type="password"
                            value={newPasswordConfirmation}
                            onChange={(e) => setNewPasswordConfirmation(e.target.value)}
                            placeholder="••••••••"
                            className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#DCE1D8] focus:border-[#C84B11] rounded-xl text-sm text-[#141916] outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="min-h-[44px] px-6 bg-[#C84B11] hover:bg-[#A83D0B] disabled:opacity-60 text-white font-semibold rounded-xl text-sm inline-flex items-center gap-2 transition-colors shadow-xs cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSaving ? "Menyimpan..." : "Simpan Perubahan"}</span>
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141916]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeleting) {
              setIsDeleteModalOpen(false);
            }
          }}
        >
          <div className="w-full max-w-md bg-white border border-[#DCE1D8] rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#BE123C]">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <h3 id="delete-modal-title" className="text-base font-bold">
                  Konfirmasi Hapus Akun
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isDeleting}
                className="h-9 w-9 rounded-lg bg-[#ECEFE9] text-[#48524C] flex items-center justify-center cursor-pointer"
                aria-label="Tutup dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#48524C] leading-relaxed">
              Tindakan ini tidak dapat dibatalkan. Masukkan kata sandi Anda saat ini untuk mengonfirmasi penghapusan akun{" "}
              <strong className="text-[#141916]">{profile.email}</strong>.
            </p>

            {deleteError && (
              <div className="p-3 bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C] text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmDelete} className="space-y-4">
              <div>
                <label
                  htmlFor="delete-confirm-password"
                  className="block text-xs font-semibold text-[#48524C] mb-1.5"
                >
                  Kata Sandi Saat Ini
                </label>
                <input
                  id="delete-confirm-password"
                  type="password"
                  required
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Masukkan kata sandi Anda"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-[#F5F6F3] border border-[#DCE1D8] focus:border-[#BE123C] focus:bg-white rounded-xl text-sm text-[#141916] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  disabled={isDeleting}
                  className="min-h-[44px] px-4 bg-white hover:bg-[#ECEFE9] border border-[#8E9891] text-[#141916] text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isDeleting}
                  className="min-h-[44px] px-4 bg-[#BE123C] hover:bg-[#9F1239] disabled:opacity-60 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {isDeleting ? "Menghapus..." : "Ya, Hapus Akun Permanen"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
