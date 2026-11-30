<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('facts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('author_id')->constrained('users')->cascadeOnDelete();
            $table->string('title');
            $table->string('slug')->unique();
            $table->string('summary', 400);
            $table->text('body');
            $table->enum('category', ['training', 'nutrition', 'recovery', 'myth']);
            $table->text('practical_takeaway');
            $table->enum('evidence_level', ['strong', 'moderate', 'limited'])->default('moderate');
            $table->enum('status', ['pending', 'approved', 'rejected', 'archived'])->default('pending');
            $table->text('rejection_reason')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->boolean('is_flagged')->default(false);
            $table->string('flagged_reason')->nullable();
            $table->timestamp('flagged_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'published_at']);
            $table->index(['category', 'status']);
            $table->index('is_flagged');
        });

        Schema::create('fact_sources', function (Blueprint $table) {
            $table->id();
            $table->foreignId('fact_id')->constrained('facts')->cascadeOnDelete();
            $table->string('title');
            $table->string('authors')->nullable();
            $table->unsignedSmallInteger('year')->nullable();
            $table->string('journal')->nullable();
            $table->string('doi_or_url')->nullable();
            $table->timestamps();
        });

        Schema::create('fact_votes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('fact_id')->constrained('facts')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->enum('value', ['helpful', 'not_helpful']);
            $table->timestamps();

            $table->unique(['fact_id', 'user_id']);
        });

        Schema::create('fact_critiques', function (Blueprint $table) {
            $table->id();
            $table->foreignId('fact_id')->constrained('facts')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->text('body');
            $table->boolean('is_hidden')->default(false);
            $table->foreignId('hidden_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('hidden_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['fact_id', 'user_id']);
        });

        Schema::create('fact_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reporter_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('fact_id')->constrained('facts')->cascadeOnDelete();
            $table->foreignId('fact_critique_id')->nullable()->constrained('fact_critiques')->cascadeOnDelete();
            $table->enum('reason', ['inaccurate', 'misleading_source', 'medical_claim', 'promotion', 'abusive', 'other']);
            $table->text('details')->nullable();
            $table->enum('status', ['pending', 'reviewed', 'dismissed'])->default('pending');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fact_reports');
        Schema::dropIfExists('fact_critiques');
        Schema::dropIfExists('fact_votes');
        Schema::dropIfExists('fact_sources');
        Schema::dropIfExists('facts');
    }
};
