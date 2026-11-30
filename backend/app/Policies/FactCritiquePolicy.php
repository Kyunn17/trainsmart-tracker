<?php

namespace App\Policies;

use App\Models\FactCritique;
use App\Models\User;

class FactCritiquePolicy
{
    /**
     * Only the critique author can edit their own non-hidden critique.
     */
    public function update(User $user, FactCritique $critique): bool
    {
        return $critique->user_id === $user->id && !$critique->is_hidden;
    }

    /**
     * The critique author or an admin can delete a critique.
     */
    public function delete(User $user, FactCritique $critique): bool
    {
        return $user->role === 'admin' || $critique->user_id === $user->id;
    }

    /**
     * Only admin can hide or unhide a critique.
     */
    public function hide(User $user, FactCritique $critique): bool
    {
        return $user->role === 'admin';
    }
}
