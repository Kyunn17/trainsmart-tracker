<?php

namespace App\Policies;

use App\Models\Fact;
use App\Models\User;

class FactPolicy
{
    /**
     * Approved facts are publicly readable (including guests).
     * Pending, rejected, and archived facts are visible only to the author and admin.
     */
    public function view(?User $user, Fact $fact): bool
    {
        if ($fact->status === 'approved') {
            return true;
        }

        if ($user === null) {
            return false;
        }

        return $user->role === 'admin' || $fact->author_id === $user->id;
    }

    /**
     * Clients, trainers, and admins can create facts.
     */
    public function create(User $user): bool
    {
        return in_array($user->role, ['client', 'trainer', 'admin'], true);
    }

    /**
     * Author can edit their own fact when pending, rejected, or approved (moves back to pending).
     * Admin can edit any fact. Non-admins cannot edit archived facts.
     */
    public function update(User $user, Fact $fact): bool
    {
        if ($user->role === 'admin') {
            return true;
        }

        if ($fact->author_id !== $user->id) {
            return false;
        }

        return in_array($fact->status, ['pending', 'rejected', 'approved'], true);
    }

    /**
     * Author or admin can soft-delete a fact.
     */
    public function delete(User $user, Fact $fact): bool
    {
        return $user->role === 'admin' || $fact->author_id === $user->id;
    }

    /**
     * Only admin can approve, reject, archive, or dismiss flags.
     */
    public function review(User $user, Fact $fact): bool
    {
        return $user->role === 'admin';
    }

    /**
     * Authenticated clients and trainers can vote on approved facts (not their own).
     */
    public function vote(User $user, Fact $fact): bool
    {
        if (!in_array($user->role, ['client', 'trainer'], true)) {
            return false;
        }

        return $fact->status === 'approved' && $fact->author_id !== $user->id;
    }

    /**
     * Authenticated clients and trainers can leave a critique on approved facts (not their own).
     */
    public function critique(User $user, Fact $fact): bool
    {
        if (!in_array($user->role, ['client', 'trainer'], true)) {
            return false;
        }

        return $fact->status === 'approved' && $fact->author_id !== $user->id;
    }
}
