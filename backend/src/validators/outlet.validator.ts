import { z } from 'zod';
import { booleanQuery, id, money } from './common';

const code = z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(20)
    .regex(/^[A-Z0-9-]+$/, 'Only letters, digits and dashes are allowed');

export const outletIdParams = z.object({ outletId: id });

export const createOutletBody = z.object({
    code,
    name: z.string().trim().min(1).max(120),
    address: z.string().trim().max(500).nullish(),
    isActive: z.boolean().optional(),
});

export const updateOutletBody = createOutletBody
    .partial()
    .refine((body) => Object.keys(body).length > 0, { message: 'Provide at least one field' });

export const outletMenuQuery = z.object({
    includeUnavailable: booleanQuery,
});

export const assignmentParams = z.object({ outletId: id, menuItemId: id });

export const assignmentBody = z.object({
    priceOverride: money.nullish(),
    isAvailable: z.boolean().optional(),
});

export type CreateOutletInput = z.infer<typeof createOutletBody>;
export type UpdateOutletInput = z.infer<typeof updateOutletBody>;
export type AssignmentInput = z.infer<typeof assignmentBody>;
