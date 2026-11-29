import httpStatus from 'http-status';
import catchAsync from '../shared/catchAsync';
import sendResponse from '../shared/sendResponse';
import validated from '../shared/validated';
import * as menuItemService from '../services/menuItem.service';
import {
    createMenuItemBody,
    listMenuItemsQuery,
    menuItemIdParams,
    updateMenuItemBody,
} from '../validators/menuItem.validator';

export const listMenuItems = catchAsync(async (req, res) => {
    const filter = validated(res, 'query', listMenuItemsQuery);
    const data = await menuItemService.listMenuItems(filter);
    sendResponse(res, { status: httpStatus.OK, data });
});

export const getMenuItem = catchAsync(async (req, res) => {
    const { menuItemId } = validated(res, 'params', menuItemIdParams);
    const data = await menuItemService.getMenuItem(menuItemId);
    sendResponse(res, { status: httpStatus.OK, data });
});

export const createMenuItem = catchAsync(async (req, res) => {
    const body = validated(res, 'body', createMenuItemBody);
    const data = await menuItemService.createMenuItem(body);
    sendResponse(res, { status: httpStatus.CREATED, message: 'Menu item created', data });
});

export const updateMenuItem = catchAsync(async (req, res) => {
    const { menuItemId } = validated(res, 'params', menuItemIdParams);
    const body = validated(res, 'body', updateMenuItemBody);
    const data = await menuItemService.updateMenuItem(menuItemId, body);
    sendResponse(res, { status: httpStatus.OK, message: 'Menu item updated', data });
});
