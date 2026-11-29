import { Op, Transaction } from 'sequelize';
import sequelize from '../db/sequelize';
import { Inventory, InventoryMovement, MenuItem, OutletMenuItem } from '../models';
import { MovementReason } from '../models/inventoryMovement.model';
import { MovementsFilter } from '../validators/inventory.validator';
import { RepoOptions } from './helpers';

export type { MovementReason };

export interface InventoryItem {
    outletId: number;
    menuItemId: number;
    sku: string;
    name: string;
    category: string | null;
    quantity: number;
    isAvailable: boolean;
    updatedAt: Date;
}

export interface InventoryMovementView {
    id: number;
    menuItemId: number;
    name: string;
    quantityChange: number;
    quantityAfter: number;
    reason: MovementReason;
    saleId: number | null;
    note: string | null;
    createdAt: Date;
}

export interface LockedStock {
    menuItemId: number;
    name: string;
    quantity: number;
    price: number;
    isAvailable: boolean;
    isActive: boolean;
}

export interface MovementRecord {
    outletId: number;
    menuItemId: number;
    quantityChange: number;
    quantityAfter: number;
    reason: MovementReason;
    saleId?: number | null;
    note?: string | null;
}

const quantityDelta = (change: number) => sequelize.literal(`quantity + ${Math.trunc(change)}`);

export const findByOutlet = async (
    outletId: number,
    options: RepoOptions = {}
): Promise<InventoryItem[]> => {
    const [rows, assignments] = await Promise.all([
        Inventory.findAll({
            where: { outletId },
            include: [{ model: MenuItem, as: 'menuItem', required: true }],
            order: [
                ['quantity', 'ASC'],
                [{ model: MenuItem, as: 'menuItem' }, 'name', 'ASC'],
            ],
            ...options,
        }),
        OutletMenuItem.findAll({
            where: { outletId },
            attributes: ['menuItemId', 'isAvailable'],
            ...options,
        }),
    ]);
    const availability = new Map(assignments.map((row) => [row.menuItemId, row.isAvailable]));
    return rows.map((row) => ({
        outletId: row.outletId,
        menuItemId: row.menuItemId,
        sku: row.menuItem!.sku,
        name: row.menuItem!.name,
        category: row.menuItem!.category,
        quantity: row.quantity,
        isAvailable: availability.get(row.menuItemId) ?? false,
        updatedAt: row.updatedAt,
    }));
};

export const exists = async (
    outletId: number,
    menuItemId: number,
    options: RepoOptions = {}
): Promise<boolean> => {
    const count = await Inventory.count({ where: { outletId, menuItemId }, ...options });
    return count > 0;
};

export const applyChange = async (
    outletId: number,
    menuItemId: number,
    quantityChange: number,
    options: RepoOptions = {}
): Promise<number | null> => {
    const [, rows] = await Inventory.update(
        { quantity: quantityDelta(quantityChange) },
        {
            where: { outletId, menuItemId, quantity: { [Op.gte]: -quantityChange } },
            returning: true,
            ...options,
        }
    );
    return rows[0]?.quantity ?? null;
};

export const lockForSale = async (
    outletId: number,
    menuItemIds: number[],
    transaction: Transaction
): Promise<LockedStock[]> => {
    const locked = await Inventory.findAll({
        where: { outletId, menuItemId: menuItemIds },
        order: [['menuItemId', 'ASC']],
        lock: transaction.LOCK.UPDATE,
        transaction,
    });
    if (locked.length === 0) return [];

    const assignments = await OutletMenuItem.findAll({
        where: { outletId, menuItemId: locked.map((row) => row.menuItemId) },
        include: [{ model: MenuItem, as: 'menuItem', required: true }],
        transaction,
    });
    const byId = new Map(assignments.map((row) => [row.menuItemId, row]));

    return locked.map((row) => {
        const assignment = byId.get(row.menuItemId)!;
        return {
            menuItemId: row.menuItemId,
            name: assignment.menuItem!.name,
            quantity: row.quantity,
            price: assignment.priceOverride ?? assignment.menuItem!.basePrice,
            isAvailable: assignment.isAvailable,
            isActive: assignment.menuItem!.isActive,
        };
    });
};

export const deductMany = async (
    outletId: number,
    items: { menuItemId: number; quantity: number }[],
    transaction: Transaction
): Promise<{ menuItemId: number; quantity: number }[]> => {
    const remaining: { menuItemId: number; quantity: number }[] = [];
    for (const item of items) {
        const [, rows] = await Inventory.update(
            { quantity: quantityDelta(-item.quantity) },
            {
                where: { outletId, menuItemId: item.menuItemId },
                returning: true,
                transaction,
            }
        );
        remaining.push({ menuItemId: item.menuItemId, quantity: rows[0].quantity });
    }
    return remaining;
};

export const recordMovements = async (movements: MovementRecord[], transaction: Transaction) => {
    if (movements.length === 0) return;
    await InventoryMovement.bulkCreate(
        movements.map((movement) => ({
            ...movement,
            saleId: movement.saleId ?? null,
            note: movement.note ?? null,
        })),
        { transaction }
    );
};

export const findMovements = async (
    outletId: number,
    filter: MovementsFilter,
    options: RepoOptions = {}
): Promise<InventoryMovementView[]> => {
    const rows = await InventoryMovement.findAll({
        where: filter.menuItemId ? { outletId, menuItemId: filter.menuItemId } : { outletId },
        include: [{ model: MenuItem, as: 'menuItem', attributes: ['name'], required: true }],
        order: [
            ['createdAt', 'DESC'],
            ['id', 'DESC'],
        ],
        limit: filter.limit,
        ...options,
    });
    return rows.map((row) => ({
        id: row.id,
        menuItemId: row.menuItemId,
        name: row.menuItem!.name,
        quantityChange: row.quantityChange,
        quantityAfter: row.quantityAfter,
        reason: row.reason,
        saleId: row.saleId,
        note: row.note,
        createdAt: row.createdAt,
    }));
};
