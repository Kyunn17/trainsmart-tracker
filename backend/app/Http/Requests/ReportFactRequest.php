<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ReportFactRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'fact_critique_id' => ['nullable', 'integer', 'exists:fact_critiques,id'],
            'reason' => ['required', 'in:inaccurate,misleading_source,medical_claim,promotion,abusive,other'],
            'details' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'reason.required' => 'Alasan laporan wajib dipilih.',
            'reason.in' => 'Alasan laporan tidak valid.',
        ];
    }
}
