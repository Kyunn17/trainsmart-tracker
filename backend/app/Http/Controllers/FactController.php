<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreFactRequest;
use App\Http\Requests\UpdateFactRequest;
use App\Models\Fact;
use App\Services\FactModerationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class FactController extends Controller
{
    public function __construct(
        private readonly FactModerationService $moderation
    ) {}

    /**
     * Publicly readable feed of approved facts (guests & authenticated users).
     */
    public function index(Request $request): JsonResponse
    {
        $viewer = $request->user('sanctum');
        $category = $request->query('category');
        $evidenceLevel = $request->query('evidence_level');
        $search = trim((string) $request->query('search', ''));
        $sort = $request->query('sort', 'latest');
        $perPage = min(max((int) $request->query('per_page', 12), 1), 30);

        $query = Fact::query()
            ->approved()
            ->with(['author:id,name,role', 'reviewer:id,name'])
            ->withCount([
                'sources',
                'visibleCritiques as visible_critiques_count',
                'votes as helpful_votes_count' => fn ($q) => $q->where('value', 'helpful'),
                'votes as not_helpful_votes_count' => fn ($q) => $q->where('value', 'not_helpful'),
            ]);

        if ($viewer) {
            $query->with(['votes' => fn ($q) => $q->where('user_id', $viewer->id)]);
        }

        if ($category && in_array($category, ['training', 'nutrition', 'recovery', 'myth'], true)) {
            $query->where('category', $category);
        }

        if ($evidenceLevel && in_array($evidenceLevel, ['strong', 'moderate', 'limited'], true)) {
            $query->where('evidence_level', $evidenceLevel);
        }

        if ($search !== '') {
            $like = '%' . $search . '%';
            $query->where(function ($q) use ($like): void {
                $q->where('title', 'like', $like)
                    ->orWhere('summary', 'like', $like)
                    ->orWhere('practical_takeaway', 'like', $like);
            });
        }

        if ($sort === 'most_helpful') {
            $minVotes = FactModerationService::MOST_HELPFUL_MIN_VOTES;
            $query->orderByRaw(
                "CASE WHEN (helpful_votes_count + not_helpful_votes_count) >= ? THEN 1 ELSE 0 END DESC",
                [$minVotes]
            )
                ->orderByRaw(
                    "CASE WHEN (helpful_votes_count + not_helpful_votes_count) > 0 THEN (helpful_votes_count * 1.0) / (helpful_votes_count + not_helpful_votes_count) ELSE 0 END DESC"
                )
                ->orderByDesc('helpful_votes_count')
                ->orderByDesc('published_at');
        } else {
            $query->orderByDesc('published_at')->orderByDesc('id');
        }

        $paginator = $query->paginate($perPage);

        $items = collect($paginator->items())
            ->map(fn (Fact $fact) => $this->moderation->formatFact($fact, $viewer))
            ->values();

        return response()->json([
            'status' => 'success',
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'most_helpful_min_votes' => FactModerationService::MOST_HELPFUL_MIN_VOTES,
            ],
        ]);
    }

    /**
     * List all facts submitted by the authenticated user (all statuses).
     */
    public function mine(Request $request): JsonResponse
    {
        $user = $request->user();

        $facts = Fact::query()
            ->where('author_id', $user->id)
            ->with(['author:id,name,role', 'reviewer:id,name', 'sources'])
            ->withCount([
                'sources',
                'visibleCritiques as visible_critiques_count',
                'votes as helpful_votes_count' => fn ($q) => $q->where('value', 'helpful'),
                'votes as not_helpful_votes_count' => fn ($q) => $q->where('value', 'not_helpful'),
            ])
            ->latest('id')
            ->get();

        $dailyUsed = Fact::withTrashed()
            ->where('author_id', $user->id)
            ->where('created_at', '>=', now()->subDay())
            ->count();

        return response()->json([
            'status' => 'success',
            'data' => $facts->map(fn (Fact $fact) => $this->moderation->formatFact($fact, $user))->values(),
            'meta' => [
                'total' => $facts->count(),
                'pending_count' => $facts->where('status', 'pending')->count(),
                'approved_count' => $facts->where('status', 'approved')->count(),
                'rejected_count' => $facts->where('status', 'rejected')->count(),
                'daily_submissions_used' => $dailyUsed,
                'daily_submissions_limit' => $user->role === 'admin' ? null : StoreFactRequest::MAX_SUBMISSIONS_PER_DAY,
            ],
        ]);
    }

    /**
     * View a single fact by ID or slug.
     * Approved facts are public; non-approved facts require author or admin authorization.
     */
    public function show(Request $request, string $idOrSlug): JsonResponse
    {
        $viewer = $request->user('sanctum');

        $query = Fact::query()
            ->with([
                'author:id,name,role',
                'reviewer:id,name',
                'sources',
                'critiques' => fn ($q) => $q->where('is_hidden', false)->with('user:id,name,role')->latest('id'),
            ])
            ->withCount([
                'sources',
                'visibleCritiques as visible_critiques_count',
                'votes as helpful_votes_count' => fn ($q) => $q->where('value', 'helpful'),
                'votes as not_helpful_votes_count' => fn ($q) => $q->where('value', 'not_helpful'),
            ]);

        $fact = ctype_digit($idOrSlug)
            ? $query->findOrFail((int) $idOrSlug)
            : $query->where('slug', $idOrSlug)->firstOrFail();

        Gate::forUser($viewer)->authorize('view', $fact);

        return response()->json([
            'status' => 'success',
            'data' => $this->moderation->formatFact($fact, $viewer),
        ]);
    }

    /**
     * Submit a new fact (pending for client/trainer, auto-approved for admin).
     */
    public function store(StoreFactRequest $request): JsonResponse
    {
        $user = $request->user();
        Gate::forUser($user)->authorize('create', Fact::class);

        $validated = $request->validated();
        $title = $this->moderation->sanitizeText($validated['title']);

        $baseSlug = Str::slug($title) ?: 'fakta';
        $slug = $baseSlug;
        $suffix = 1;
        while (Fact::withTrashed()->where('slug', $slug)->exists()) {
            $slug = "{$baseSlug}-{$suffix}";
            $suffix++;
        }

        $isAdmin = $user->role === 'admin';
        $now = now();

        $fact = DB::transaction(function () use ($validated, $user, $title, $slug, $isAdmin, $now) {
            $fact = Fact::create([
                'author_id' => $user->id,
                'title' => $title,
                'slug' => $slug,
                'summary' => $this->moderation->sanitizeText($validated['summary']),
                'body' => $this->moderation->sanitizeText($validated['body']),
                'category' => $validated['category'],
                'practical_takeaway' => $this->moderation->sanitizeText($validated['practical_takeaway']),
                'evidence_level' => $validated['evidence_level'],
                'status' => $isAdmin ? 'approved' : 'pending',
                'reviewed_by' => $isAdmin ? $user->id : null,
                'reviewed_at' => $isAdmin ? $now : null,
                'published_at' => $isAdmin ? $now : null,
            ]);

            foreach ($validated['sources'] as $src) {
                $fact->sources()->create([
                    'title' => $this->moderation->sanitizeText($src['title']),
                    'authors' => $this->moderation->sanitizeText($src['authors'] ?? null),
                    'year' => $src['year'] ?? null,
                    'journal' => $this->moderation->sanitizeText($src['journal'] ?? null),
                    'doi_or_url' => $this->moderation->sanitizeText($src['doi_or_url']),
                ]);
            }

            return $fact;
        });

        $fact->load(['author:id,name,role', 'reviewer:id,name', 'sources'])
            ->loadCount([
                'sources',
                'visibleCritiques as visible_critiques_count',
                'votes as helpful_votes_count' => fn ($q) => $q->where('value', 'helpful'),
                'votes as not_helpful_votes_count' => fn ($q) => $q->where('value', 'not_helpful'),
            ]);

        return response()->json([
            'status' => 'success',
            'message' => $isAdmin
                ? 'Fakta berhasil dibuat dan langsung dipublikasikan.'
                : 'Fakta berhasil diajukan dan menunggu tinjauan Admin.',
            'data' => $this->moderation->formatFact($fact, $user),
        ], 201);
    }

    /**
     * Update an existing fact.
     * Non-admin edits (including on approved or rejected facts) move the fact back to pending review.
     */
    public function update(UpdateFactRequest $request, int $id): JsonResponse
    {
        $user = $request->user();
        $fact = Fact::findOrFail($id);

        Gate::forUser($user)->authorize('update', $fact);

        $validated = $request->validated();
        $isAdmin = $user->role === 'admin';

        DB::transaction(function () use ($fact, $validated, $isAdmin): void {
            $updates = [
                'title' => $this->moderation->sanitizeText($validated['title']),
                'summary' => $this->moderation->sanitizeText($validated['summary']),
                'body' => $this->moderation->sanitizeText($validated['body']),
                'category' => $validated['category'],
                'practical_takeaway' => $this->moderation->sanitizeText($validated['practical_takeaway']),
                'evidence_level' => $validated['evidence_level'],
            ];

            if (!$isAdmin) {
                $updates['status'] = 'pending';
                $updates['rejection_reason'] = null;
                $updates['reviewed_by'] = null;
                $updates['reviewed_at'] = null;
                $updates['published_at'] = null;
                $updates['is_flagged'] = false;
                $updates['flagged_reason'] = null;
                $updates['flagged_at'] = null;
            }

            $fact->update($updates);
            $fact->sources()->delete();

            foreach ($validated['sources'] as $src) {
                $fact->sources()->create([
                    'title' => $this->moderation->sanitizeText($src['title']),
                    'authors' => $this->moderation->sanitizeText($src['authors'] ?? null),
                    'year' => $src['year'] ?? null,
                    'journal' => $this->moderation->sanitizeText($src['journal'] ?? null),
                    'doi_or_url' => $this->moderation->sanitizeText($src['doi_or_url']),
                ]);
            }
        });

        $fact->refresh()->load(['author:id,name,role', 'reviewer:id,name', 'sources'])
            ->loadCount([
                'sources',
                'visibleCritiques as visible_critiques_count',
                'votes as helpful_votes_count' => fn ($q) => $q->where('value', 'helpful'),
                'votes as not_helpful_votes_count' => fn ($q) => $q->where('value', 'not_helpful'),
            ]);

        return response()->json([
            'status' => 'success',
            'message' => $isAdmin
                ? 'Fakta berhasil diperbarui.'
                : 'Perubahan fakta disimpan dan dikirim ulang ke antrean tinjauan Admin.',
            'data' => $this->moderation->formatFact($fact, $user),
        ]);
    }

    /**
     * Soft-delete a fact.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $fact = Fact::findOrFail($id);

        Gate::forUser($user)->authorize('delete', $fact);

        $fact->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Fakta berhasil dihapus.',
        ]);
    }
}
