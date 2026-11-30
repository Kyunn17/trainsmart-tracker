<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FactSource extends Model
{
    protected $fillable = [
        'fact_id',
        'title',
        'authors',
        'year',
        'journal',
        'doi_or_url',
    ];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
        ];
    }

    public function fact(): BelongsTo
    {
        return $this->belongsTo(Fact::class);
    }
}
