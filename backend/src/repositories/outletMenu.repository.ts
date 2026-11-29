import { Op, WhereOptions } from 'sequelize';
import { Inventory, MenuItem, Outlet, OutletMenuItem as OutletMenuItemModel } from '../models';
import { RepoOptions } from './helpers';

export interface OutletMenuItem {
    outletId: number;
    menuItemId: number;
    sku: string;
    name: string;
    description: string | null;
    category: string | null;
    basePrice: number;
    priceOverride: number | null;
    price: number;
    isAvailable: boolean;
    isActive: boolean;
    stock: number;
}

export interface MenuItemAssignment {
    outletId: number;
    outletCode: string;
    outletName: string;
    priceOverride: number | null;
    price: number;
    isAvailable: boolean;
    stock: number;
}

const stockKey = (outletId: number, menuItemId: number) => `${outletId}:${menuItemId}`;

const loadStock = async (
    where: WhereOptions<Inventory>,
    options: RepoOptions
): Promise<Map<string, number>> => {
    const rows = await Inventory.findAll({
        where,
        attributes: ['outletId', 'menuItemId', 'quantity'],
        ...options,
    });
    return new Map(rows.map((row) => [stockKey(row.outletId, row.menuItemId), row.quantity]));
};

const toOutletMenuItem = (
    assignment: OutletMenuItemModel,
    stock: Map<string, number>
): OutletMenuItem => {
    const item = assignment.menuItem!;
    return {
        outletId: assignment.outletId,
        menuItemId: item.id,
        sku: item.sku,
        name: item.name,
        description: item.description,
        category: item.category,
        basePrice: item.basePrice,
        priceOverride: assignment.priceOverride,
        price: assignment.priceOverride ?? item.basePrice,
        isAvailable: assignment.isAvailable,
        isActive: item.isActive,
        stock: stock.get(stockKey(assignment.outletId, item.id)) ?? 0,
    };
};

const byCategoryThenName = (a: OutletMenuItem, b: OutletMenuItem) =>
    (a.category === null ? 1 : 0) - (b.category === null ? 1 : 0) ||
    (a.category ?? '').localeCompare(b.category ?? '') ||
    a.name.localeCompare(b.name);

export const findByOutlet = async (
    outletId: number,
    includeUnavailable: boolean,
    options: RepoOptions = {}
): Promise<OutletMenuItem[]> => {
    const assignments = await OutletMenuItemModel.findAll({
        where: includeUnavailable ? { outletId } : { outletId, isAvailable: true },
        include: [
            {
                model: MenuItem,
                as: 'menuItem',
                required: true,
                where: includeUnavailable ? undefined : { isActive: true },
            },
        ],
        ...options,
    });
    const stock = await loadStock({ outletId }, options);
    return assignments.map((row) => toOutletMenuItem(row, stock)).sort(byCategoryThenName);
};

export const findOne = async (
    outletId: number,
    menuItemId: number,
    options: RepoOptions = {}
): Promise<OutletMenuItem | null> => {
    const assignment = await OutletMenuItemModel.findOne({
        where: { outletId, menuItemId },
        include: [{ model: MenuItem, as: 'menuItem', required: true }],
        ...options,
    });
    if (!assignment) return null;
    const stock = await loadStock({ outletId, menuItemId }, options);
    return toOutletMenuItem(assignment, stock);
};

export const findAssignmentsByMenuItem = async (
    menuItemId: number,
    options: RepoOptions = {}
): Promise<MenuItemAssignment[]> => {
    const assignments = await OutletMenuItemModel.findAll({
        where: { menuItemId },
        include: [
            { model: Outlet, as: 'outlet', required: true },
            { model: MenuItem, as: 'menuItem', required: true },
        ],
        order: [[{ model: Outlet, as: 'outlet' }, 'name', 'ASC']],
        ...options,
    });
    const stock = await loadStock({ menuItemId }, options);
    return assignments.map((row) => ({
        outletId: row.outletId,
        outletCode: row.outlet!.code,
        outletName: row.outlet!.name,
        priceOverride: row.priceOverride,
        price: row.priceOverride ?? row.menuItem!.basePrice,
        isAvailable: row.isAvailable,
        stock: stock.get(stockKey(row.outletId, menuItemId)) ?? 0,
    }));
};

export const upsert = async (
    outletId: number,
    menuItemId: number,
    priceOverride: number | null,
    isAvailable: boolean,
    options: RepoOptions = {}
): Promise<{ created: boolean }> => {
    const [assignment, created] = await OutletMenuItemModel.findOrCreate({
        where: { outletId, menuItemId },
        defaults: { outletId, menuItemId, priceOverride, isAvailable },
        ...options,
    });
    if (!created) {
        await assignment.update({ priceOverride, isAvailable }, options);
    }
    await Inventory.findOrCreate({
        where: { outletId, menuItemId },
        defaults: { outletId, menuItemId, quantity: 0 },
        ...options,
    });
    return { created };
};

export const remove = async (
    outletId: number,
    menuItemId: number,
    options: RepoOptions = {}
): Promise<boolean> => {
    const removed = await OutletMenuItemModel.destroy({
        where: { outletId: { [Op.eq]: outletId }, menuItemId: { [Op.eq]: menuItemId } },
        ...options,
    });
    return removed > 0;
};
