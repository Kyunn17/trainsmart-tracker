<?php

namespace App\Http\Controllers;

use App\Http\Requests\CritiqueFactRequest;
use App\Http\Requests\ReportFactRequest;
use App\Http\Requests\VoteFactRequest;
use App\Models\Fact;
use App\Models\FactCritique;
use App\Models\FactReport;
use App\Models\FactVote;
use App\Services\FactModerationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class FactInteractionController extends Controller
{
    public function __construct(
        private readonly FactModerationService $moderation
    ) {}

    /**
     * Create or update the authenticated user's vote on an approved fact.
     */
    public function upsertVote(VoteFactRequest $request, int $id): JsonResponse
    {
        $user = $request->user();
        $fact = Fact::findOrFail($id);

        Gate::forUser($user)->authorize('vote', $fact);

        $validated = $request->validated();

        FactVote::updateOrCreate(
            ['fact_id' => $fact->id, 'user_id' => $user->id],
            ['value' => $validated['value']]
        );

        $this->moderation->evaluateAutoFlag($fact);

        return response()->json([
            'status' => 'success',
            'message' => 'Suara Anda berhasil disimpan.',
            'data' => $this->voteSummary($fact, $user->id),
        ]);
    }

    /**
     * Remove the authenticated user's vote on a fact.
     */
    public function destroyVote(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $fact = Fact::findOrFail($id);

        Gate::forUser($user)->authorize('vote', $fact);

        FactVote::where('fact_id', $fact->id)
            ->where('user_id', $user->id)
            ->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Suara Anda berhasil dibatalkan.',
            'data' => $this->voteSummary($fact, $user->id),
        ]);
    }

    /**
     * Create a critique on an approved fact (1 active critique per user per fact).
     */
    public function storeCritique(CritiqueFactRequest $request, int $id): JsonResponse
    {
        $user = $request->user();
        $fact = Fact::findOrFail($id);

        Gate::forUser($user)->authorize('critique', $fact);

        $existingActive = FactCritique::where('fact_id', $fact->id)
            ->where('user_id', $user->id)
            ->first();

        if ($existingActive) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda sudah memberikan kritik pada fakta ini. Anda dapat mengedit atau menghapus kritik Anda.',
            ], 422);
        }

        $body = $this->moderation->sanitizeText($request->validated()['body']);

        // Restore soft-deleted critique if user previously deleted theirs to honor DB unique constraint
        $trashed = FactCritique::onlyTrashed()
            ->where('fact_id', $fact->id)
            ->where('user_id', $user->id)
            ->first();

        if ($trashed) {
            $trashed->restore();
            $trashed->update([
                'body' => $body,
                'is_hidden' => false,
                'hidden_by' => null,
                'hidden_at' => null,
            ]);
            $critique = $trashed;
        } else {
            $critique = FactCritique::create([
                'fact_id' => $fact->id,
                'user_id' => $user->id,
                'body' => $body,
            ]);
        }

        $this->moderation->evaluateAutoFlag($fact);

        $critique->load('user:id,name,role');

        return response()->json([
            'status' => 'success',
            'message' => 'Kritik & catatan ilmiah Anda berhasil ditambahkan.',
            'data' => [
                'id' => $critique->id,
                'fact_id' => $critique->fact_id,
                'user_id' => $critique->user_id,
                'body' => $critique->body,
                'is_hidden' => false,
                'created_at' => $critique->created_at?->toIso8601String(),
                'updated_at' => $critique->updated_at?->toIso8601String(),
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'role' => $user->role,
                ],
                'can_edit' => true,
                'can_delete' => true,
            ],
        ], 201);
    }

    /**
     * Edit own critique.
     */
    public function updateCritique(CritiqueFactRequest $request, int $id): JsonResponse
    {
        $user = $request->user();
        $critique = FactCritique::findOrFail($id);

        Gate::forUser($user)->authorize('update', $critique);

        $critique->update([
            'body' => $this->moderation->sanitizeText($request->validated()['body']),
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Kritik berhasil diperbarui.',
            'data' => [
                'id' => $critique->id,
                'body' => $critique->body,
                'updated_at' => $critique->updated_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * Delete own critique (or admin delete).
     */
    public function destroyCritique(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $critique = FactCritique::findOrFail($id);

        Gate::forUser($user)->authorize('delete', $critique);

        $critique->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Kritik berhasil dihapus.',
        ]);
    }

    /**
     * Report an approved fact or one of its critiques for admin review.
     */
    public function storeReport(ReportFactRequest $request, int $id): JsonResponse
    {
        $user = $request->user();
        $fact = Fact::approved()->findOrFail($id);
        $validated = $request->validated();

        $critiqueId = $validated['fact_critique_id'] ?? null;
        if ($critiqueId !== null) {
            FactCritique::where('id', $critiqueId)
                ->where('fact_id', $fact->id)
                ->firstOrFail();
        }

        $alreadyPending = FactReport::where('reporter_id', $user->id)
            ->where('fact_id', $fact->id)
            ->where('fact_critique_id', $critiqueId)
            ->where('status', 'pending')
            ->exists();

        if ($alreadyPending) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda sudah melaporkan konten ini dan laporan sedang dalam antrean Admin.',
            ], 422);
        }

        $report = FactReport::create([
            'reporter_id' => $user->id,
            'fact_id' => $fact->id,
            'fact_critique_id' => $critiqueId,
            'reason' => $validated['reason'],
            'details' => $this->moderation->sanitizeText($validated['details'] ?? null),
            'status' => 'pending',
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Laporan berhasil dikirim ke tim moderasi Admin.',
            'data' => $report,
        ], 201);
    }

    private function voteSummary(Fact $fact, int $userId): array
    {
        $helpful = $fact->votes()->where('value', 'helpful')->count();
        $notHelpful = $fact->votes()->where('value', 'not_helpful')->count();
        $total = $helpful + $notHelpful;

        return [
            'helpful_votes_count' => $helpful,
            'not_helpful_votes_count' => $notHelpful,
            'total_votes_count' => $total,
            'helpful_ratio' => $total > 0 ? (int) round(($helpful / $total) * 100) : null,
            'user_vote' => $fact->votes()->where('user_id', $userId)->value('value'),
        ];
    }
}
