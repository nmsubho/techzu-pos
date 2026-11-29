import { z } from 'zod';

export const id = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);

export const money = z
    .number()
    .nonnegative()
    .max(9_999_999_999)
    .refine((value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6, {
        message: 'Must have at most 2 decimal places',
    });

export const booleanQuery = z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional();

export const dateRangeQuery = z
    .object({
        from: z.iso.date().optional(),
        to: z.iso.date().optional(),
    })
    .refine((range) => !range.from || !range.to || range.from <= range.to, {
        message: '`from` must be on or before `to`',
        path: ['from'],
    });
