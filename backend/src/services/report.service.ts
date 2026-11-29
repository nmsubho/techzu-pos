import * as outletRepository from '../repositories/outlet.repository';
import * as reportRepository from '../repositories/report.repository';
import { RevenueFilter, TopItemsFilter } from '../validators/report.validator';

export const getRevenueByOutlet = async (filter: RevenueFilter) => {
    const outlets = await reportRepository.revenueByOutlet(filter);
    const totalCents = outlets.reduce((sum, row) => sum + Math.round(row.totalRevenue * 100), 0);
    return {
        data: outlets,
        meta: {
            from: filter.from ?? null,
            to: filter.to ?? null,
            totalRevenue: totalCents / 100,
            saleCount: outlets.reduce((sum, row) => sum + row.saleCount, 0),
        },
    };
};

export const getTopItemsByOutlet = async (filter: TopItemsFilter) => {
    const [rows, outlets] = await Promise.all([
        reportRepository.topItemsByOutlet(filter),
        outletRepository.findAll(),
    ]);

    const data = outlets
        .filter((outlet) => !filter.outletId || outlet.id === filter.outletId)
        .map((outlet) => ({
            outletId: outlet.id,
            outletCode: outlet.code,
            outletName: outlet.name,
            items: rows
                .filter((row) => row.outletId === outlet.id)
                .map(({ rank, menuItemId, name, quantitySold, revenue }) => ({
                    rank,
                    menuItemId,
                    name,
                    quantitySold,
                    revenue,
                })),
        }));

    return {
        data,
        meta: { from: filter.from ?? null, to: filter.to ?? null, limit: filter.limit },
    };
};
