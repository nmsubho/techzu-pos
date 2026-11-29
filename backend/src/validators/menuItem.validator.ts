import { z } from 'zod';
import { booleanQuery, id, money } from './common';

export const menuItemIdParams = z.object({ menuItemId: id });

export const createMenuItemBody = z.object({
    sku: z
        .string()
        .trim()
        .toUpperCase()
        .min(2)
        .max(40)
        .regex(/^[A-Z0-9-]+$/, 'Only letters, digits and dashes are allowed'),
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(1000).nullish(),
    category: z.string().trim().min(1).max(60).nullish(),
    basePrice: money,
    isActive: z.boolean().optional(),
});

export const updateMenuItemBody = createMenuItemBody
    .partial()
    .refine((body) => Object.keys(body).length > 0, { message: 'Provide at least one field' });

export const listMenuItemsQuery = z.object({
    search: z.string().trim().max(120).optional(),
    category: z.string().trim().max(60).optional(),
    isActive: booleanQuery,
});

export type CreateMenuItemInput = z.infer<typeof createMenuItemBody>;
export type UpdateMenuItemInput = z.infer<typeof updateMenuItemBody>;
export type ListMenuItemsFilter = z.infer<typeof listMenuItemsQuery>;
