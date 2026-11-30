<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Fact extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'author_id',
        'title',
        'slug',
        'summary',
        'body',
        'category',
        'practical_takeaway',
        'evidence_level',
        'status',
        'rejection_reason',
        'reviewed_by',
        'reviewed_at',
        'published_at',
        'is_flagged',
        'flagged_reason',
        'flagged_at',
    ];

    protected function casts(): array
    {
        return [
            'reviewed_at' => 'datetime',
            'published_at' => 'datetime',
            'flagged_at' => 'datetime',
            'is_flagged' => 'boolean',
        ];
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function sources(): HasMany
    {
        return $this->hasMany(FactSource::class);
    }

    public function votes(): HasMany
    {
        return $this->hasMany(FactVote::class);
    }

    public function critiques(): HasMany
    {
        return $this->hasMany(FactCritique::class);
    }

    public function visibleCritiques(): HasMany
    {
        return $this->hasMany(FactCritique::class)->where('is_hidden', false);
    }

    public function reports(): HasMany
    {
        return $this->hasMany(FactReport::class);
    }

    public function scopeApproved(Builder $query): Builder
    {
        return $query->where('status', 'approved');
    }

    public function scopePending(Builder $query): Builder
    {
        return $query->where('status', 'pending');
    }

    public function scopeFlagged(Builder $query): Builder
    {
        return $query->where('is_flagged', true);
    }
}
