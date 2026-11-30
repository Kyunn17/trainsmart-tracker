<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FactVote extends Model
{
    protected $fillable = [
        'fact_id',
        'user_id',
        'value',
    ];

    public function fact(): BelongsTo
    {
        return $this->belongsTo(Fact::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
