<?php

namespace Tests\Feature;

use App\Models\Fact;
use App\Models\FactCritique;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FactModerationTest extends TestCase
{
    use RefreshDatabase;

    private function validFactPayload(array $overrides = []): array
    {
        return array_merge([
            'title' => 'Latihan Otot 2x Seminggu Mendukung Pertumbuhan Otot',
            'summary' => 'Sebagian besar studi menunjukkan frekuensi 2x/minggu cenderung lebih efektif untuk hipertrofi.',
            'body' => 'Membagi volume latihan mingguan menjadi dua sesi per kelompok otot membantu menjaga kualitas setiap set dan mengurangi kelelahan lokal berlebih.',
            'category' => 'training',
            'practical_takeaway' => 'Gunakan split Upper/Lower atau Full Body agar otot terlatih dua kali dalam seminggu.',
            'evidence_level' => 'strong',
            'sources' => [
                [
                    'title' => 'Resistance Training Frequency Meta-Analysis',
                    'authors' => 'Schoenfeld et al.',
                    'year' => 2016,
                    'journal' => 'Sports Medicine',
                    'doi_or_url' => '10.1007/s40279-016-0543-8',
                ],
            ],
        ], $overrides);
    }

    public function test_submission_requires_at_least_one_valid_source_and_sanitizes_html(): void
    {
        $client = User::factory()->create(['role' => 'client']);
        Sanctum::actingAs($client);

        // Missing sources -> 422
        $this->postJson('/api/facts', $this->validFactPayload(['sources' => []]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['sources']);

        // Invalid DOI/URL -> 422
        $this->postJson('/api/facts', $this->validFactPayload([
            'sources' => [[
                'title' => 'Invalid Source',
                'doi_or_url' => 'not-a-valid-url-or-doi',
            ]],
        ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['sources.0.doi_or_url']);

        // Valid submission with HTML tags -> stripped & saved as pending
        $res = $this->postJson('/api/facts', $this->validFactPayload([
            'title' => '<b>Latihan Kaki</b> Meningkatkan Kekuatan Tubuh',
        ]))->assertStatus(201);

        $res->assertJsonPath('data.status', 'pending');
        $res->assertJsonPath('data.title', 'Latihan Kaki Meningkatkan Kekuatan Tubuh');
    }

    public function test_submission_is_rate_limited_to_three_per_day_for_non_admins(): void
    {
        $trainer = User::factory()->create(['role' => 'trainer']);
        Sanctum::actingAs($trainer);

        for ($i = 1; $i <= 3; $i++) {
            $this->postJson('/api/facts', $this->validFactPayload([
                'title' => "Fakta Latihan Riset Nomor {$i} untuk Komunitas",
            ]))->assertStatus(201);
        }

        // 4th submission within 24 hours is rejected
        $this->postJson('/api/facts', $this->validFactPayload([
            'title' => 'Fakta Latihan Keempat yang Melebihi Batas Harian',
        ]))->assertStatus(422);
    }

    public function test_pending_facts_are_not_publicly_visible_but_visible_to_author_and_admin(): void
    {
        $author = User::factory()->create(['role' => 'client']);
        $otherUser = User::factory()->create(['role' => 'trainer']);
        $admin = User::factory()->create(['role' => 'admin']);

        Sanctum::actingAs($author);
        $createRes = $this->postJson('/api/facts', $this->validFactPayload())->assertStatus(201);
        $factId = $createRes->json('data.id');
        $slug = $createRes->json('data.slug');

        // Guest cannot see it in feed or detail
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/facts')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("/api/facts/{$slug}")->assertStatus(403);

        // Other user cannot see pending fact
        Sanctum::actingAs($otherUser);
        $this->getJson("/api/facts/{$factId}")->assertStatus(403);

        // Author sees it in /facts/mine and detail
        Sanctum::actingAs($author);
        $this->getJson('/api/facts/mine')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/facts/{$factId}")->assertOk();

        // Admin sees it in queue and detail
        Sanctum::actingAs($admin);
        $this->getJson('/api/admin/facts/queue?tab=pending')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/facts/{$factId}")->assertOk();
    }

    public function test_non_admin_cannot_approve_fact_and_admin_can_approve_with_evidence_level(): void
    {
        $author = User::factory()->create(['role' => 'trainer']);
        $admin = User::factory()->create(['role' => 'admin']);

        Sanctum::actingAs($author);
        $factId = $this->postJson('/api/facts', $this->validFactPayload([
            'evidence_level' => 'strong',
        ]))->json('data.id');

        // Trainer cannot approve
        $this->postJson("/api/admin/facts/{$factId}/review", [
            'action' => 'approve',
            'evidence_level' => 'moderate',
        ])->assertStatus(403);

        // Admin approves and adjusts final evidence_level
        Sanctum::actingAs($admin);
        $this->postJson("/api/admin/facts/{$factId}/review", [
            'action' => 'approve',
            'evidence_level' => 'moderate',
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.evidence_level', 'moderate');

        // Now public feed returns it
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/facts')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_editing_approved_fact_moves_it_back_to_pending(): void
    {
        $author = User::factory()->create(['role' => 'client']);
        $admin = User::factory()->create(['role' => 'admin']);

        Sanctum::actingAs($author);
        $factId = $this->postJson('/api/facts', $this->validFactPayload())->json('data.id');

        Sanctum::actingAs($admin);
        $this->postJson("/api/admin/facts/{$factId}/review", ['action' => 'approve'])->assertOk();

        // Author edits the approved fact -> returns to pending
        Sanctum::actingAs($author);
        $this->patchJson("/api/facts/{$factId}", $this->validFactPayload([
            'title' => 'Judul Baru yang Sudah Diedit oleh Penulis',
        ]))
            ->assertOk()
            ->assertJsonPath('data.status', 'pending');

        $this->assertDatabaseHas('facts', [
            'id' => $factId,
            'status' => 'pending',
            'published_at' => null,
        ]);
    }

    public function test_voting_rules_own_fact_blocked_change_and_delete_work(): void
    {
        $author = User::factory()->create(['role' => 'client']);
        $voter = User::factory()->create(['role' => 'trainer']);
        $admin = User::factory()->create(['role' => 'admin']);

        Sanctum::actingAs($author);
        $factId = $this->postJson('/api/facts', $this->validFactPayload())->json('data.id');

        Sanctum::actingAs($admin);
        $this->postJson("/api/admin/facts/{$factId}/review", ['action' => 'approve'])->assertOk();

        // Author cannot vote on own fact
        Sanctum::actingAs($author);
        $this->putJson("/api/facts/{$factId}/vote", ['value' => 'helpful'])->assertStatus(403);

        // Voter creates, changes, and deletes vote
        Sanctum::actingAs($voter);
        $this->putJson("/api/facts/{$factId}/vote", ['value' => 'helpful'])
            ->assertOk()
            ->assertJsonPath('data.helpful_votes_count', 1)
            ->assertJsonPath('data.user_vote', 'helpful');

        $this->putJson("/api/facts/{$factId}/vote", ['value' => 'not_helpful'])
            ->assertOk()
            ->assertJsonPath('data.helpful_votes_count', 0)
            ->assertJsonPath('data.not_helpful_votes_count', 1)
            ->assertJsonPath('data.user_vote', 'not_helpful');

        $this->deleteJson("/api/facts/{$factId}/vote")
            ->assertOk()
            ->assertJsonPath('data.total_votes_count', 0)
            ->assertJsonPath('data.user_vote', null);
    }

    public function test_one_critique_per_user_and_hidden_critiques_are_not_shown_publicly(): void
    {
        $author = User::factory()->create(['role' => 'trainer']);
        $critic = User::factory()->create(['role' => 'client']);
        $admin = User::factory()->create(['role' => 'admin']);

        Sanctum::actingAs($author);
        $factId = $this->postJson('/api/facts', $this->validFactPayload())->json('data.id');

        Sanctum::actingAs($admin);
        $this->postJson("/api/admin/facts/{$factId}/review", ['action' => 'approve'])->assertOk();

        // Author cannot critique own fact
        Sanctum::actingAs($author);
        $this->postJson("/api/facts/{$factId}/critiques", [
            'body' => 'Kritik pada fakta sendiri seharusnya ditolak oleh policy.',
        ])->assertStatus(403);

        // Critic leaves 1 critique
        Sanctum::actingAs($critic);
        $critiqueId = $this->postJson("/api/facts/{$factId}/critiques", [
            'body' => 'Perlu dicatat bahwa studi ini menggunakan subjek terlatih muda.',
        ])->assertStatus(201)->json('data.id');

        // Second critique by same user is blocked
        $this->postJson("/api/facts/{$factId}/critiques", [
            'body' => 'Mencoba mengirim kritik kedua pada fakta yang sama.',
        ])->assertStatus(422);

        // Critic can edit own critique
        $this->patchJson("/api/critiques/{$critiqueId}", [
            'body' => 'Koreksi: studi mencakup subjek pemula dan terlatih.',
        ])->assertOk();

        // Admin hides critique
        Sanctum::actingAs($admin);
        $this->patchJson("/api/admin/critiques/{$critiqueId}/hide")
            ->assertOk()
            ->assertJsonPath('data.is_hidden', true);

        // Public detail no longer shows hidden critique
        $this->app['auth']->forgetGuards();
        $this->getJson("/api/facts/{$factId}")
            ->assertOk()
            ->assertJsonCount(0, 'data.critiques');

        // Critic can delete their own critique and later post a fresh one
        Sanctum::actingAs($critic);
        $this->deleteJson("/api/critiques/{$critiqueId}")->assertOk();
        $this->assertSoftDeleted('fact_critiques', ['id' => $critiqueId]);

        $this->postJson("/api/facts/{$factId}/critiques", [
            'body' => 'Kritik baru setelah kritik sebelumnya dihapus oleh penulis.',
        ])->assertStatus(201);
    }

    public function test_auto_flag_triggers_on_vote_threshold_and_critique_threshold(): void
    {
        $author = User::factory()->create(['role' => 'client']);
        $admin = User::factory()->create(['role' => 'admin']);

        Sanctum::actingAs($author);
        $factId = $this->postJson('/api/facts', $this->validFactPayload())->json('data.id');

        Sanctum::actingAs($admin);
        $this->postJson("/api/admin/facts/{$factId}/review", ['action' => 'approve'])->assertOk();

        // 3 helpful + 2 not_helpful = 5 total votes, 40% not_helpful -> triggers auto-flag!
        $voters = User::factory()->count(5)->create(['role' => 'client']);
        foreach ($voters as $idx => $voter) {
            Sanctum::actingAs($voter);
            $this->putJson("/api/facts/{$factId}/vote", [
                'value' => $idx < 2 ? 'not_helpful' : 'helpful',
            ])->assertOk();
        }

        $this->assertDatabaseHas('facts', [
            'id' => $factId,
            'is_flagged' => true,
        ]);

        // Admin dismisses flag
        Sanctum::actingAs($admin);
        $this->postJson("/api/admin/facts/{$factId}/review", ['action' => 'dismiss_flag'])->assertOk();
        $this->assertDatabaseHas('facts', [
            'id' => $factId,
            'is_flagged' => false,
        ]);

        // 3 active critiques also trigger auto-flag
        $critics = User::factory()->count(3)->create(['role' => 'trainer']);
        foreach ($critics as $idx => $critic) {
            Sanctum::actingAs($critic);
            $this->postJson("/api/facts/{$factId}/critiques", [
                'body' => "Catatan ilmiah tambahan nomor {$idx} untuk peninjauan ulang.",
            ])->assertStatus(201);
        }

        $this->assertDatabaseHas('facts', [
            'id' => $factId,
            'is_flagged' => true,
        ]);
    }
}
