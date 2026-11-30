<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class VoteFactRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'value' => ['required', 'in:helpful,not_helpful'],
        ];
    }
}
