<?php

namespace App\Services;

use App\Models\Fact;
use App\Models\User;

class FactModerationService
{
    public const AUTO_FLAG_MIN_VOTES = 5;
    public const AUTO_FLAG_NOT_HELPFUL_RATIO = 0.40;
    public const AUTO_FLAG_MIN_CRITIQUES = 3;
    public const MOST_HELPFUL_MIN_VOTES = 5;

    /**
     * Strip any HTML tags and normalize whitespace so user-submitted text is never rendered as raw HTML.
     */
    public function sanitizeText(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $stripped = strip_tags($value);
        $trimmed = trim($stripped);

        return $trimmed === '' ? null : $trimmed;
    }

    /**
     * Check whether an approved fact has crossed auto-flagging thresholds and flag it for admin re-review.
     */
    public function evaluateAutoFlag(Fact $fact): void
    {
        if ($fact->status !== 'approved' || $fact->is_flagged) {
            return;
        }

        $helpfulCount = $fact->votes()->where('value', 'helpful')->count();
        $notHelpfulCount = $fact->votes()->where('value', 'not_helpful')->count();
        $totalVotes = $helpfulCount + $notHelpfulCount;

        if (
            $totalVotes >= self::AUTO_FLAG_MIN_VOTES &&
            ($notHelpfulCount / $totalVotes) >= self::AUTO_FLAG_NOT_HELPFUL_RATIO
        ) {
            $pct = (int) round(($notHelpfulCount / $totalVotes) * 100);
            $fact->forceFill([
                'is_flagged' => true,
                'flagged_reason' => "{$pct}% vote 'Tidak Membantu' dari {$totalVotes} suara.",
                'flagged_at' => now(),
            ])->save();

            return;
        }

        $activeCritiquesCount = $fact->critiques()->where('is_hidden', false)->count();
        if ($activeCritiquesCount >= self::AUTO_FLAG_MIN_CRITIQUES) {
            $fact->forceFill([
                'is_flagged' => true,
                'flagged_reason' => "Memiliki {$activeCritiquesCount} kritik aktif untuk ditinjau ulang.",
                'flagged_at' => now(),
            ])->save();
        }
    }

    /**
     * Format a Fact model with computed vote aggregates and viewer permissions.
     */
    public function formatFact(Fact $fact, ?User $viewer = null, bool $includeHiddenCritiques = false): array
    {
        $helpfulCount = (int) ($fact->helpful_votes_count ?? $fact->votes()->where('value', 'helpful')->count());
        $notHelpfulCount = (int) ($fact->not_helpful_votes_count ?? $fact->votes()->where('value', 'not_helpful')->count());
        $totalVotes = $helpfulCount + $notHelpfulCount;
        $helpfulRatio = $totalVotes > 0 ? (int) round(($helpfulCount / $totalVotes) * 100) : null;

        $sourcesCount = (int) ($fact->sources_count ?? ($fact->relationLoaded('sources') ? $fact->sources->count() : $fact->sources()->count()));
        $critiquesCount = (int) ($fact->visible_critiques_count ?? $fact->critiques()->where('is_hidden', false)->count());

        $userVote = null;
        if ($viewer) {
            if ($fact->relationLoaded('votes')) {
                $userVote = $fact->votes->firstWhere('user_id', $viewer->id)?->value;
            } else {
                $userVote = $fact->votes()->where('user_id', $viewer->id)->value('value');
            }
        }

        $payload = [
            'id' => $fact->id,
            'author_id' => $fact->author_id,
            'title' => $fact->title,
            'slug' => $fact->slug,
            'summary' => $fact->summary,
            'body' => $fact->body,
            'category' => $fact->category,
            'practical_takeaway' => $fact->practical_takeaway,
            'evidence_level' => $fact->evidence_level,
            'status' => $fact->status,
            'rejection_reason' => $fact->rejection_reason,
            'reviewed_by' => $fact->reviewed_by,
            'reviewed_at' => $fact->reviewed_at?->toIso8601String(),
            'published_at' => $fact->published_at?->toIso8601String(),
            'is_flagged' => (bool) $fact->is_flagged,
            'flagged_reason' => $fact->flagged_reason,
            'flagged_at' => $fact->flagged_at?->toIso8601String(),
            'created_at' => $fact->created_at?->toIso8601String(),
            'updated_at' => $fact->updated_at?->toIso8601String(),
            'helpful_votes_count' => $helpfulCount,
            'not_helpful_votes_count' => $notHelpfulCount,
            'total_votes_count' => $totalVotes,
            'helpful_ratio' => $helpfulRatio,
            'sources_count' => $sourcesCount,
            'critiques_count' => $critiquesCount,
            'user_vote' => $userVote,
            'author' => $fact->relationLoaded('author') && $fact->author ? [
                'id' => $fact->author->id,
                'name' => $fact->author->name,
                'role' => $fact->author->role,
            ] : null,
            'reviewer' => $fact->relationLoaded('reviewer') && $fact->reviewer ? [
                'id' => $fact->reviewer->id,
                'name' => $fact->reviewer->name,
            ] : null,
            'permissions' => [
                'can_edit' => $viewer ? $viewer->can('update', $fact) : false,
                'can_delete' => $viewer ? $viewer->can('delete', $fact) : false,
                'can_vote' => $viewer ? $viewer->can('vote', $fact) : false,
                'can_critique' => $viewer ? $viewer->can('critique', $fact) : false,
            ],
        ];

        if ($fact->relationLoaded('sources')) {
            $payload['sources'] = $fact->sources->values();
        }

        if ($fact->relationLoaded('critiques')) {
            $critiques = $includeHiddenCritiques
                ? $fact->critiques
                : $fact->critiques->where('is_hidden', false);

            $payload['critiques'] = $critiques->map(function ($c) use ($viewer) {
                return [
                    'id' => $c->id,
                    'fact_id' => $c->fact_id,
                    'user_id' => $c->user_id,
                    'body' => $c->body,
                    'is_hidden' => (bool) $c->is_hidden,
                    'created_at' => $c->created_at?->toIso8601String(),
                    'updated_at' => $c->updated_at?->toIso8601String(),
                    'user' => $c->relationLoaded('user') && $c->user ? [
                        'id' => $c->user->id,
                        'name' => $c->user->name,
                        'role' => $c->user->role,
                    ] : null,
                    'can_edit' => $viewer ? $viewer->can('update', $c) : false,
                    'can_delete' => $viewer ? $viewer->can('delete', $c) : false,
                ];
            })->values();
        }

        if ($fact->relationLoaded('reports')) {
            $payload['reports'] = $fact->reports->values();
        }

        return $payload;
    }
}
