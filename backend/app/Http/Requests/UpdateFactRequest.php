<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateFactRequest extends FormRequest
{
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
                    if (!StoreFactRequest::isValidDoiOrUrl((string) $value)) {
                        $fail('Sumber harus berupa URL (https://...) atau DOI yang valid.');
                    }
                },
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'sources.required' => 'Minimal 1 sumber ilmiah wajib dilampirkan.',
            'sources.min' => 'Minimal 1 sumber ilmiah wajib dilampirkan.',
            'sources.*.title.required' => 'Judul sumber/penelitian wajib diisi.',
            'sources.*.doi_or_url.required' => 'DOI atau URL sumber wajib diisi.',
        ];
    }
}
