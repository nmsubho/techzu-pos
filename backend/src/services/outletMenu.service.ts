import httpStatus from 'http-status';
import { withTransaction } from '../db/sequelize';
import ApiError from '../errors/ApiError';
import * as menuItemRepository from '../repositories/menuItem.repository';
import * as outletMenuRepository from '../repositories/outletMenu.repository';
import * as outletRepository from '../repositories/outlet.repository';
import { AssignmentInput } from '../validators/outlet.validator';

const ensureOutlet = async (outletId: number) => {
    const outlet = await outletRepository.findById(outletId);
    if (!outlet) throw new ApiError(httpStatus.NOT_FOUND, `Outlet ${outletId} not found`);
    return outlet;
};

export const getOutletMenu = async (outletId: number, includeUnavailable: boolean) => {
    await ensureOutlet(outletId);
    return outletMenuRepository.findByOutlet(outletId, includeUnavailable);
};

export const assignMenuItem = async (
    outletId: number,
    menuItemId: number,
    input: AssignmentInput
) => {
    await ensureOutlet(outletId);
    const menuItem = await menuItemRepository.findById(menuItemId);
    if (!menuItem) throw new ApiError(httpStatus.NOT_FOUND, `Menu item ${menuItemId} not found`);

    return withTransaction(async (transaction) => {
        const { created } = await outletMenuRepository.upsert(
            outletId,
            menuItemId,
            input.priceOverride ?? null,
            input.isAvailable ?? true,
            { transaction }
        );
        const assignment = await outletMenuRepository.findOne(outletId, menuItemId, {
            transaction,
        });
        return { created, assignment: assignment! };
    });
};

export const unassignMenuItem = async (outletId: number, menuItemId: number) => {
    const removed = await outletMenuRepository.remove(outletId, menuItemId);
    if (!removed) {
        throw new ApiError(
            httpStatus.NOT_FOUND,
            `Menu item ${menuItemId} is not assigned to outlet ${outletId}`
        );
    }
};
