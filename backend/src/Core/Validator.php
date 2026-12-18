<?php
declare(strict_types=1);

namespace App\Core;

final class Validator
{
    public static function validate(array $data, array $rules): array
    {
        $errors = [];
        $clean = [];

        foreach ($rules as $field => $ruleString) {
            $ruleList = explode('|', $ruleString);
            $raw = $data[$field] ?? null;
            $required = in_array('required', $ruleList, true);
            $isNullable = in_array('nullable', $ruleList, true);
            $value = is_string($raw) ? trim($raw) : $raw;

            if ($value === null || $value === '') {
                if ($required) {
                    $errors[$field] = 'Este campo es obligatorio.';
                } elseif (!$isNullable) {
                    $clean[$field] = null;
                }
                continue;
            }

            foreach ($ruleList as $rule) {
                [$name, $arg] = array_pad(explode(':', $rule, 2), 2, null);
                switch ($name) {
                    case 'required':
                    case 'nullable':
                    case 'string':
                        if ($name === 'string' && !is_string($value)) {
                            $errors[$field] = 'Debe ser texto.';
                        }
                        break;
                    case 'email':
                        if (!filter_var($value, FILTER_VALIDATE_EMAIL)) {
                            $errors[$field] = 'Ingresa un correo válido.';
                        }
                        break;
                    case 'int':
                        if (filter_var($value, FILTER_VALIDATE_INT) === false) {
                            $errors[$field] = 'Debe ser un número entero.';
                        } else {
                            $value = (int) $value;
                        }
                        break;
                    case 'numeric':
                        if (!is_numeric($value)) {
                            $errors[$field] = 'Debe ser un número.';
                        } else {
                            $value = (float) $value;
                        }
                        break;
                    case 'min':
                        if (is_numeric($value)) {
                            if ((float) $value < (float) $arg) {
                                $errors[$field] = 'El valor mínimo es ' . $arg . '.';
                            }
                        } elseif (mb_strlen((string) $value) < (int) $arg) {
                            $errors[$field] = 'Debe tener al menos ' . $arg . ' caracteres.';
                        }
                        break;
                    case 'max':
                        if (is_numeric($value)) {
                            if ((float) $value > (float) $arg) {
                                $errors[$field] = 'El valor máximo es ' . $arg . '.';
                            }
                        } elseif (mb_strlen((string) $value) > (int) $arg) {
                            $errors[$field] = 'Debe tener como máximo ' . $arg . ' caracteres.';
                        }
                        break;
                    case 'in':
                        $allowed = explode(',', (string) $arg);
                        if (!in_array((string) $value, $allowed, true)) {
                            $errors[$field] = 'Opción no válida.';
                        }
                        break;
                    case 'date':
                        $dt = \DateTime::createFromFormat('Y-m-d', (string) $value);
                        if (!$dt || $dt->format('Y-m-d') !== (string) $value) {
                            $errors[$field] = 'Usa una fecha válida (AAAA-MM-DD).';
                        }
                        break;
                    case 'datetime':
                        $value = str_replace('T', ' ', (string) $value);
                        $dt = \DateTime::createFromFormat('Y-m-d H:i:s', $value)
                            ?: \DateTime::createFromFormat('Y-m-d H:i', $value);
                        if (!$dt) {
                            $errors[$field] = 'Usa una fecha y hora válidas.';
                        } else {
                            $value = $dt->format('Y-m-d H:i:s');
                        }
                        break;
                    case 'password':
                        if (!is_string($value) || strlen($value) < 8
                            || !preg_match('/[A-Za-z]/', $value)
                            || !preg_match('/\d/', $value)) {
                            $errors[$field] = 'La contraseña debe tener al menos 8 caracteres, una letra y un número.';
                        }
                        break;
                }
            }
            $clean[$field] = $value;
        }

        if ($errors !== []) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'Revisa los campos marcados.', $errors);
        }
        return $clean;
    }

    public static function int(mixed $value, int $min, int $max, string $message = 'Valor no válido.'): int
    {
        $int = filter_var($value, FILTER_VALIDATE_INT);
        if ($int === false || $int < $min || $int > $max) {
            throw new ApiException(422, 'VALIDATION_ERROR', $message);
        }
        return (int) $int;
    }
}
