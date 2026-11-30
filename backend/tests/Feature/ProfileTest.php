<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_user_cannot_access_profile_endpoints(): void
    {
        $this->getJson('/api/profile')->assertUnauthorized();
        $this->patchJson('/api/profile', ['name' => 'Test', 'email' => 'test@example.com'])->assertUnauthorized();
        $this->deleteJson('/api/profile', ['password' => 'password'])->assertUnauthorized();
    }

    public function test_client_can_view_and_update_profile_details(): void
    {
        $client = User::factory()->create([
            'name' => 'Budi Member',
            'email' => 'budi@example.com',
            'role' => 'client',
            'phone' => '08123456789',
            'password' => Hash::make('secret123'),
        ]);

        Sanctum::actingAs($client);

        $this->getJson('/api/profile')
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('user.name', 'Budi Member')
            ->assertJsonPath('user.email', 'budi@example.com')
            ->assertJsonPath('user.workout_logs_count', 0)
            ->assertJsonPath('user.plans_count', 0);

        $this->patchJson('/api/profile', [
            'name' => 'Budi Santoso',
            'email' => 'budi.new@example.com',
            'phone' => '08999999999',
            'role' => 'admin', // Must be ignored
            'specialization' => 'Should not be set for client',
        ])
            ->assertOk()
            ->assertJsonPath('user.name', 'Budi Santoso')
            ->assertJsonPath('user.email', 'budi.new@example.com')
            ->assertJsonPath('user.phone', '08999999999')
            ->assertJsonPath('user.role', 'client')
            ->assertJsonPath('user.specialization', null);
    }

    public function test_trainer_can_update_specialization_and_password(): void
    {
        $trainer = User::factory()->create([
            'name' => 'Coach Raka',
            'email' => 'raka@example.com',
            'role' => 'trainer',
            'specialization' => 'General Fitness',
            'password' => Hash::make('oldpass123'),
        ]);

        Sanctum::actingAs($trainer);

        $this->patchJson('/api/profile', [
            'name' => 'Coach Raka Pratama',
            'email' => 'raka@example.com',
            'phone' => '081111222333',
            'specialization' => 'Hypertrophy & Powerbuilding',
            'current_password' => 'wrongpass',
            'new_password' => 'newpass123',
            'new_password_confirmation' => 'newpass123',
        ])->assertStatus(422);

        $this->patchJson('/api/profile', [
            'name' => 'Coach Raka Pratama',
            'email' => 'raka@example.com',
            'phone' => '081111222333',
            'specialization' => 'Hypertrophy & Powerbuilding',
            'current_password' => 'oldpass123',
            'new_password' => 'newpass123',
            'new_password_confirmation' => 'newpass123',
        ])
            ->assertOk()
            ->assertJsonPath('user.name', 'Coach Raka Pratama')
            ->assertJsonPath('user.specialization', 'Hypertrophy & Powerbuilding');

        $trainer->refresh();
        $this->assertTrue(Hash::check('newpass123', $trainer->password));
    }

    public function test_update_profile_rejects_duplicate_email(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);
        $user = User::factory()->create(['email' => 'mine@example.com', 'role' => 'client']);

        Sanctum::actingAs($user);

        $this->patchJson('/api/profile', [
            'name' => 'My Name',
            'email' => 'taken@example.com',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_client_can_delete_own_profile_with_password_confirmation(): void
    {
        $client = User::factory()->create([
            'role' => 'client',
            'password' => Hash::make('secret123'),
        ]);

        Sanctum::actingAs($client);

        $this->deleteJson('/api/profile', [
            'password' => 'wrong-password',
        ])->assertStatus(422);

        $this->assertDatabaseHas('users', ['id' => $client->id]);

        $this->deleteJson('/api/profile', [
            'password' => 'secret123',
        ])
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('users', ['id' => $client->id]);
    }

    public function test_trainer_deletion_unlinks_clients_safely(): void
    {
        $trainer = User::factory()->create([
            'role' => 'trainer',
            'password' => Hash::make('trainer123'),
        ]);

        $client = User::factory()->create([
            'role' => 'client',
            'trainer_id' => $trainer->id,
        ]);

        Sanctum::actingAs($trainer);

        $this->deleteJson('/api/profile', [
            'password' => 'trainer123',
        ])->assertOk();

        $this->assertDatabaseMissing('users', ['id' => $trainer->id]);
        $this->assertDatabaseHas('users', [
            'id' => $client->id,
            'trainer_id' => null,
        ]);
    }

    public function test_admin_cannot_delete_own_profile_via_self_service(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'password' => Hash::make('admin123'),
        ]);

        Sanctum::actingAs($admin);

        $this->deleteJson('/api/profile', [
            'password' => 'admin123',
        ])->assertStatus(403);

        $this->assertDatabaseHas('users', ['id' => $admin->id]);
    }
}
