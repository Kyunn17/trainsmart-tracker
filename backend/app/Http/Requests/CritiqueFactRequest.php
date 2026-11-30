<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CritiqueFactRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'body' => ['required', 'string', 'min:20', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'body.required' => 'Isi kritik wajib diisi.',
            'body.min' => 'Kritik minimal 20 karakter agar bersifat konstruktif.',
            'body.max' => 'Kritik maksimal 1000 karakter.',
        ];
    }
}
