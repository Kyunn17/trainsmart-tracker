import {
  AdminExercisePayload,
  AdminFactsQueueResponse,
  Category,
  ClientProgressResponse,
  CoachingRequest,
  CustomExercisePayload,
  DailySession,
  DailySessionStatus,
  Exercise,
  ExerciseFilters,
  Fact,
  FactEvidenceLevel,
  FactPayload,
  FactReportReason,
  FactVoteValue,
  MyExercisesResponse,
  MyFactsResponse,
  PaginatedExercisesResponse,
  PaginatedFactsResponse,
  SaveUserPlanPayload,
  ScheduleWarning,
  Split,
  TodaySessionResponse,
  TrainerClientTodayResponse,
  UpdateProfilePayload,
  User,
  UserPlan,
  WeekOverviewDay,
  WeeklyEvaluationResponse,
  WorkoutLogEntry,
} from "@/types/workout";
import {
  createInitialDemoDatabase,
  DEMO_CATEGORIES,
  DemoDatabase,
  DemoUserRecord,
} from "@/lib/demoData";

const STORAGE_KEY = "trainsmart_demo_db_v1";
const VOTE_STORAGE_KEY = "trainsmart_demo_votes_v1";
const TOKEN_KEY = "trainsmart_token";

function loadDb(): DemoDatabase {
  if (typeof window === "undefined") {
    return createInitialDemoDatabase();
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = createInitialDemoDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
      return init;
    }
    return JSON.parse(raw) as DemoDatabase;
  } catch {
    return createInitialDemoDatabase();
  }
}

function saveDb(db: DemoDatabase): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function loadVotes(): Record<string, FactVoteValue> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(VOTE_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveVotes(votes: Record<string, FactVoteValue>): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(VOTE_STORAGE_KEY, JSON.stringify(votes));
}

export function resetDemoDatabase(): void {
  if (typeof window === "undefined") return;
  const init = createInitialDemoDatabase();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
  localStorage.removeItem(VOTE_STORAGE_KEY);
}

function getDemoUserIdFromToken(): number | null {
  if (typeof window === "undefined") return null;
  const tok = localStorage.getItem(TOKEN_KEY);
  if (!tok || !tok.startsWith("demo_token_")) return null;
  const id = Number(tok.replace("demo_token_", ""));
  return Number.isFinite(id) ? id : null;
}

function stripPassword(u: DemoUserRecord): User {
  const copy = { ...u };
  delete (copy as Partial<DemoUserRecord>).password;
  return copy;
}

function sanitizeUser(u: DemoUserRecord, db: DemoDatabase): User {
  const rest = stripPassword(u);
  const trainer = u.trainer_id
    ? db.users.find((x) => x.id === u.trainer_id)
    : null;
  const clients = db.users
    .filter((x) => x.trainer_id === u.id)
    .map(stripPassword);
  const activePlan = db.userPlans.find(
    (p) => p.user_id === u.id && p.is_active
  ) || null;
  const workoutLogsCount = db.workoutLogs.filter(
    (l) => l.user_id === u.id
  ).length;
  const plansCount = db.userPlans.filter((p) => p.user_id === u.id).length;

  return {
    ...rest,
    trainer: trainer ? stripPassword(trainer) : null,
    clients,
    clients_count: clients.length,
    workout_logs_count: workoutLogsCount,
    plans_count: plansCount,
    active_plan: activePlan,
  };
}

function currentUser(db: DemoDatabase): DemoUserRecord | null {
  const id = getDemoUserIdFromToken();
  if (!id) return null;
  return db.users.find((u) => u.id === id) || null;
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-") || `item-${Date.now()}`
  );
}

