<?php

namespace App\Http\Requests;

use App\Models\Fact;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreFactRequest extends FormRequest
{
    public const MAX_SUBMISSIONS_PER_DAY = 3;

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        $maxYear = (int) date('Y') + 1;

        return [
            'title' => ['required', 'string', 'min:10', 'max:255'],
            'summary' => ['required', 'string', 'min:20', 'max:400'],
            'body' => ['required', 'string', 'min:40', 'max:10000'],
            'category' => ['required', 'in:training,nutrition,recovery,myth'],
            'practical_takeaway' => ['required', 'string', 'min:10', 'max:2000'],
            'evidence_level' => ['required', 'in:strong,moderate,limited'],
            'sources' => ['required', 'array', 'min:1', 'max:5'],
            'sources.*.title' => ['required', 'string', 'min:3', 'max:255'],
            'sources.*.authors' => ['nullable', 'string', 'max:255'],
            'sources.*.year' => ['nullable', 'integer', 'min:1950', "max:{$maxYear}"],
            'sources.*.journal' => ['nullable', 'string', 'max:255'],
            'sources.*.doi_or_url' => [
                'required',
                'string',
                'max:500',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (!self::isValidDoiOrUrl((string) $value)) {
                        $fail('Sumber harus berupa URL (https://...) atau DOI yang valid (contoh: 10.1007/s40279-016-0543-8).');
                    }
                },
            ],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $user = $this->user();
            if (!$user || $user->role === 'admin') {
                return;
            }

            $recentCount = Fact::withTrashed()
                ->where('author_id', $user->id)
                ->where('created_at', '>=', now()->subDay())
                ->count();

            if ($recentCount >= self::MAX_SUBMISSIONS_PER_DAY) {
                $validator->errors()->add(
                    'title',
                    'Batas pengajuan harian tercapai (maksimal ' . self::MAX_SUBMISSIONS_PER_DAY . ' fakta per 24 jam).'
                );
            }
        });
    }

    public static function isValidDoiOrUrl(string $value): bool
    {
        $trimmed = trim($value);
        if ($trimmed === '') {
            return false;
        }

        if (filter_var($trimmed, FILTER_VALIDATE_URL)) {
            $scheme = strtolower((string) parse_url($trimmed, PHP_URL_SCHEME));
            return in_array($scheme, ['http', 'https'], true);
        }

        return (bool) preg_match('/^10\.\d{4,9}\/[-._;()\/:A-Za-z0-9]+$/', $trimmed);
    }

    public function messages(): array
    {
        return [
            'title.required' => 'Judul fakta wajib diisi.',
            'title.min' => 'Judul fakta minimal 10 karakter.',
            'summary.required' => 'Ringkasan 1–2 kalimat wajib diisi.',
            'summary.min' => 'Ringkasan minimal 20 karakter.',
            'body.required' => 'Penjelasan lengkap wajib diisi.',
            'body.min' => 'Penjelasan lengkap minimal 40 karakter.',
            'category.required' => 'Kategori wajib dipilih.',
            'category.in' => 'Kategori tidak valid.',
            'practical_takeaway.required' => 'Saran praktis wajib diisi.',
            'evidence_level.required' => 'Perkiraan tingkat bukti wajib dipilih.',
            'sources.required' => 'Minimal 1 sumber ilmiah wajib dilampirkan.',
            'sources.min' => 'Minimal 1 sumber ilmiah wajib dilampirkan.',
            'sources.*.title.required' => 'Judul sumber/penelitian wajib diisi.',
            'sources.*.doi_or_url.required' => 'DOI atau URL sumber wajib diisi.',
        ];
    }
}
