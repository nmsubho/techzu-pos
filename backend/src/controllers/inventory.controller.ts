import httpStatus from 'http-status';
import catchAsync from '../shared/catchAsync';
import sendResponse from '../shared/sendResponse';
import validated from '../shared/validated';
import * as inventoryService from '../services/inventory.service';
import {
    adjustInventoryBody,
    inventoryItemParams,
    movementsQuery,
} from '../validators/inventory.validator';
import { outletIdParams } from '../validators/outlet.validator';

export const getInventory = catchAsync(async (req, res) => {
    const { outletId } = validated(res, 'params', outletIdParams);
    const data = await inventoryService.getInventory(outletId);
    sendResponse(res, { status: httpStatus.OK, data });
});

export const getMovements = catchAsync(async (req, res) => {
    const { outletId } = validated(res, 'params', outletIdParams);
    const filter = validated(res, 'query', movementsQuery);
    const data = await inventoryService.getMovements(outletId, filter);
    sendResponse(res, { status: httpStatus.OK, data });
});

export const adjustStock = catchAsync(async (req, res) => {
    const { outletId, menuItemId } = validated(res, 'params', inventoryItemParams);
    const body = validated(res, 'body', adjustInventoryBody);
    const data = await inventoryService.adjustStock(outletId, menuItemId, body);
    sendResponse(res, { status: httpStatus.OK, message: 'Stock adjusted', data });
});
