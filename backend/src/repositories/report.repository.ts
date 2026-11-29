import { QueryTypes } from 'sequelize';
import sequelize from '../db/sequelize';
import { RepoOptions } from './helpers';
import { RevenueFilter, TopItemsFilter } from '../validators/report.validator';

export interface OutletRevenue {
    outletId: number;
    outletCode: string;
    outletName: string;
    saleCount: number;
    itemsSold: number;
    totalRevenue: number;
    averageTicket: number;
}

export interface TopItemRow {
    outletId: number;
    outletCode: string;
    outletName: string;
    rank: number;
    menuItemId: number;
    name: string;
    quantitySold: number;
    revenue: number;
}

const salesJoinConditions = (filter: { from?: string; to?: string }, values: unknown[]) => {
    const conditions: string[] = [];
    if (filter.from) {
        values.push(filter.from);
        conditions.push(`s.created_at >= $${values.length}::date`);
    }
    if (filter.to) {
        values.push(filter.to);
        conditions.push(`s.created_at < $${values.length}::date + INTERVAL '1 day'`);
    }
    return conditions.length ? ` AND ${conditions.join(' AND ')}` : '';
};

const outletCondition = (outletId: number | undefined, values: unknown[]) => {
    if (!outletId) return '';
    values.push(outletId);
    return `WHERE o.id = $${values.length}`;
};

export const revenueByOutlet = async (
    filter: RevenueFilter,
    options: RepoOptions = {}
): Promise<OutletRevenue[]> => {
    const values: unknown[] = [];
    const salesFilter = salesJoinConditions(filter, values);
    const where = outletCondition(filter.outletId, values);

    return sequelize.query<OutletRevenue>(
        `SELECT o.id AS "outletId", o.code AS "outletCode", o.name AS "outletName",
            COUNT(s.id)::int AS "saleCount",
            COALESCE(SUM(s.item_count), 0)::int AS "itemsSold",
            COALESCE(SUM(s.total_amount), 0)::numeric(14, 2) AS "totalRevenue",
            COALESCE(ROUND(AVG(s.total_amount), 2), 0)::numeric(14, 2) AS "averageTicket"
         FROM outlets o
         LEFT JOIN sales s ON s.outlet_id = o.id${salesFilter}
         ${where}
         GROUP BY o.id
         ORDER BY "totalRevenue" DESC, o.name`,
        { bind: values, type: QueryTypes.SELECT, ...options }
    );
};

export const topItemsByOutlet = async (
    filter: TopItemsFilter,
    options: RepoOptions = {}
): Promise<TopItemRow[]> => {
    const values: unknown[] = [];
    const salesFilter = salesJoinConditions(filter, values);
    const where = outletCondition(filter.outletId, values);
    values.push(filter.limit);
    const limitIndex = values.length;

    return sequelize.query<TopItemRow>(
        `WITH totals AS (
            SELECT si.outlet_id, si.menu_item_id,
                SUM(si.quantity)::int AS quantity_sold,
                SUM(si.line_total)::numeric(14, 2) AS revenue
            FROM sale_items si
            JOIN sales s ON s.id = si.sale_id${salesFilter}
            GROUP BY si.outlet_id, si.menu_item_id
         ),
         ranked AS (
            SELECT t.*, ROW_NUMBER() OVER (
                PARTITION BY t.outlet_id ORDER BY t.quantity_sold DESC, t.revenue DESC, t.menu_item_id
            )::int AS rank
            FROM totals t
         )
         SELECT o.id AS "outletId", o.code AS "outletCode", o.name AS "outletName",
            r.rank, r.menu_item_id AS "menuItemId", m.name,
            r.quantity_sold AS "quantitySold", r.revenue
         FROM outlets o
         JOIN ranked r ON r.outlet_id = o.id AND r.rank <= $${limitIndex}
         JOIN menu_items m ON m.id = r.menu_item_id
         ${where}
         ORDER BY o.name, r.rank`,
        { bind: values, type: QueryTypes.SELECT, ...options }
    );
};
