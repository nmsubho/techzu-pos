import httpStatus from 'http-status';
import { withTransaction } from '../db/sequelize';
import ApiError from '../errors/ApiError';
import { pgErrorOf } from '../errors/pgError';
import * as inventoryRepository from '../repositories/inventory.repository';
import * as outletRepository from '../repositories/outlet.repository';
import * as saleRepository from '../repositories/sale.repository';
import { CreateSaleInput, ListSalesFilter } from '../validators/sale.validator';

const IDEMPOTENCY_CONSTRAINT = 'sales_outlet_idempotency_key';

const toCents = (amount: number) => Math.round(amount * 100);

export const formatReceiptCode = (outletCode: string, receiptNumber: number) =>
    `${outletCode}-${String(receiptNumber).padStart(6, '0')}`;

const mergeLines = (items: CreateSaleInput['items']) => {
    const quantities = new Map<number, number>();
    for (const item of items) {
        quantities.set(item.menuItemId, (quantities.get(item.menuItemId) ?? 0) + item.quantity);
    }
    return [...quantities.entries()]
        .map(([menuItemId, quantity]) => ({ menuItemId, quantity }))
        .sort((a, b) => a.menuItemId - b.menuItemId);
};

const loadSale = async (saleId: number) => {
    const sale = await saleRepository.findById(saleId);
    if (!sale) throw new ApiError(httpStatus.NOT_FOUND, `Sale ${saleId} not found`);
    return sale;
};

const replayIfExists = async (outletId: number, idempotencyKey?: string) => {
    if (!idempotencyKey) return null;
    const saleId = await saleRepository.findIdByIdempotencyKey(outletId, idempotencyKey);
    return saleId ? loadSale(saleId) : null;
};

const processSale = (outletId: number, input: CreateSaleInput) =>
    withTransaction(async (transaction) => {
        const outlet = await outletRepository.findById(outletId, { transaction });
        if (!outlet) throw new ApiError(httpStatus.NOT_FOUND, `Outlet ${outletId} not found`);
        if (!outlet.isActive) {
            throw new ApiError(httpStatus.CONFLICT, `Outlet ${outlet.code} is not active`);
        }

        const requested = mergeLines(input.items);
        const locked = await inventoryRepository.lockForSale(
            outletId,
            requested.map((line) => line.menuItemId),
            transaction
        );
        const stockById = new Map(locked.map((row) => [row.menuItemId, row]));

        const problems = requested.flatMap((line) => {
            const stock = stockById.get(line.menuItemId);
            if (!stock) {
                return [{ menuItemId: line.menuItemId, reason: 'NOT_ASSIGNED' }];
            }
            if (!stock.isAvailable || !stock.isActive) {
                return [{ menuItemId: line.menuItemId, name: stock.name, reason: 'UNAVAILABLE' }];
            }
            if (stock.quantity < line.quantity) {
                return [
                    {
                        menuItemId: line.menuItemId,
                        name: stock.name,
                        reason: 'INSUFFICIENT_STOCK',
                        requested: line.quantity,
                        available: stock.quantity,
                    },
                ];
            }
            return [];
        });

        if (problems.length > 0) {
            const notAssigned = problems.every((problem) => problem.reason === 'NOT_ASSIGNED');
            throw new ApiError(
                notAssigned ? httpStatus.UNPROCESSABLE_ENTITY : httpStatus.CONFLICT,
                notAssigned
                    ? 'Some items are not sold at this outlet'
                    : 'Sale cannot be fulfilled with current stock',
                problems
            );
        }

        const remaining = await inventoryRepository.deductMany(outletId, requested, transaction);
        const remainingById = new Map(remaining.map((row) => [row.menuItemId, row.quantity]));

        const receiptNumber = await saleRepository.nextReceiptNumber(outletId, transaction);

        const lines = requested.map((line) => {
            const stock = stockById.get(line.menuItemId)!;
            const lineCents = toCents(stock.price) * line.quantity;
            return {
                menuItemId: line.menuItemId,
                itemName: stock.name,
                quantity: line.quantity,
                unitPrice: stock.price,
                lineTotal: lineCents / 100,
                lineCents,
            };
        });
        const totalCents = lines.reduce((sum, line) => sum + line.lineCents, 0);

        const saleId = await saleRepository.insertSale(
            {
                outletId,
                receiptNumber,
                receiptCode: formatReceiptCode(outlet.code, receiptNumber),
                idempotencyKey: input.idempotencyKey ?? null,
                itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
                totalAmount: totalCents / 100,
            },
            transaction
        );

        await saleRepository.insertItems(saleId, outletId, lines, transaction);
        await inventoryRepository.recordMovements(
            lines.map((line) => ({
                outletId,
                menuItemId: line.menuItemId,
                quantityChange: -line.quantity,
                quantityAfter: remainingById.get(line.menuItemId)!,
                reason: 'SALE' as const,
                saleId,
            })),
            transaction
        );

        return (await saleRepository.findById(saleId, { transaction }))!;
    });

export const createSale = async (outletId: number, input: CreateSaleInput) => {
    const existing = await replayIfExists(outletId, input.idempotencyKey);
    if (existing) return { sale: existing, replayed: true };

    try {
        return { sale: await processSale(outletId, input), replayed: false };
    } catch (error) {
        if (pgErrorOf(error)?.constraint === IDEMPOTENCY_CONSTRAINT) {
            const sale = await replayIfExists(outletId, input.idempotencyKey);
            if (sale) return { sale, replayed: true };
        }
        throw error;
    }
};

export const getSale = loadSale;

export const listOutletSales = async (outletId: number, filter: ListSalesFilter) => {
    const outlet = await outletRepository.findById(outletId);
    if (!outlet) throw new ApiError(httpStatus.NOT_FOUND, `Outlet ${outletId} not found`);
    const { rows, total } = await saleRepository.findByOutlet(outletId, filter);
    return {
        data: rows,
        meta: {
            page: filter.page,
            limit: filter.limit,
            total,
            totalPages: Math.ceil(total / filter.limit),
        },
    };
};
