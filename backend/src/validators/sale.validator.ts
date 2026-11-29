import { z } from 'zod';
import { dateRangeQuery, id } from './common';

export const saleIdParams = z.object({ saleId: id });

export const createSaleBody = z.object({
    items: z
        .array(
            z.object({
                menuItemId: id,
                quantity: z.number().int().min(1).max(1000),
            })
        )
        .min(1)
        .max(100),
    idempotencyKey: z
        .string()
        .trim()
        .min(8)
        .max(64)
        .regex(/^[A-Za-z0-9_-]+$/, 'Only letters, digits, dashes and underscores are allowed')
        .optional(),
});

export const listSalesQuery = dateRangeQuery.and(
    z.object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(20),
    })
);

export type CreateSaleInput = z.infer<typeof createSaleBody>;
export type ListSalesFilter = z.infer<typeof listSalesQuery>;
