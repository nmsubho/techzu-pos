import { z } from 'zod';
import { dateRangeQuery, id } from './common';

export const revenueQuery = dateRangeQuery.and(z.object({ outletId: id.optional() }));

export const topItemsQuery = dateRangeQuery.and(
    z.object({
        outletId: id.optional(),
        limit: z.coerce.number().int().min(1).max(20).default(5),
    })
);

export type RevenueFilter = z.infer<typeof revenueQuery>;
export type TopItemsFilter = z.infer<typeof topItemsQuery>;
