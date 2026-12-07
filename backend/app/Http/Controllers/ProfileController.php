<?php

namespace App\Http\Controllers;

use App\Http\Requests\DeleteProfileRequest;
use App\Http\Requests\UpdateProfileRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class ProfileController extends Controller
{
    /**
     * Get the authenticated user's profile details and summary counts.
     */
    public function show(Request $request): JsonResponse
    {
        $user = $request->user()
            ->load(['trainer', 'clients', 'activePlan.split'])
            ->loadCount(['workoutLogs', 'clients', 'plans']);

        return response()->json([
            'status' => 'success',
            'user' => $user,
        ]);
    }

    /**
     * Update the authenticated user's profile details.
     */
    public function update(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        if (!empty($validated['new_password'])) {
            if (!Hash::check($validated['current_password'] ?? '', $user->password)) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Kata sandi saat ini tidak sesuai.',
                    'errors' => [
                        'current_password' => ['Kata sandi saat ini tidak sesuai.'],
                    ],
                ], 422);
            }
            $user->password = Hash::make($validated['new_password']);
            $currentTokenId = $user->currentAccessToken()?->id;
            $user->tokens()
                ->when($currentTokenId, fn ($q) => $q->where('id', '!=', $currentTokenId))
                ->delete();
        }

        $user->name = $validated['name'];
        $user->email = $validated['email'];
        $user->phone = $validated['phone'] ?? null;

        if ($user->isTrainer()) {
            $user->specialization = $validated['specialization'] ?? null;
        }

        $user->save();

        $user->load(['trainer', 'clients', 'activePlan.split'])
            ->loadCount(['workoutLogs', 'clients', 'plans']);

        return response()->json([
            'status' => 'success',
            'message' => 'Profil berhasil diperbarui.',
            'user' => $user,
        ]);
    }

    /**
     * Delete the authenticated user's own account after password confirmation.
     */
    public function destroy(DeleteProfileRequest $request): JsonResponse
    {
        $user = $request->user();

        if ($user->isAdmin()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akun admin tidak dapat dihapus melalui halaman profil.',
            ], 403);
        }

        $validated = $request->validated();

        if (!Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kata sandi salah. Akun tidak jadi dihapus.',
                'errors' => [
                    'password' => ['Kata sandi salah.'],
                ],
            ], 422);
        }

        $userName = $user->name;
        $user->tokens()->delete();
        $user->delete();

        return response()->json([
            'status' => 'success',
            'message' => "Akun {$userName} berhasil dihapus secara permanen.",
        ]);
    }
}