function mondayDayOfWeek(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00`);
  const jsDay = d.getDay();
  return jsDay === 0 ? 7 : jsDay;
}

function isoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

const DAY_SHORTS = ["", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const DAY_NAMES = [
  "",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];

function computeScheduleWarningsAndFreq(
  split: Split,
  schedule: Array<{ day_of_week: number; split_session_id: number | null }>
): { warnings: ScheduleWarning[]; muscle_frequency: Record<string, number> } {
  const warnings: ScheduleWarning[] = [];
  const freq: Record<string, number> = {};
  const sessionsMap = new Map((split.sessions || []).map((s) => [s.id, s]));

  const sorted = [...schedule].sort((a, b) => a.day_of_week - b.day_of_week);
  const activeDays = sorted.filter((s) => s.split_session_id !== null);

  if (activeDays.length === 7) {
    warnings.push({
      code: "no_rest_day",
      severity: "warning",
      message:
        "Anda belum menyisakan hari istirahat sama sekali dalam seminggu. Sisakan minimal 1 hari rest untuk pemulihan.",
      days: [1, 2, 3, 4, 5, 6, 7],
    });
  }

  let hasLower = false;
  let hasChest = false;
  let hasBack = false;

  for (const item of activeDays) {
    const sess = item.split_session_id
      ? sessionsMap.get(item.split_session_id)
      : null;
    if (!sess) continue;
    for (const mg of sess.muscle_groups) {
      freq[mg] = (freq[mg] || 0) + 1;
      if (["Quads", "Hamstrings", "Glutes", "Calves"].includes(mg))
        hasLower = true;
      if (mg === "Chest") hasChest = true;
      if (mg === "Back") hasBack = true;
    }
  }

  if (activeDays.length > 0 && !hasLower) {
    warnings.push({
      code: "no_lower_body_session",
      severity: "warning",
      message: "Belum ada sesi tubuh bawah (kaki/lower body) dalam jadwal minggu ini.",
      days: [],
    });
  }
  if (activeDays.length > 0 && !hasChest) {
    warnings.push({
      code: "no_chest_session",
      severity: "info",
      message: "Tidak ada latihan otot dada (Chest) minggu ini.",
      days: [],
    });
  }
  if (activeDays.length > 0 && !hasBack) {
    warnings.push({
      code: "no_back_session",
      severity: "info",
      message: "Tidak ada latihan otot punggung (Back) minggu ini.",
      days: [],
    });
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const cur = sorted[i];
    const nxt = sorted[i + 1];
    if (!cur.split_session_id || !nxt.split_session_id) continue;
    const s1 = sessionsMap.get(cur.split_session_id);
    const s2 = sessionsMap.get(nxt.split_session_id);
    if (!s1 || !s2) continue;
    const overlap = s1.muscle_groups.filter((m) =>
      s2.muscle_groups.includes(m)
    );
    if (overlap.length > 0) {
      warnings.push({
        code: "consecutive_muscle_overlap",
        severity: "warning",
        message: `Kelompok otot yang sama (${overlap.join(", ")}) dilatih berurutan pada hari ${DAY_NAMES[cur.day_of_week]} dan ${DAY_NAMES[nxt.day_of_week]}.`,
        days: [cur.day_of_week, nxt.day_of_week],
      });
      break;
    }
  }

  return { warnings, muscle_frequency: freq };
}

function formatFactForViewer(fact: Fact, viewer: DemoUserRecord | null): Fact {
  const votes = loadVotes();
  const userVote = viewer ? votes[`${fact.id}:${viewer.id}`] || null : null;
  const visibleCritiques = (fact.critiques || []).filter((c) => !c.is_hidden);
  const canInteract =
    Boolean(viewer) &&
    (viewer!.role === "client" || viewer!.role === "trainer") &&
    fact.status === "approved" &&
    fact.author_id !== viewer!.id;

  return {
    ...fact,
    user_vote: userVote,
    sources_count: fact.sources?.length ?? fact.sources_count ?? 0,
    critiques_count: visibleCritiques.length,
    critiques: visibleCritiques.map((c) => ({
      ...c,
      can_edit: Boolean(viewer && c.user_id === viewer.id && !c.is_hidden),
      can_delete: Boolean(
        viewer && (viewer.role === "admin" || c.user_id === viewer.id)
      ),
    })),
    permissions: {
      can_edit: Boolean(
        viewer &&
          (viewer.role === "admin" ||
            (fact.author_id === viewer.id && fact.status !== "archived"))
      ),
      can_delete: Boolean(
        viewer && (viewer.role === "admin" || fact.author_id === viewer.id)
      ),
      can_vote: canInteract,
      can_critique: canInteract,
    },
  };
}

export const demoApi = {
  async login(payload: { email: string; password: string }) {
    const db = loadDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === payload.email.trim().toLowerCase()
    );
    if (!user || user.password !== payload.password) {
      return {
        success: false,
        message: "Email atau kata sandi salah (Demo password: password123).",
      };
    }
    const token = `demo_token_${user.id}`;
    localStorage.setItem(TOKEN_KEY, token);
    return {
      success: true,
      message: `Login berhasil! Selamat datang kembali, ${user.name}.`,
      token,
      user: sanitizeUser(user, db),
    };
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    role?: "client" | "trainer";
    specialization?: string;
    phone?: string;
    trainer_id?: number | null;
  }) {
    const db = loadDb();
    if (
      db.users.some(
        (u) => u.email.toLowerCase() === payload.email.trim().toLowerCase()
      )
    ) {
      return {
        success: false,
        message: "Email ini sudah terdaftar di Mode Demo.",
      };
    }
    const role = payload.role || "client";
    const newUser: DemoUserRecord = {
      id: db.nextIds.user++,
      name: payload.name.trim(),
      email: payload.email.trim(),
      password: payload.password,
      role,
      phone: payload.phone || null,
      specialization:
        role === "trainer"
          ? payload.specialization || "General Fitness & Hypertrophy"
          : null,
      trainer_id: role === "client" ? payload.trainer_id || null : null,
      created_at: new Date().toISOString(),
    };
    db.users.push(newUser);
    saveDb(db);
    const token = `demo_token_${newUser.id}`;
    localStorage.setItem(TOKEN_KEY, token);
    return {
      success: true,
      message: "Registrasi Demo berhasil!",
      token,
      user: sanitizeUser(newUser, db),
    };
  },

  async getMe(): Promise<User | null> {
    const db = loadDb();
    const u = currentUser(db);
    return u ? sanitizeUser(u, db) : null;
  },

  async logout(): Promise<void> {
    if (typeof window !== "undefined") localStorage.removeItem(TOKEN_KEY);
  },

  async getProfile(): Promise<User | null> {
    return this.getMe();
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<{
    success: boolean;
    message: string;
    user?: User;
    errors?: Record<string, string[]>;
  }> {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return { success: false, message: "Belum login." };

    const duplicate = db.users.find(
      (x) =>
        x.id !== u.id &&
        x.email.toLowerCase() === payload.email.trim().toLowerCase()
    );
    if (duplicate) {
      return {
        success: false,
        message: "Email ini sudah digunakan oleh akun lain.",
        errors: { email: ["Email sudah digunakan."] },
      };
    }

    if (payload.new_password) {
      if (payload.current_password !== u.password) {
        return {
          success: false,
          message: "Kata sandi saat ini tidak sesuai.",
          errors: { current_password: ["Kata sandi saat ini tidak sesuai."] },
        };
      }
      u.password = payload.new_password;
    }

    u.name = payload.name.trim();
    u.email = payload.email.trim();
    u.phone = payload.phone ?? null;
    if (u.role === "trainer") {
      u.specialization = payload.specialization ?? null;
    }
    saveDb(db);
    return {
      success: true,
      message: "Profil berhasil diperbarui.",
      user: sanitizeUser(u, db),
    };
  },

  async deleteProfile(password: string) {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return { success: false, message: "Belum login." };
    if (u.role === "admin") {
      return {
        success: false,
        message: "Akun admin tidak dapat dihapus melalui halaman profil.",
      };
    }
    if (u.password !== password) {
      return {
        success: false,
        message: "Kata sandi salah. Akun tidak jadi dihapus.",
      };
    }
    db.users = db.users
      .filter((x) => x.id !== u.id)
      .map((x) => (x.trainer_id === u.id ? { ...x, trainer_id: null } : x));
    saveDb(db);
    localStorage.removeItem(TOKEN_KEY);
    return { success: true, message: "Akun berhasil dihapus." };
  },

  async getTrainers(): Promise<User[]> {
    const db = loadDb();
    return db.users
      .filter((u) => u.role === "trainer")
      .map((u) => sanitizeUser(u, db));
  },

  async selectPersonalTrainer(trainerId: number | null) {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return { success: false, message: "Belum login." };
    u.trainer_id = trainerId;
    saveDb(db);
    return {
      success: true,
      message: trainerId
        ? "Personal Trainer berhasil dipilih."
        : "Personal Trainer dilepas.",
      user: sanitizeUser(u, db),
    };
  },

  async getClientMyProgress() {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return null;
    const logs = db.workoutLogs
      .filter((l) => l.user_id === u.id)
      .map((l) => ({
        ...l,
        exercise: db.exercises.find((e) => e.id === l.exercise_id),
      }));
    const totalVolume = logs.reduce(
      (acc, l) => acc + Number(l.weight) * Number(l.reps),
      0
    );
    const rirs = logs.map((l) => l.rir).filter((r): r is number => r != null);
    const avgRir = rirs.length
      ? Number((rirs.reduce((a, b) => a + b, 0) / rirs.length).toFixed(1))
      : null;

    const trainer = u.trainer_id
      ? db.users.find((x) => x.id === u.trainer_id)
      : null;

    return {
      summary: {
        total_sets: logs.length,
        total_volume_kg: Math.round(totalVolume),
        average_rir: avgRir,
      },
      trainer: trainer ? stripPassword(trainer) : null,
      logs,
    };
  },

  async getTrainerClients(): Promise<User[]> {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return [];
    return db.users
      .filter((c) => c.trainer_id === u.id)
      .map((c) => sanitizeUser(c, db));
  },

  async addTrainerClient(email: string) {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return { success: false, message: "Belum login." };
    const client = db.users.find(
      (c) =>
        c.email.toLowerCase() === email.trim().toLowerCase() &&
        c.role === "client"
    );
    if (!client) {
      return {
        success: false,
        message: "Akun klien tidak tersedia atau tidak dapat ditambahkan.",
      };
    }
    if (client.trainer_id === u.id) {
      return {
        success: false,
        message: `${client.name} sudah menjadi klien Anda.`,
      };
    }
    if (client.trainer_id !== null) {
      return {
        success: false,
        message: "Klien ini sudah dibimbing oleh Personal Trainer lain.",
      };
    }
    client.trainer_id = u.id;
    saveDb(db);
    return {
      success: true,
      message: `${client.name} ditambahkan ke daftar klien Anda.`,
      data: sanitizeUser(client, db),
    };
  },

  async removeTrainerClient(clientId: number) {
    const db = loadDb();
    const c = db.users.find((x) => x.id === clientId);
    if (c) {
      c.trainer_id = null;
      saveDb(db);
    }
    return { success: true, message: "Klien dilepas dari bimbingan." };
  },

  async getClientProgress(
    clientId: number
  ): Promise<ClientProgressResponse | null> {
    const db = loadDb();
    const c = db.users.find((x) => x.id === clientId);
    if (!c) return null;
    const logs = db.workoutLogs
      .filter((l) => l.user_id === clientId)
      .map((l) => ({
        ...l,
        exercise: db.exercises.find((e) => e.id === l.exercise_id),
      }));
    const totalVolume = logs.reduce(
      (acc, l) => acc + Number(l.weight) * Number(l.reps),
      0
    );
    return {
      client: sanitizeUser(c, db),
      summary: {
        total_sets: logs.length,
        total_volume_kg: Math.round(totalVolume),
        average_rir: logs.length ? 1.5 : null,
      },
      data: logs,
    };
  },

  async getAdminStats() {
    const db = loadDb();
    const totalTonnage = db.workoutLogs.reduce(
      (acc, l) => acc + Number(l.weight) * Number(l.reps),
      0
    );
    return {
      total_users: db.users.length,
      total_trainers: db.users.filter((u) => u.role === "trainer").length,
      total_clients: db.users.filter((u) => u.role === "client").length,
      total_logs: db.workoutLogs.length,
      total_exercises: db.exercises.length,
      total_tonnage_kg: Math.round(totalTonnage),
    };
  },

  async getAdminUsers(role?: string): Promise<User[]> {
    const db = loadDb();
    return db.users
      .filter((u) => !role || u.role === role)
      .map((u) => sanitizeUser(u, db));
  },

  async updateAdminUser(id: number, payload: Partial<User>) {
    const db = loadDb();
    const u = db.users.find((x) => x.id === id);
    if (!u) return { success: false, message: "User tidak ditemukan." };
    Object.assign(u, payload);
    saveDb(db);
    return { success: true, message: `User ${u.name} diperbarui.` };
  },

  async deleteAdminUser(id: number) {
    const db = loadDb();
    db.users = db.users.filter((x) => x.id !== id);
    saveDb(db);
    return { success: true, message: "User berhasil dihapus." };
  },

  async getCategories(): Promise<Category[]> {
    const db = loadDb();
    return DEMO_CATEGORIES.map((cat) => ({
      ...cat,
      exercises: db.exercises.filter((e) => e.category_id === cat.id),
    }));
  },

  async getCategoryById(id: string | number): Promise<Category | null> {
    const cats = await this.getCategories();
    return cats.find((c) => c.id === Number(id)) || null;
  },

  async saveWorkoutLogs(
    logs: Omit<WorkoutLogEntry, "id" | "created_at">[],
    dailySessionId?: number | null
  ) {
    const db = loadDb();
    const u = currentUser(db);
    const now = new Date().toISOString();
    for (const item of logs) {
      db.workoutLogs.unshift({
        ...item,
        id: db.nextIds.log++,
        user_id: u?.id || 4,
        daily_session_id: dailySessionId ?? item.daily_session_id ?? null,
        created_at: now,
      });
    }
    if (dailySessionId) {
      const ds = db.dailySessions.find((s) => s.id === dailySessionId);
      if (ds) {
        ds.status = "done";
        ds.completed_at = now;
      }
    }
    saveDb(db);
    return {
      success: true,
      message: "Log latihan berhasil disimpan ke Mode Demo!",
    };
  },

  async createExercise(categoryId: number, name: string) {
    const db = loadDb();
    const ex: Exercise = {
      id: db.nextIds.exercise++,
      category_id: categoryId,
      name,
      slug: slugify(name),
      primary_muscle: "Chest",
      equipment: "Dumbbell",
      difficulty: "beginner",
      is_active: true,
      is_custom: false,
      approval_status: "approved",
    };
    db.exercises.push(ex);
    saveDb(db);
    return { success: true, data: ex };
  },

  async getWorkoutHistory(): Promise<WorkoutLogEntry[]> {
    const db = loadDb();
    const u = currentUser(db);
    return db.workoutLogs
      .filter((l) => !u || l.user_id === u.id)
      .map((l) => ({
        ...l,
        exercise: db.exercises.find((e) => e.id === l.exercise_id),
      }));
  },

  async getAllSplits(filters?: {
    days?: number;
    recommendation_level?: string;
  }): Promise<{ success: boolean; data: Split[]; message?: string }> {
    const db = loadDb();
    const data = db.splits.filter((s) => {
      if (filters?.days && s.days_per_week !== filters.days) return false;
      if (
        filters?.recommendation_level &&
        s.recommendation_level !== filters.recommendation_level
      )
        return false;
      return true;
    });
    return { success: true, data };
  },

  async getSplitRecommendations(days: number): Promise<{
    success: boolean;
    data: Split[];
    message?: string;
  }> {
    const db = loadDb();
    const matching = db.splits.filter(
      (s) =>
        s.days_per_week === days ||
        (days >= s.min_days && days <= s.max_days)
    );
    const order = { recommended: 0, alternative: 1, not_recommended: 2 };
    matching.sort(
      (a, b) =>
        (order[a.recommendation_level || "alternative"] ?? 1) -
        (order[b.recommendation_level || "alternative"] ?? 1)
    );
    return {
      success: true,
      data: matching,
    };
  },

  async getSplitById(id: number): Promise<Split | null> {
    const db = loadDb();
    return db.splits.find((s) => s.id === id) || null;
  },

  async getExercises(
    filters: ExerciseFilters = {}
  ): Promise<PaginatedExercisesResponse> {
    const db = loadDb();
    const u = currentUser(db);
    const filtered = db.exercises.filter((ex) => {
      if (ex.is_custom && ex.approval_status !== "approved") return false;
      if (
        filters.search &&
        !ex.name.toLowerCase().includes(filters.search.toLowerCase())
      )
        return false;
      if (filters.muscle && ex.primary_muscle !== filters.muscle) return false;
      if (filters.muscle_region && ex.muscle_region !== filters.muscle_region)
        return false;
      if (filters.equipment && ex.equipment !== filters.equipment) return false;
      if (filters.difficulty && ex.difficulty !== filters.difficulty)
        return false;
      if (filters.beginner_only && !ex.is_beginner_friendly) return false;
      if (filters.scope === "official" && ex.is_custom) return false;
      if (filters.scope === "custom" && !ex.is_custom) return false;
      return true;
    });
    const pendingCustom = u
      ? db.exercises.filter(
          (e) =>
            e.is_custom &&
            e.user_id === u.id &&
            e.approval_status === "pending"
        ).length
      : 0;
    return {
      status: "success",
      data: filtered,
      meta: {
        current_page: 1,
        last_page: 1,
        per_page: 50,
        total: filtered.length,
        pending_custom_count: pendingCustom,
      },
    };
  },

  async getExerciseDetail(idOrSlug: string | number): Promise<Exercise | null> {
    const db = loadDb();
    return (
      db.exercises.find(
        (e) => e.id === Number(idOrSlug) || e.slug === String(idOrSlug)
      ) || null
    );
  },

  async getUserPlan(): Promise<{
    success: boolean;
    data: UserPlan | null;
    warnings: ScheduleWarning[];
    muscle_frequency?: Record<string, number>;
    message?: string;
  }> {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return { success: true, data: null, warnings: [], muscle_frequency: {} };
    const plan = db.userPlans.find((p) => p.user_id === u.id && p.is_active);
    if (!plan) return { success: true, data: null, warnings: [], muscle_frequency: {} };
    const split = db.splits.find((s) => s.id === plan.split_id);
    const hydrated: UserPlan = { ...plan, split };
    const { warnings, muscle_frequency } = split
      ? computeScheduleWarningsAndFreq(
          split,
          (plan.schedules || []).map((s) => ({
            day_of_week: s.day_of_week,
            split_session_id: s.split_session_id,
          }))
        )
      : { warnings: [], muscle_frequency: {} };
    return { success: true, data: hydrated, warnings, muscle_frequency };
  },

  async saveUserPlan(payload: SaveUserPlanPayload): Promise<{
    success: boolean;
    message: string;
    data?: UserPlan;
    warnings: ScheduleWarning[];
    muscle_frequency?: Record<string, number>;
  }> {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return { success: false, message: "Belum login.", warnings: [] };
    const split = db.splits.find((s) => s.id === payload.split_id);
    if (!split) return { success: false, message: "Split tidak ditemukan.", warnings: [] };

    db.userPlans.forEach((p) => {
      if (p.user_id === u.id) p.is_active = false;
    });

    const newPlanId = db.nextIds.plan++;
    const schedules = payload.schedule.map((item, idx) => ({
      id: idx + 1,
      user_plan_id: newPlanId,
      day_of_week: item.day_of_week,
      split_session_id: item.split_session_id,
      split_session:
        (split.sessions || []).find((s) => s.id === item.split_session_id) ||
        null,
    }));

    const plan: UserPlan = {
      id: newPlanId,
      user_id: u.id,
      split_id: split.id,
      days_per_week: payload.days_per_week,
      is_active: true,
      onboarding_completed_at: new Date().toISOString(),
      split,
      schedules,
    };
    db.userPlans.push(plan);

    // Re-materialize this week's dailySessions for user
    db.dailySessions = db.dailySessions.filter((s) => s.user_id !== u.id);
    const todayDow = mondayDayOfWeek(isoDateOffset(0));
    for (let dow = 1; dow <= 7; dow++) {
      const dateStr = isoDateOffset(dow - todayDow);
      const sched = schedules.find((s) => s.day_of_week === dow);
      const sess = sched?.split_session || null;
      db.dailySessions.push({
        id: db.nextIds.session++,
        user_id: u.id,
        user_plan_id: plan.id,
        split_session_id: sched?.split_session_id || null,
        session_date: dateStr,
        status: sess ? "pending" : "rest",
        split_session: sess,
        user_plan: plan,
      });
    }

    saveDb(db);
    const { warnings, muscle_frequency } = computeScheduleWarningsAndFreq(
      split,
      payload.schedule
    );
    return {
      success: true,
      message: "Jadwal latihan berhasil disimpan!",
      data: plan,
      warnings,
      muscle_frequency,
    };
  },

  async validateUserSchedule(
    splitId: number,
    daysPerWeek: number,
    schedule: Array<{ day_of_week: number; split_session_id: number | null }>
  ) {
    void daysPerWeek;
    const db = loadDb();
    const split = db.splits.find((s) => s.id === splitId);
    if (!split) return { warnings: [], muscle_frequency: {} };
    return computeScheduleWarningsAndFreq(split, schedule);
  },

  async getTodaySession(): Promise<TodaySessionResponse | null> {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return null;
    const plan = db.userPlans.find((p) => p.user_id === u.id && p.is_active);
    if (!plan) {
      return {
        status: "success",
        has_plan: false,
        data: null,
        week_overview: [],
      };
    }

    const todayStr = isoDateOffset(0);
    const userSessions = db.dailySessions.filter((s) => s.user_id === u.id);
    const todaySession =
      userSessions.find((s) => s.session_date === todayStr) || null;

    const week_overview: WeekOverviewDay[] = userSessions
      .slice(0, 7)
      .sort((a, b) => a.session_date.localeCompare(b.session_date))
      .map((s) => {
        const dow = mondayDayOfWeek(s.session_date);
        return {
          day_of_week: dow,
          day_short: DAY_SHORTS[dow],
          date: s.session_date,
          is_today: s.session_date === todayStr,
          session_name: s.split_session?.name || "Rest",
          status: s.status,
          rescheduled_from_date: s.rescheduled_from_date,
          rescheduled_to_date: s.rescheduled_to_date,
          reschedule_reason: s.reschedule_reason,
        };
      });

    return {
      status: "success",
      has_plan: true,
      data: todaySession,
      week_overview,
    };
  },

  async getDailySessionById(id: number): Promise<DailySession | null> {
    const db = loadDb();
    return db.dailySessions.find((s) => s.id === id) || null;
  },

  async updateDailySessionStatus(id: number, status: DailySessionStatus) {
    const db = loadDb();
    const ds = db.dailySessions.find((s) => s.id === id);
    if (!ds) return { success: false, message: "Sesi tidak ditemukan." };
    ds.status = status;
    if (status === "done") ds.completed_at = new Date().toISOString();
    saveDb(db);
    return {
      success: true,
      message: "Status sesi diperbarui.",
      data: ds,
    };
  },

  async rescheduleDailySession(
    id: number,
    targetDate: string,
    reason?: string
  ) {
    const db = loadDb();
    const src = db.dailySessions.find((s) => s.id === id);
    const dst = db.dailySessions.find(
      (s) => s.user_id === src?.user_id && s.session_date === targetDate
    );
    if (!src || !dst) {
      return { success: false, message: "Tanggal tujuan tidak ditemukan." };
    }
    const tmpSess = dst.split_session;
    const tmpSessId = dst.split_session_id;
    dst.split_session = src.split_session;
    dst.split_session_id = src.split_session_id;
    dst.status = "pending";
    dst.rescheduled_from_date = src.session_date;
    dst.reschedule_reason = reason || null;

    src.split_session = tmpSess;
    src.split_session_id = tmpSessId;
    src.status = tmpSessId ? "pending" : "rest";
    src.rescheduled_to_date = targetDate;

    saveDb(db);
    return {
      success: true,
      message: `Sesi dipindahkan ke ${targetDate}.`,
    };
  },

  async getWeeklyEvaluation(
    period: "last_week" | "current_week"
  ): Promise<{ success: boolean; data?: WeeklyEvaluationResponse; message?: string }> {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return { success: false, message: "Belum login." };
    const plan = db.userPlans.find((p) => p.user_id === u.id && p.is_active);
    const userSessions = db.dailySessions.filter((s) => s.user_id === u.id);
    const scheduled = userSessions.filter((s) => s.status !== "rest");
    const done = scheduled.filter((s) => s.status === "done");
    const skipped = scheduled.filter((s) => s.status === "skipped");
    const logs = db.workoutLogs.filter((l) => l.user_id === u.id);
    const totalTonnage = logs.reduce(
      (acc, l) => acc + Number(l.weight) * Number(l.reps),
      0
    );

    return {
      success: true,
      data: {
        period,
        period_start: isoDateOffset(-6),
        period_end: isoDateOffset(0),
        has_plan: Boolean(plan),
        split_name: plan?.split?.name || null,
        scheduled_sessions: scheduled.length,
        completed_sessions: done.length,
        skipped_sessions: skipped.length,
        completion_percentage: scheduled.length
          ? Math.round((done.length / scheduled.length) * 100)
          : 0,
        total_sets: logs.length,
        total_tonnage_kg: Math.round(totalTonnage),
        previous_week_tonnage_kg: Math.round(totalTonnage * 0.9),
        tonnage_change_kg: Math.round(totalTonnage * 0.1),
        tonnage_change_percentage: 10,
        average_rir: logs.length ? 1.3 : null,
        daily_breakdown: userSessions.slice(0, 7).map((s) => {
          const dow = mondayDayOfWeek(s.session_date);
          return {
            day_of_week: dow,
            day_name: DAY_NAMES[dow],
            date: s.session_date,
            session_name: s.split_session?.name || "Rest",
            status: s.status,
            sets_logged: s.status === "done" ? 6 : 0,
            tonnage_kg: s.status === "done" ? 1250 : 0,
          };
        }),
        suggestions: [
          {
            type: "success",
            title: "Konsistensi Progresif",
            message:
              "Pertahankan target 1–2 RIR pada latihan utama dan naikkan beban 1–2,5 kg jika semua set terasa ringan.",
          },
        ],
      },
    };
  },

  async getClientCoachingRequests(): Promise<CoachingRequest[]> {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return [];
    return db.coachingRequests.filter((r) => r.client_id === u.id);
  },

  async createCoachingRequest(trainerId: number, message?: string) {
    const db = loadDb();
    const u = currentUser(db);
    const trainer = db.users.find((t) => t.id === trainerId);
    if (!u || !trainer) return { success: false, message: "Trainer tidak ditemukan." };
    const req: CoachingRequest = {
      id: db.nextIds.request++,
      client_id: u.id,
      trainer_id: trainer.id,
      status: "pending",
      message: message || null,
      created_at: new Date().toISOString(),
      trainer: {
        id: trainer.id,
        name: trainer.name,
        email: trainer.email,
        specialization: trainer.specialization,
      },
      client: { id: u.id, name: u.name, email: u.email, phone: u.phone },
    };
    db.coachingRequests.unshift(req);
    saveDb(db);
    return {
      success: true,
      message: "Permintaan bimbingan dikirim ke trainer.",
      data: req,
    };
  },

  async getTrainerCoachingRequests(): Promise<CoachingRequest[]> {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return [];
    return db.coachingRequests.filter((r) => r.trainer_id === u.id);
  },

  async respondCoachingRequest(id: number, status: "accepted" | "rejected") {
    const db = loadDb();
    const req = db.coachingRequests.find((r) => r.id === id);
    if (!req) return { success: false, message: "Permintaan tidak ditemukan." };
    req.status = status;
    req.responded_at = new Date().toISOString();
    if (status === "accepted") {
      const client = db.users.find((c) => c.id === req.client_id);
      if (client) client.trainer_id = req.trainer_id;
    }
    saveDb(db);
    return {
      success: true,
      message:
        status === "accepted" ? "Klien diterima!" : "Permintaan ditolak.",
      data: req,
    };
  },

  async getTrainerClientToday(
    clientId: number
  ): Promise<TrainerClientTodayResponse | null> {
    const db = loadDb();
    const c = db.users.find((x) => x.id === clientId);
    if (!c) return null;
    const plan = db.userPlans.find((p) => p.user_id === clientId && p.is_active);
    const today = db.dailySessions.find(
      (s) => s.user_id === clientId && s.session_date === isoDateOffset(0)
    );
    return {
      status: "success",
      has_plan: Boolean(plan),
      client: { id: c.id, name: c.name, email: c.email },
      split_name: plan?.split?.name || null,
      data: today || null,
    };
  },

  async overrideTrainerClientDailySession(
    clientId: number,
    date: string,
    status: DailySessionStatus,
    trainerNote: string
  ) {
    const db = loadDb();
    const u = currentUser(db);
    const ds = db.dailySessions.find(
      (s) => s.user_id === clientId && s.session_date === date
    );
    if (!ds) return { success: false, message: "Sesi harian tidak ditemukan." };
    ds.status = status;
    ds.trainer_note = trainerNote;
    ds.changed_by = u?.id || null;
    ds.changed_by_role = u?.role || "trainer";
    saveDb(db);
    return { success: true, message: "Jadwal klien berhasil disesuaikan." };
  },

  async getAdminExercises(params: {
    search?: string;
    muscle?: string;
    status?: string;
    approval_status?: string;
  }): Promise<PaginatedExercisesResponse> {
    const db = loadDb();
    const list = db.exercises.filter((e) => {
      if (
        params.search &&
        !e.name.toLowerCase().includes(params.search.toLowerCase())
      )
        return false;
      if (params.muscle && e.primary_muscle !== params.muscle) return false;
      if (
        params.approval_status &&
        params.approval_status !== "all" &&
        e.approval_status !== params.approval_status
      )
        return false;
      if (params.status === "pending_custom" && !(e.is_custom && e.approval_status === "pending"))
        return false;
      if (params.status === "rejected_custom" && !(e.is_custom && e.approval_status === "rejected"))
        return false;
      if (params.status === "custom" && !e.is_custom) return false;
      if (params.status === "official" && e.is_custom) return false;
      return true;
    });
    return {
      status: "success",
      data: list,
      meta: {
        current_page: 1,
        last_page: 1,
        per_page: 50,
        total: list.length,
      },
    };
  },

  async createAdminExercise(payload: AdminExercisePayload) {
    const db = loadDb();
    const ex: Exercise = {
      id: db.nextIds.exercise++,
      name: payload.name,
      slug: slugify(payload.name),
      primary_muscle: payload.primary_muscle || "Chest",
      muscle_region: payload.muscle_region || null,
      equipment: payload.equipment || "Dumbbell",
      movement_pattern: payload.movement_pattern || "push",
      difficulty: payload.difficulty || "beginner",
      is_beginner_friendly: payload.is_beginner_friendly ?? true,
      instructions: payload.instructions || [],
      common_mistakes: payload.common_mistakes || [],
      tips: payload.tips || [],
      is_active: payload.is_active ?? true,
      is_custom: false,
      approval_status: "approved",
      source: "curated",
    };
    db.exercises.unshift(ex);
    saveDb(db);
    return { success: true, message: "Gerakan dibuat.", data: ex };
  },

  async updateAdminExercise(id: number, payload: Partial<AdminExercisePayload>) {
    const db = loadDb();
    const ex = db.exercises.find((e) => e.id === id);
    if (!ex) return { success: false, message: "Gerakan tidak ditemukan." };
    Object.assign(ex, payload);
    saveDb(db);
    return { success: true, message: "Gerakan diperbarui.", data: ex };
  },

  async getAdminSplits(): Promise<Split[]> {
    return loadDb().splits;
  },

  async updateAdminSplit(id: number, payload: Partial<Split>) {
    const db = loadDb();
    const s = db.splits.find((x) => x.id === id);
    if (!s) return { success: false, message: "Split tidak ditemukan." };
    Object.assign(s, payload);
    saveDb(db);
    return { success: true, message: "Split diperbarui.", data: s };
  },

  async reviewAdminCustomExercise(
    id: number,
    action: "approve" | "reject",
    rejectionReason?: string
  ) {
    const db = loadDb();
    const ex = db.exercises.find((e) => e.id === id);
    if (!ex) return { success: false, message: "Gerakan tidak ditemukan." };
    ex.approval_status = action === "approve" ? "approved" : "rejected";
    ex.is_active = action === "approve";
    ex.rejection_reason = action === "reject" ? rejectionReason || null : null;
    saveDb(db);
    return { success: true, message: "Review gerakan selesai.", data: ex };
  },

  async promoteAdminCustomExercise(id: number) {
    const db = loadDb();
    const ex = db.exercises.find((e) => e.id === id);
    if (!ex) return { success: false, message: "Gerakan tidak ditemukan." };
    ex.is_custom = false;
    ex.approval_status = "approved";
    ex.is_active = true;
    saveDb(db);
    return { success: true, message: "Gerakan dipromosikan ke katalog resmi.", data: ex };
  },

  async getMyExercises(): Promise<MyExercisesResponse> {
    const db = loadDb();
    const u = currentUser(db);
    const mine = u
      ? db.exercises.filter((e) => e.is_custom && e.user_id === u.id)
      : [];
    return {
      status: "success",
      data: mine,
      meta: {
        total: mine.length,
        pending_count: mine.filter((e) => e.approval_status === "pending").length,
        max_pending: 5,
      },
    };
  },

  async createCustomExercise(payload: CustomExercisePayload) {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return { success: false, message: "Belum login." };
    const isAdmin = u.role === "admin";
    const ex: Exercise = {
      id: db.nextIds.exercise++,
      user_id: u.id,
      name: payload.name,
      slug: `custom-${u.id}-${slugify(payload.name)}`,
      primary_muscle: payload.primary_muscle,
      muscle_region: payload.muscle_region || null,
      equipment: payload.equipment,
      movement_pattern: payload.movement_pattern || "push",
      difficulty: payload.difficulty || "beginner",
      instructions: payload.instructions || [],
      common_mistakes: payload.common_mistakes || [],
      tips: payload.notes ? [payload.notes] : [],
      is_active: isAdmin,
      is_custom: true,
      approval_status: isAdmin ? "approved" : "pending",
      source: "user_custom",
    };
    db.exercises.unshift(ex);
    saveDb(db);
    return {
      success: true,
      message: isAdmin
        ? "Gerakan custom dibuat dan langsung aktif."
        : "Gerakan custom dikirim dan menunggu ACC Admin.",
      data: ex,
    };
  },

  async updateCustomExercise(id: number, payload: Partial<CustomExercisePayload>) {
    const db = loadDb();
    const ex = db.exercises.find((e) => e.id === id);
    if (!ex) return { success: false, message: "Gerakan tidak ditemukan." };
    Object.assign(ex, payload);
    saveDb(db);
    return { success: true, message: "Gerakan diperbarui.", data: ex };
  },

  async deleteCustomExercise(id: number) {
    const db = loadDb();
    db.exercises = db.exercises.filter((e) => e.id !== id);
    saveDb(db);
    return { success: true, message: "Gerakan custom dihapus." };
  },

  /* ========================================================================= */
  /* FACTS & MODERATION (DEMO MODE)                                            */
  /* ========================================================================= */

  async getFacts(params?: {
    category?: string;
    evidence_level?: string;
    search?: string;
    sort?: "latest" | "most_helpful";
    page?: number;
    per_page?: number;
  }): Promise<PaginatedFactsResponse> {
    const db = loadDb();
    const viewer = currentUser(db);
    let items = db.facts
      .filter((f) => f.status === "approved")
      .map((f) => formatFactForViewer(f, viewer));

    if (params?.category && params.category !== "all") {
      items = items.filter((f) => f.category === params.category);
    }
    if (params?.evidence_level && params.evidence_level !== "all") {
      items = items.filter((f) => f.evidence_level === params.evidence_level);
    }
    if (params?.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      items = items.filter(
        (f) =>
          f.title.toLowerCase().includes(q) ||
          f.summary.toLowerCase().includes(q) ||
          f.practical_takeaway.toLowerCase().includes(q)
      );
    }

    if (params?.sort === "most_helpful") {
      items.sort((a, b) => {
        const aQual = a.total_votes_count >= 5 ? 1 : 0;
        const bQual = b.total_votes_count >= 5 ? 1 : 0;
        if (aQual !== bQual) return bQual - aQual;
        return (b.helpful_ratio ?? 0) - (a.helpful_ratio ?? 0);
      });
    } else {
      items.sort((a, b) => b.id - a.id);
    }

    return {
      status: "success",
      data: items,
      meta: {
        current_page: 1,
        last_page: 1,
        per_page: 12,
        total: items.length,
        most_helpful_min_votes: 5,
      },
    };
  },

  async getFactDetail(idOrSlug: string | number) {
    const db = loadDb();
    const viewer = currentUser(db);
    const fact = db.facts.find(
      (f) => f.id === Number(idOrSlug) || f.slug === String(idOrSlug)
    );
    if (!fact) {
      return { success: false, message: "Fakta tidak ditemukan." };
    }
    if (
      fact.status !== "approved" &&
      (!viewer || (viewer.role !== "admin" && fact.author_id !== viewer.id))
    ) {
      return {
        success: false,
        message: "Anda tidak memiliki izin melihat fakta ini.",
      };
    }
    return { success: true, data: formatFactForViewer(fact, viewer) };
  },

  async getMyFacts(): Promise<MyFactsResponse> {
    const db = loadDb();
    const u = currentUser(db);
    const mine = u
      ? db.facts
          .filter((f) => f.author_id === u.id)
          .map((f) => formatFactForViewer(f, u))
      : [];
    return {
      status: "success",
      data: mine,
      meta: {
        total: mine.length,
        pending_count: mine.filter((f) => f.status === "pending").length,
        approved_count: mine.filter((f) => f.status === "approved").length,
        rejected_count: mine.filter((f) => f.status === "rejected").length,
        daily_submissions_used: mine.length,
        daily_submissions_limit: u?.role === "admin" ? null : 3,
      },
    };
  },

  async createFact(payload: FactPayload) {
    const db = loadDb();
    const u = currentUser(db);
    if (!u) return { success: false, message: "Belum login." };
    const isAdmin = u.role === "admin";
    const now = new Date().toISOString();
    const factId = db.nextIds.fact++;
    const newFact: Fact = {
      id: factId,
      author_id: u.id,
      title: payload.title,
      slug: `${slugify(payload.title)}-${factId}`,
      summary: payload.summary,
      body: payload.body,
      category: payload.category,
      practical_takeaway: payload.practical_takeaway,
      evidence_level: payload.evidence_level,
      status: isAdmin ? "approved" : "pending",
      reviewed_by: isAdmin ? u.id : null,
      reviewed_at: isAdmin ? now : null,
      published_at: isAdmin ? now : null,
      is_flagged: false,
      created_at: now,
      updated_at: now,
      helpful_votes_count: 0,
      not_helpful_votes_count: 0,
      total_votes_count: 0,
      helpful_ratio: null,
      sources_count: payload.sources.length,
      critiques_count: 0,
      author: { id: u.id, name: u.name, role: u.role },
      reviewer: isAdmin ? { id: u.id, name: u.name } : null,
      sources: payload.sources.map((s, idx) => ({
        ...s,
        id: factId * 100 + idx,
        fact_id: factId,
      })),
      critiques: [],
      reports: [],
    };
    db.facts.unshift(newFact);
    saveDb(db);
    return {
      success: true,
      message: isAdmin
        ? "Fakta berhasil dibuat dan langsung dipublikasikan."
        : "Fakta berhasil diajukan dan menunggu tinjauan Admin.",
      data: formatFactForViewer(newFact, u),
    };
  },

  async updateFact(id: number, payload: FactPayload) {
    const db = loadDb();
    const u = currentUser(db);
    const fact = db.facts.find((f) => f.id === id);
    if (!u || !fact) return { success: false, message: "Fakta tidak ditemukan." };

    fact.title = payload.title;
    fact.summary = payload.summary;
    fact.body = payload.body;
    fact.category = payload.category;
    fact.practical_takeaway = payload.practical_takeaway;
    fact.evidence_level = payload.evidence_level;
    fact.sources = payload.sources.map((s, idx) => ({
      ...s,
      id: fact.id * 100 + idx,
      fact_id: fact.id,
    }));
    fact.sources_count = payload.sources.length;
    fact.updated_at = new Date().toISOString();

    if (u.role !== "admin") {
      fact.status = "pending";
      fact.rejection_reason = null;
      fact.published_at = null;
    }
    saveDb(db);
    return {
      success: true,
      message:
        u.role === "admin"
          ? "Fakta diperbarui."
          : "Perubahan dikirim ulang ke antrean Admin.",
      data: formatFactForViewer(fact, u),
    };
  },

  async deleteFact(id: number) {
    const db = loadDb();
    db.facts = db.facts.filter((f) => f.id !== id);
    saveDb(db);
    return { success: true, message: "Fakta berhasil dihapus." };
  },

  async voteFact(factId: number, value: FactVoteValue) {
    const db = loadDb();
    const u = currentUser(db);
    const fact = db.facts.find((f) => f.id === factId);
    if (!u || !fact) return { success: false, message: "Gagal memberi vote." };

    const votes = loadVotes();
    const key = `${factId}:${u.id}`;
    const prev = votes[key];
    if (prev === "helpful") fact.helpful_votes_count = Math.max(0, fact.helpful_votes_count - 1);
    if (prev === "not_helpful") fact.not_helpful_votes_count = Math.max(0, fact.not_helpful_votes_count - 1);

    votes[key] = value;
    if (value === "helpful") fact.helpful_votes_count++;
    if (value === "not_helpful") fact.not_helpful_votes_count++;
    fact.total_votes_count = fact.helpful_votes_count + fact.not_helpful_votes_count;
    fact.helpful_ratio =
      fact.total_votes_count > 0
        ? Math.round((fact.helpful_votes_count / fact.total_votes_count) * 100)
        : null;

    if (
      fact.total_votes_count >= 5 &&
      fact.not_helpful_votes_count / fact.total_votes_count >= 0.4
    ) {
      fact.is_flagged = true;
      fact.flagged_reason = "Vote 'Tidak Membantu' melewati ambang 40%.";
    }

    saveVotes(votes);
    saveDb(db);
    return {
      success: true,
      message: "Suara Anda berhasil disimpan.",
      data: {
        helpful_votes_count: fact.helpful_votes_count,
        not_helpful_votes_count: fact.not_helpful_votes_count,
        total_votes_count: fact.total_votes_count,
        helpful_ratio: fact.helpful_ratio,
        user_vote: value,
      },
    };
  },

  async removeFactVote(factId: number) {
    const db = loadDb();
    const u = currentUser(db);
    const fact = db.facts.find((f) => f.id === factId);
    if (!u || !fact) return { success: false, message: "Gagal membatalkan vote." };

    const votes = loadVotes();
    const key = `${factId}:${u.id}`;
    const prev = votes[key];
    if (prev === "helpful") fact.helpful_votes_count = Math.max(0, fact.helpful_votes_count - 1);
    if (prev === "not_helpful") fact.not_helpful_votes_count = Math.max(0, fact.not_helpful_votes_count - 1);
    delete votes[key];

    fact.total_votes_count = fact.helpful_votes_count + fact.not_helpful_votes_count;
    fact.helpful_ratio =
      fact.total_votes_count > 0
        ? Math.round((fact.helpful_votes_count / fact.total_votes_count) * 100)
        : null;

    saveVotes(votes);
    saveDb(db);
    return {
      success: true,
      message: "Suara Anda berhasil dibatalkan.",
      data: {
        helpful_votes_count: fact.helpful_votes_count,
        not_helpful_votes_count: fact.not_helpful_votes_count,
        total_votes_count: fact.total_votes_count,
        helpful_ratio: fact.helpful_ratio,
        user_vote: null,
      },
    };
  },

  async createFactCritique(factId: number, body: string) {
    const db = loadDb();
    const u = currentUser(db);
    const fact = db.facts.find((f) => f.id === factId);
    if (!u || !fact) return { success: false, message: "Fakta tidak ditemukan." };
    fact.critiques = fact.critiques || [];
    if (fact.critiques.some((c) => c.user_id === u.id)) {
      return {
        success: false,
        message: "Anda sudah memberikan kritik pada fakta ini.",
      };
    }
    const critique = {
      id: db.nextIds.critique++,
      fact_id: factId,
      user_id: u.id,
      body,
      is_hidden: false,
      created_at: new Date().toISOString(),
      user: { id: u.id, name: u.name, role: u.role },
    };
    fact.critiques.unshift(critique);
    fact.critiques_count = fact.critiques.filter((c) => !c.is_hidden).length;
    if (fact.critiques_count >= 3) {
      fact.is_flagged = true;
      fact.flagged_reason = `Memiliki ${fact.critiques_count} kritik aktif untuk ditinjau ulang.`;
    }
    saveDb(db);
    return {
      success: true,
      message: "Kritik berhasil ditambahkan.",
      data: { ...critique, can_edit: true, can_delete: true },
    };
  },

  async updateFactCritique(critiqueId: number, body: string) {
    const db = loadDb();
    for (const f of db.facts) {
      const c = (f.critiques || []).find((x) => x.id === critiqueId);
      if (c) {
        c.body = body;
        c.updated_at = new Date().toISOString();
        saveDb(db);
        return { success: true, message: "Kritik diperbarui." };
      }
    }
    return { success: false, message: "Kritik tidak ditemukan." };
  },

  async deleteFactCritique(critiqueId: number) {
    const db = loadDb();
    for (const f of db.facts) {
      if (f.critiques?.some((x) => x.id === critiqueId)) {
        f.critiques = f.critiques.filter((x) => x.id !== critiqueId);
        f.critiques_count = f.critiques.filter((c) => !c.is_hidden).length;
        saveDb(db);
        return { success: true, message: "Kritik dihapus." };
      }
    }
    return { success: false, message: "Kritik tidak ditemukan." };
  },

  async reportFact(
    factId: number,
    payload: { fact_critique_id?: number | null; reason: FactReportReason; details?: string }
  ) {
    const db = loadDb();
    const u = currentUser(db);
    const fact = db.facts.find((f) => f.id === factId);
    if (!u || !fact) return { success: false, message: "Gagal mengirim laporan." };
    fact.reports = fact.reports || [];
    fact.reports.unshift({
      id: db.nextIds.report++,
      reporter_id: u.id,
      fact_id: factId,
      fact_critique_id: payload.fact_critique_id ?? null,
      reason: payload.reason,
      details: payload.details || null,
      status: "pending",
      created_at: new Date().toISOString(),
      reporter: { id: u.id, name: u.name, role: u.role },
    });
    saveDb(db);
    return { success: true, message: "Laporan dikirim ke tim moderasi Admin." };
  },

  async getAdminFactsQueue(
    tab: "pending" | "flagged" | "reported" | "all"
  ): Promise<AdminFactsQueueResponse> {
    const db = loadDb();
    const admin = currentUser(db);
    let list = db.facts;
    if (tab === "pending") list = list.filter((f) => f.status === "pending");
    else if (tab === "flagged") list = list.filter((f) => f.is_flagged);
    else if (tab === "reported")
      list = list.filter((f) =>
        (f.reports || []).some((r) => r.status === "pending")
      );

    return {
      status: "success",
      data: list.map((f) => ({
        ...formatFactForViewer(f, admin),
        critiques: f.critiques || [],
        reports: f.reports || [],
      })),
      meta: {
        pending_count: db.facts.filter((f) => f.status === "pending").length,
        flagged_count: db.facts.filter((f) => f.is_flagged).length,
        reported_count: db.facts.filter((f) =>
          (f.reports || []).some((r) => r.status === "pending")
        ).length,
      },
    };
  },

  async reviewAdminFact(
    factId: number,
    payload: {
      action: "approve" | "reject" | "archive" | "dismiss_flag";
      evidence_level?: FactEvidenceLevel;
      rejection_reason?: string;
    }
  ) {
    const db = loadDb();
    const admin = currentUser(db);
    const fact = db.facts.find((f) => f.id === factId);
    if (!fact) return { success: false, message: "Fakta tidak ditemukan." };
    const now = new Date().toISOString();

    if (payload.action === "approve") {
      fact.status = "approved";
      if (payload.evidence_level) fact.evidence_level = payload.evidence_level;
      fact.rejection_reason = null;
      fact.reviewed_by = admin?.id || 1;
      fact.reviewed_at = now;
      fact.published_at = fact.published_at || now;
      fact.is_flagged = false;
      fact.flagged_reason = null;
    } else if (payload.action === "reject") {
      fact.status = "rejected";
      fact.rejection_reason = payload.rejection_reason || null;
      fact.published_at = null;
      fact.is_flagged = false;
    } else if (payload.action === "archive") {
      fact.status = "archived";
      fact.is_flagged = false;
    } else {
      fact.is_flagged = false;
      fact.flagged_reason = null;
    }
    saveDb(db);
    return {
      success: true,
      message: "Moderasi fakta berhasil diproses.",
      data: formatFactForViewer(fact, admin),
    };
  },

  async toggleHideFactCritique(critiqueId: number) {
    const db = loadDb();
    for (const f of db.facts) {
      const c = (f.critiques || []).find((x) => x.id === critiqueId);
      if (c) {
        c.is_hidden = !c.is_hidden;
        saveDb(db);
        return {
          success: true,
          message: c.is_hidden ? "Kritik disembunyikan." : "Kritik ditampilkan.",
          is_hidden: c.is_hidden,
        };
      }
    }
    return { success: false, message: "Kritik tidak ditemukan." };
  },

  async resolveAdminFactReport(reportId: number, status: "reviewed" | "dismissed") {
    const db = loadDb();
    for (const f of db.facts) {
      const r = (f.reports || []).find((x) => x.id === reportId);
      if (r) {
        r.status = status;
        saveDb(db);
        return { success: true, message: "Status laporan diperbarui." };
      }
    }
    return { success: false, message: "Laporan tidak ditemukan." };
  },
};
