import { z } from 'zod';
import { id } from './common';

export const inventoryItemParams = z.object({ outletId: id, menuItemId: id });

export const adjustInventoryBody = z
    .object({
        quantityChange: z
            .number()
            .int()
            .min(-1_000_000)
            .max(1_000_000)
            .refine((value) => value !== 0, { message: 'Must not be zero' }),
        reason: z.enum(['RESTOCK', 'ADJUSTMENT']),
        note: z.string().trim().max(500).nullish(),
    })
    .refine((body) => body.reason !== 'RESTOCK' || body.quantityChange > 0, {
        message: 'Restock quantity must be positive',
        path: ['quantityChange'],
    });

export const movementsQuery = z.object({
    menuItemId: id.optional(),
    limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type AdjustInventoryInput = z.infer<typeof adjustInventoryBody>;
export type MovementsFilter = z.infer<typeof movementsQuery>;
