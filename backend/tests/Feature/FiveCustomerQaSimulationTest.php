<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\DailySession;
use App\Models\Exercise;
use App\Models\Fact;
use App\Models\Split;
use App\Models\SplitSession;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\SplitSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class FiveCustomerQaSimulationTest extends TestCase
{
    use RefreshDatabase;

    private function seedBasicCatalog(): array
    {
        $cat = Category::create(['name' => 'Push']);
        $exercise = Exercise::create([
            'category_id' => $cat->id,
            'name' => 'Barbell Bench Press',
            'slug' => 'barbell-bench-press',
            'primary_muscle' => 'chest',
            'muscle_region' => 'middle_chest',
            'equipment' => 'barbell',
            'movement_pattern' => 'push',
            'difficulty' => 'beginner',
            'is_beginner_friendly' => true,
            'is_active' => true,
            'is_custom' => false,
            'approval_status' => 'approved',
        ]);

        $this->seed(SplitSeeder::class);
        $split = Split::where('slug', 'full-body')->firstOrFail();
        $session = $split->sessions()->firstOrFail();

        $session->exercises()->attach($exercise->id, [
            'is_default_recommended' => true,
            'default_sets' => 3,
            'default_rep_range' => '8-12',
            'sort_order' => 1,
        ]);

        return [$cat, $exercise, $split, $session];
    }

    private function asToken(string $token): self
    {
        $this->app['auth']->guard('sanctum')->forgetUser();
        $this->app['auth']->forgetGuards();
        return $this->withToken($token);
    }

    public function test_five_customer_personas_end_to_end(): void
    {
        [$cat, $exercise, $split, $splitSession] = $this->seedBasicCatalog();

        // =====================================================================
        // CUSTOMER 1: RAKA (Member Pemula)
        // =====================================================================
        // 1a. Password 6 chars rejected
        $this->postJson('/api/register', [
            'name' => 'Raka Pemula',
            'email' => 'raka@example.com',
            'password' => '123456',
            'password_confirmation' => '123456',
        ])->assertStatus(422);

        // 1b. Valid registration
        $rakaReg = $this->postJson('/api/register', [
            'name' => 'Raka Pemula',
            'email' => 'raka@example.com',
            'password' => 'raka12345',
            'password_confirmation' => 'raka12345',
            'role' => 'client',
        ])->assertStatus(201);
        $rakaToken = $rakaReg->json('token');
        $rakaId = $rakaReg->json('user.id');

        // 1c. Create weekly plan with today scheduled
        $todayIso = Carbon::today()->dayOfWeekIso;
        $schedule = [];
        for ($d = 1; $d <= 7; $d++) {
            $schedule[] = [
                'day_of_week' => $d,
                'split_session_id' => $d === $todayIso ? $splitSession->id : null,
            ];
        }
        $this->withToken($rakaToken)->postJson('/api/user/plan', [
            'split_id' => $split->id,
            'days_per_week' => 3,
            'schedule' => $schedule,
        ])->assertStatus(201);

        // 1d. Fetch today's session
        $todayRes = $this->withToken($rakaToken)
            ->getJson('/api/daily-sessions/today')
            ->assertStatus(200);
        $rakaDailySessionId = $todayRes->json('data.id');
        $this->assertNotNull($rakaDailySessionId);

        // 1e. Invalid workout logs (negative weight / 0 reps)
        $this->withToken($rakaToken)->postJson('/api/workout-logs', [
            'daily_session_id' => $rakaDailySessionId,
            'logs' => [
                ['exercise_id' => $exercise->id, 'set_number' => 1, 'weight' => -10, 'reps' => 0, 'rir' => 99],
            ],
        ])->assertStatus(422);

        // 1f. Valid workout logs
        $this->withToken($rakaToken)->postJson('/api/workout-logs', [
            'daily_session_id' => $rakaDailySessionId,
            'logs' => [
                ['exercise_id' => $exercise->id, 'set_number' => 1, 'weight' => 40, 'reps' => 10, 'rir' => 2],
            ],
        ])->assertStatus(201);

        // 1g. Cannot reschedule already done session
        $this->withToken($rakaToken)->postJson("/api/daily-sessions/{$rakaDailySessionId}/reschedule", [
            'target_date' => Carbon::today()->addDay()->toDateString(),
            'reason' => 'Capek banget hari ini',
        ])->assertStatus(422);

        // 1h. Cannot access admin or trainer routes
        $this->withToken($rakaToken)->getJson('/api/admin/stats')->assertStatus(403);
        $this->withToken($rakaToken)->getJson('/api/trainer/clients')->assertStatus(403);

        // =====================================================================
        // CUSTOMER 2: DINA (Member Aktif: Custom Exercise + Facts + Profile)
        // =====================================================================
        $this->app['auth']->forgetGuards();
        $dinaReg = $this->postJson('/api/register', [
            'name' => 'Dina Aktif',
            'email' => 'dina@example.com',
            'password' => 'dina12345',
            'password_confirmation' => 'dina12345',
            'role' => 'client',
        ])->assertStatus(201);
        $dinaToken1 = $dinaReg->json('token');

        // Second login token for Dina
        $dinaLogin2 = $this->postJson('/api/login', [
            'email' => 'dina@example.com',
            'password' => 'dina12345',
        ])->assertStatus(200);
        $dinaToken2 = $dinaLogin2->json('token');

        // 2a. Create private pending custom exercise
        $customExRes = $this->withToken($dinaToken1)->postJson('/api/my-exercises', [
            'name' => 'Dina Special Chest Fly',
            'primary_muscle' => 'chest',
            'equipment' => 'dumbbell',
            'difficulty' => 'beginner',
        ])->assertStatus(201);
        $dinaCustomExId = $customExRes->json('data.id');

        // 2b. Cannot log unapproved custom exercise
        $this->withToken($dinaToken1)->postJson('/api/workout-logs', [
            'logs' => [
                ['exercise_id' => $dinaCustomExId, 'set_number' => 1, 'weight' => 12, 'reps' => 12],
            ],
        ])->assertStatus(422);

        // 2c. Submit a Fact
        $factRes = $this->withToken($dinaToken1)->postJson('/api/facts', [
            'title' => 'Latihan 2x per minggu per otot optimal untuk hipertrofi',
            'summary' => 'Meta-analisis menunjukkan frekuensi 2x per minggu memberi hasil lebih baik dibanding 1x per minggu.',
            'body' => 'Berdasarkan penelitian Schoenfeld et al., melatih kelompok otot utama dua kali seminggu menghasilkan hipertrofi yang superior dibandingkan frekuensi satu kali seminggu pada volume yang sama.',
            'category' => 'training',
            'practical_takeaway' => 'Gunakan split Upper/Lower atau PPL agar tiap otot terlatih 2x seminggu.',
            'evidence_level' => 'strong',
            'sources' => [
                [
                    'title' => 'Effects of Resistance Training Frequency on Measures of Muscle Hypertrophy',
                    'authors' => 'Schoenfeld et al.',
                    'year' => 2016,
                    'journal' => 'Sports Medicine',
                    'doi_or_url' => '10.1007/s40279-016-0543-8',
                ],
            ],
        ])->assertStatus(201);
        $dinaFactId = $factRes->json('data.id');
        $dinaFactSlug = $factRes->json('data.slug');

        // 2d. Dina cannot vote on her own fact
        $this->withToken($dinaToken1)->putJson("/api/facts/{$dinaFactId}/vote", [
            'value' => 'helpful',
        ])->assertStatus(403);

        // 2e. Dina changes password -> other token ($dinaToken2) must be revoked!
        $meCheck = $this->asToken($dinaToken1)->getJson('/api/me')->json('user.email');
        $this->assertEquals('dina@example.com', $meCheck, 'Expected Dina before profile update');
        $this->asToken($dinaToken1)->patchJson('/api/profile', [
            'name' => 'Dina Aktif Updated',
            'email' => 'dina@example.com',
            'current_password' => 'dina12345',
            'new_password' => 'dinanew123',
            'new_password_confirmation' => 'dinanew123',
        ])->assertStatus(200);

        // Verify token2 is revoked in DB (fresh request without cached user)
        $this->app['auth']->forgetGuards();
        $this->withToken($dinaToken2)->getJson('/api/me')->assertStatus(401);

        // =====================================================================
        // CUSTOMER 3: COACH BRAM (Personal Trainer)
        // =====================================================================
        $this->app['auth']->forgetGuards();
        $bramReg = $this->postJson('/api/register', [
            'name' => 'Coach Bram',
            'email' => 'bram@example.com',
            'password' => 'bram12345',
            'password_confirmation' => 'bram12345',
            'role' => 'trainer',
            'specialization' => 'Hypertrophy',
        ])->assertStatus(201);
        $bramToken = $bramReg->json('token');

        // 3a. Add unassigned Raka
        $this->withToken($bramToken)->postJson('/api/trainer/clients', [
            'email' => 'raka@example.com',
        ])->assertStatus(200);

        // 3b. Another trainer cannot hijack Raka
        $this->app['auth']->forgetGuards();
        $coach2Reg = $this->postJson('/api/register', [
            'name' => 'Coach Jahil',
            'email' => 'coach2@example.com',
            'password' => 'coach12345',
            'password_confirmation' => 'coach12345',
            'role' => 'trainer',
        ])->assertStatus(201);
        $coach2Token = $coach2Reg->json('token');

        $this->withToken($coach2Token)->postJson('/api/trainer/clients', [
            'email' => 'raka@example.com',
        ])->assertStatus(422);

        // 3c. Bram cannot peek at Dina (not his client)
        $this->app['auth']->forgetGuards();
        $dinaId = $dinaReg->json('user.id');
        $this->withToken($bramToken)->getJson("/api/trainer/clients/{$dinaId}/progress")->assertStatus(403);

        // 3d. Bram overrides Raka's today session
        $todayStr = Carbon::today()->toDateString();
        $this->withToken($bramToken)->patchJson("/api/trainer/clients/{$rakaId}/daily-sessions/{$todayStr}", [
            'status' => 'rest',
            'trainer_note' => 'Istirahat dulu untuk pemulihan bahu.',
        ])->assertStatus(200);

        // 3e. Raka cannot overwrite Bram's override -> 409
        $this->app['auth']->forgetGuards();
        $this->withToken($rakaToken)->patchJson("/api/daily-sessions/{$rakaDailySessionId}/status", [
            'status' => 'done',
        ])->assertStatus(409);

        // 3f. Edge case: invalid calendar date 2026-99-99 on overrideDailySession must return 422!
        $this->app['auth']->forgetGuards();
        $this->withToken($bramToken)->patchJson("/api/trainer/clients/{$rakaId}/daily-sessions/2026-99-99", [
            'status' => 'rest',
            'trainer_note' => 'Test tanggal aneh',
        ])->assertStatus(422);

        // =====================================================================
        // CUSTOMER 4: TONO (Security / Edge-Case Tester)
        // =====================================================================
        $this->app['auth']->forgetGuards();
        // 4a. Cannot self-register as admin
        $this->postJson('/api/register', [
            'name' => 'Tono Hacker',
            'email' => 'tono@example.com',
            'password' => 'tono12345',
            'password_confirmation' => 'tono12345',
            'role' => 'admin',
        ])->assertStatus(422);

        // 4b. Cannot set client as trainer_id
        $this->postJson('/api/register', [
            'name' => 'Tono',
            'email' => 'tono@example.com',
            'password' => 'tono12345',
            'password_confirmation' => 'tono12345',
            'role' => 'client',
            'trainer_id' => $rakaId,
        ])->assertStatus(422);

        // Register Tono normally
        $tonoReg = $this->postJson('/api/register', [
            'name' => 'Tono Tester',
            'email' => 'tono@example.com',
            'password' => 'tono12345',
            'password_confirmation' => 'tono12345',
            'role' => 'client',
        ])->assertStatus(201);
        $tonoToken = $tonoReg->json('token');

        // 4c. Check GET /api/categories/{id} does NOT leak Raka's logs or Dina's custom exercise
        $catShow = $this->withToken($tonoToken)->getJson("/api/categories/{$cat->id}")->assertStatus(200);
        $exList = $catShow->json('data.exercises');
        $this->assertCount(1, $exList, 'Tono should only see official exercise, not Dina custom exercise');
        $this->assertCount(0, $exList[0]['workout_logs'], 'Tono should NOT see Raka workout logs');

        // 4d. Tono cannot attach logs to Raka's daily_session_id
        $this->withToken($tonoToken)->postJson('/api/workout-logs', [
            'daily_session_id' => $rakaDailySessionId,
            'logs' => [
                ['exercise_id' => $exercise->id, 'set_number' => 1, 'weight' => 100, 'reps' => 5],
            ],
        ])->assertStatus(403);

        // 4e. Tono cannot view Raka's daily session
        $this->withToken($tonoToken)->getJson("/api/daily-sessions/{$rakaDailySessionId}")->assertStatus(403);

        // 4f. Tono cannot edit/delete Dina's custom exercise or Dina's fact
        $this->withToken($tonoToken)->patchJson("/api/my-exercises/{$dinaCustomExId}", ['name' => 'Hacked'])->assertStatus(403);
        $this->withToken($tonoToken)->deleteJson("/api/my-exercises/{$dinaCustomExId}")->assertStatus(403);
        $this->withToken($tonoToken)->deleteJson("/api/facts/{$dinaFactId}")->assertStatus(403);

        // 4g. Tono cannot submit javascript: URL in fact source
        $this->withToken($tonoToken)->postJson('/api/facts', [
            'title' => 'Fakta dengan link berbahaya untuk pengujian',
            'summary' => 'Ringkasan panjang minimal dua puluh karakter untuk test.',
            'body' => 'Isi fakta yang cukup panjang minimal empat puluh karakter untuk melewati validasi panjang.',
            'category' => 'myth',
            'practical_takeaway' => 'Jangan klik link aneh dari sumber tidak jelas.',
            'evidence_level' => 'limited',
            'sources' => [
                ['title' => 'Bad Link', 'doi_or_url' => 'javascript:alert(1)'],
            ],
        ])->assertStatus(422);

        // =====================================================================
        // CUSTOMER 5: SINTA (Guest / Unauthenticated Visitor)
        // =====================================================================
        $this->app['auth']->guard('sanctum')->forgetUser();
        $this->app['auth']->forgetGuards();
        $this->withoutToken();

        // 5a. Public trainers directory should NOT expose email or phone
        $trainersRes = $this->getJson('/api/trainers')->assertStatus(200);
        $firstTrainer = $trainersRes->json('data.0');
        $this->assertArrayNotHasKey('email', $firstTrainer);
        $this->assertArrayNotHasKey('phone', $firstTrainer);

        // 5b. Pending fact must NOT appear to guest
        $factsRes = $this->getJson('/api/facts')->assertStatus(200);
        $this->assertCount(0, $factsRes->json('data'));
        $guestFactRes = $this->getJson("/api/facts/{$dinaFactSlug}");
        $this->assertTrue(in_array($guestFactRes->status(), [403, 404], true));

        // 5c. Protected endpoints return 401
        $this->getJson('/api/profile')->assertStatus(401);
        $this->getJson('/api/exercises')->assertStatus(401);
        $this->postJson('/api/facts', [])->assertStatus(401);
    }
}
