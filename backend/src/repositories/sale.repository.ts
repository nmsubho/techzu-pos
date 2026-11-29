import { Op, Transaction, WhereOptions } from 'sequelize';
import { Outlet, OutletReceiptCounter, Sale as SaleModel, SaleItem } from '../models';
import { ListSalesFilter } from '../validators/sale.validator';
import { RepoOptions } from './helpers';

export interface SaleLine {
    menuItemId: number;
    itemName: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
}

export interface Sale {
    id: number;
    outletId: number;
    outletCode: string;
    outletName: string;
    receiptNumber: number;
    receiptCode: string;
    idempotencyKey: string | null;
    itemCount: number;
    totalAmount: number;
    createdAt: Date;
    items?: SaleLine[];
}

export interface NewSale {
    outletId: number;
    receiptNumber: number;
    receiptCode: string;
    idempotencyKey: string | null;
    itemCount: number;
    totalAmount: number;
}

const outletInclude = { model: Outlet, as: 'outlet', attributes: ['code', 'name'], required: true };

const toSale = (row: SaleModel): Sale => ({
    id: row.id,
    outletId: row.outletId,
    outletCode: row.outlet!.code,
    outletName: row.outlet!.name,
    receiptNumber: row.receiptNumber,
    receiptCode: row.receiptCode,
    idempotencyKey: row.idempotencyKey,
    itemCount: row.itemCount,
    totalAmount: row.totalAmount,
    createdAt: row.createdAt,
    items: row.items?.map((item) => ({
        menuItemId: item.menuItemId,
        itemName: item.itemName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
    })),
});

const dateRange = (filter: { from?: string; to?: string }): WhereOptions<SaleModel> => {
    const range: Record<symbol, Date> = {};
    if (filter.from) range[Op.gte] = new Date(`${filter.from}T00:00:00.000Z`);
    if (filter.to) {
        const end = new Date(`${filter.to}T00:00:00.000Z`);
        end.setUTCDate(end.getUTCDate() + 1);
        range[Op.lt] = end;
    }
    return Object.getOwnPropertySymbols(range).length ? { createdAt: range } : {};
};

export const nextReceiptNumber = async (
    outletId: number,
    transaction: Transaction
): Promise<number> => {
    await OutletReceiptCounter.findOrCreate({
        where: { outletId },
        defaults: { outletId, lastNumber: 0 },
        transaction,
    });
    const counter = await OutletReceiptCounter.findByPk(outletId, {
        lock: transaction.LOCK.UPDATE,
        transaction,
    });
    counter!.lastNumber += 1;
    await counter!.save({ transaction });
    return counter!.lastNumber;
};

export const insertSale = async (sale: NewSale, transaction: Transaction): Promise<number> => {
    const created = await SaleModel.create(sale, { transaction });
    return created.id;
};

export const insertItems = async (
    saleId: number,
    outletId: number,
    lines: SaleLine[],
    transaction: Transaction
) => {
    await SaleItem.bulkCreate(
        lines.map((line) => ({
            saleId,
            outletId,
            menuItemId: line.menuItemId,
            itemName: line.itemName,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            lineTotal: line.lineTotal,
        })),
        { transaction }
    );
};

export const findById = async (saleId: number, options: RepoOptions = {}): Promise<Sale | null> => {
    const row = await SaleModel.findByPk(saleId, {
        include: [outletInclude, { model: SaleItem, as: 'items' }],
        order: [[{ model: SaleItem, as: 'items' }, 'id', 'ASC']],
        ...options,
    });
    return row ? toSale(row) : null;
};

export const findIdByIdempotencyKey = async (
    outletId: number,
    idempotencyKey: string,
    options: RepoOptions = {}
): Promise<number | null> => {
    const row = await SaleModel.findOne({
        where: { outletId, idempotencyKey },
        attributes: ['id'],
        ...options,
    });
    return row?.id ?? null;
};

export const findByOutlet = async (
    outletId: number,
    filter: ListSalesFilter,
    options: RepoOptions = {}
): Promise<{ rows: Sale[]; total: number }> => {
    const { rows, count } = await SaleModel.findAndCountAll({
        where: { outletId, ...dateRange(filter) },
        include: [outletInclude],
        order: [
            ['createdAt', 'DESC'],
            ['id', 'DESC'],
        ],
        limit: filter.limit,
        offset: (filter.page - 1) * filter.limit,
        ...options,
    });
    return { rows: rows.map(toSale), total: count };
};
