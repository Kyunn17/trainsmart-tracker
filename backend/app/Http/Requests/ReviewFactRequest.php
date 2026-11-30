<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ReviewFactRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'admin';
    }

    public function rules(): array
    {
        return [
            'action' => ['required', 'in:approve,reject,archive,dismiss_flag'],
            'evidence_level' => ['nullable', 'in:strong,moderate,limited'],
            'rejection_reason' => ['required_if:action,reject', 'nullable', 'string', 'min:10', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'action.required' => 'Tindakan moderasi wajib dipilih.',
            'action.in' => 'Tindakan moderasi tidak valid.',
            'rejection_reason.required_if' => 'Alasan penolakan wajib diisi agar penulis tahu apa yang perlu diperbaiki.',
            'rejection_reason.min' => 'Alasan penolakan minimal 10 karakter.',
        ];
    }
}
