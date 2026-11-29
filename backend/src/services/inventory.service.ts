import httpStatus from 'http-status';
import { withTransaction } from '../db/sequelize';
import ApiError from '../errors/ApiError';
import * as inventoryRepository from '../repositories/inventory.repository';
import * as outletRepository from '../repositories/outlet.repository';
import { AdjustInventoryInput, MovementsFilter } from '../validators/inventory.validator';

const ensureOutlet = async (outletId: number) => {
    const outlet = await outletRepository.findById(outletId);
    if (!outlet) throw new ApiError(httpStatus.NOT_FOUND, `Outlet ${outletId} not found`);
};

export const getInventory = async (outletId: number) => {
    await ensureOutlet(outletId);
    return inventoryRepository.findByOutlet(outletId);
};

export const getMovements = async (outletId: number, filter: MovementsFilter) => {
    await ensureOutlet(outletId);
    return inventoryRepository.findMovements(outletId, filter);
};

export const adjustStock = (outletId: number, menuItemId: number, input: AdjustInventoryInput) =>
    withTransaction(async (transaction) => {
        const quantity = await inventoryRepository.applyChange(
            outletId,
            menuItemId,
            input.quantityChange,
            { transaction }
        );

        if (quantity === null) {
            const tracked = await inventoryRepository.exists(outletId, menuItemId, { transaction });
            if (!tracked) {
                throw new ApiError(
                    httpStatus.NOT_FOUND,
                    `Menu item ${menuItemId} is not assigned to outlet ${outletId}`
                );
            }
            throw new ApiError(httpStatus.CONFLICT, 'Adjustment would make stock negative');
        }

        await inventoryRepository.recordMovements(
            [
                {
                    outletId,
                    menuItemId,
                    quantityChange: input.quantityChange,
                    quantityAfter: quantity,
                    reason: input.reason,
                    note: input.note,
                },
            ],
            transaction
        );

        return { outletId, menuItemId, quantity };
    });
