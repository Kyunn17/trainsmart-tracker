<?php

namespace App\Http\Controllers;

use App\Http\Requests\ResolveFactReportRequest;
use App\Http\Requests\ReviewFactRequest;
use App\Models\Fact;
use App\Models\FactCritique;
use App\Models\FactReport;
use App\Services\FactModerationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class AdminFactController extends Controller
{
    public function __construct(
        private readonly FactModerationService $moderation
    ) {}

    /**
     * Moderation queue: pending, auto-flagged, reported, or all.
     */
    public function queue(Request $request): JsonResponse
    {
        $admin = $request->user();
        $tab = $request->query('tab', 'pending');

        $query = Fact::query()
            ->with([
                'author:id,name,role',
                'reviewer:id,name',
                'sources',
                'critiques' => fn ($q) => $q->with('user:id,name,role')->latest('id'),
                'reports' => fn ($q) => $q->with(['reporter:id,name,role', 'critique:id,body'])->latest('id'),
            ])
            ->withCount([
                'sources',
                'visibleCritiques as visible_critiques_count',
                'votes as helpful_votes_count' => fn ($q) => $q->where('value', 'helpful'),
                'votes as not_helpful_votes_count' => fn ($q) => $q->where('value', 'not_helpful'),
            ]);

        if ($tab === 'pending') {
            $query->where('status', 'pending');
        } elseif ($tab === 'flagged') {
            $query->where('is_flagged', true);
        } elseif ($tab === 'reported') {
            $query->whereHas('reports', fn ($q) => $q->where('status', 'pending'));
        }

        $facts = $query->latest('updated_at')->get();

        $counts = [
            'pending_count' => Fact::where('status', 'pending')->count(),
            'flagged_count' => Fact::where('is_flagged', true)->count(),
            'reported_count' => Fact::whereHas('reports', fn ($q) => $q->where('status', 'pending'))->count(),
        ];

        return response()->json([
            'status' => 'success',
            'data' => $facts->map(fn (Fact $fact) => $this->moderation->formatFact($fact, $admin, true))->values(),
            'meta' => $counts,
        ]);
    }

    /**
     * Admin moderation action: approve, reject, archive, or dismiss_flag.
     */
    public function review(ReviewFactRequest $request, int $id): JsonResponse
    {
        $admin = $request->user();
        $fact = Fact::findOrFail($id);

        Gate::forUser($admin)->authorize('review', $fact);

        $validated = $request->validated();
        $action = $validated['action'];
        $now = now();

        if ($action === 'approve') {
            $fact->update([
                'status' => 'approved',
                'evidence_level' => $validated['evidence_level'] ?? $fact->evidence_level,
                'rejection_reason' => null,
                'reviewed_by' => $admin->id,
                'reviewed_at' => $now,
                'published_at' => $fact->published_at ?? $now,
                'is_flagged' => false,
                'flagged_reason' => null,
                'flagged_at' => null,
            ]);

            FactReport::where('fact_id', $fact->id)
                ->where('status', 'pending')
                ->update([
                    'status' => 'reviewed',
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => $now,
                ]);

            $message = 'Fakta disetujui dan dipublikasikan.';
        } elseif ($action === 'reject') {
            $fact->update([
                'status' => 'rejected',
                'rejection_reason' => $this->moderation->sanitizeText($validated['rejection_reason']),
                'reviewed_by' => $admin->id,
                'reviewed_at' => $now,
                'published_at' => null,
                'is_flagged' => false,
                'flagged_reason' => null,
                'flagged_at' => null,
            ]);
            $message = 'Fakta ditolak beserta alasan perbaikan.';
        } elseif ($action === 'archive') {
            $fact->update([
                'status' => 'archived',
                'reviewed_by' => $admin->id,
                'reviewed_at' => $now,
                'is_flagged' => false,
                'flagged_reason' => null,
                'flagged_at' => null,
            ]);
            $message = 'Fakta diarsipkan dari feed publik.';
        } else {
            // dismiss_flag
            $fact->update([
                'is_flagged' => false,
                'flagged_reason' => null,
                'flagged_at' => null,
            ]);

            FactReport::where('fact_id', $fact->id)
                ->where('status', 'pending')
                ->update([
                    'status' => 'dismissed',
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => $now,
                ]);

            $message = 'Flag dan laporan tertunda pada fakta ini berhasil dibersihkan.';
        }

        $fact->refresh()->load(['author:id,name,role', 'reviewer:id,name', 'sources'])
            ->loadCount([
                'sources',
                'visibleCritiques as visible_critiques_count',
                'votes as helpful_votes_count' => fn ($q) => $q->where('value', 'helpful'),
                'votes as not_helpful_votes_count' => fn ($q) => $q->where('value', 'not_helpful'),
            ]);

        return response()->json([
            'status' => 'success',
            'message' => $message,
            'data' => $this->moderation->formatFact($fact, $admin, true),
        ]);
    }

    /**
     * Hide or unhide a critique.
     */
    public function toggleHideCritique(Request $request, int $id): JsonResponse
    {
        $admin = $request->user();
        $critique = FactCritique::findOrFail($id);

        Gate::forUser($admin)->authorize('hide', $critique);

        $willHide = !$critique->is_hidden;
        $critique->update([
            'is_hidden' => $willHide,
            'hidden_by' => $willHide ? $admin->id : null,
            'hidden_at' => $willHide ? now() : null,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => $willHide ? 'Kritik disembunyikan dari publik.' : 'Kritik ditampilkan kembali.',
            'data' => [
                'id' => $critique->id,
                'is_hidden' => (bool) $critique->is_hidden,
            ],
        ]);
    }

    /**
     * Resolve a user report as reviewed or dismissed.
     */
    public function resolveReport(ResolveFactReportRequest $request, int $id): JsonResponse
    {
        $admin = $request->user();
        $report = FactReport::findOrFail($id);

        $report->update([
            'status' => $request->validated()['status'],
            'reviewed_by' => $admin->id,
            'reviewed_at' => now(),
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Status laporan diperbarui.',
            'data' => $report,
        ]);
    }
}
