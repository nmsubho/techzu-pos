import httpStatus from 'http-status';
import catchAsync from '../shared/catchAsync';
import sendResponse from '../shared/sendResponse';
import validated from '../shared/validated';
import * as outletService from '../services/outlet.service';
import * as outletMenuService from '../services/outletMenu.service';
import {
    assignmentBody,
    assignmentParams,
    createOutletBody,
    outletIdParams,
    outletMenuQuery,
    updateOutletBody,
} from '../validators/outlet.validator';

export const listOutlets = catchAsync(async (req, res) => {
    const data = await outletService.listOutlets();
    sendResponse(res, { status: httpStatus.OK, data });
});

export const getOutlet = catchAsync(async (req, res) => {
    const { outletId } = validated(res, 'params', outletIdParams);
    const data = await outletService.getOutlet(outletId);
    sendResponse(res, { status: httpStatus.OK, data });
});

export const createOutlet = catchAsync(async (req, res) => {
    const body = validated(res, 'body', createOutletBody);
    const data = await outletService.createOutlet(body);
    sendResponse(res, { status: httpStatus.CREATED, message: 'Outlet created', data });
});

export const updateOutlet = catchAsync(async (req, res) => {
    const { outletId } = validated(res, 'params', outletIdParams);
    const body = validated(res, 'body', updateOutletBody);
    const data = await outletService.updateOutlet(outletId, body);
    sendResponse(res, { status: httpStatus.OK, message: 'Outlet updated', data });
});

export const getOutletMenu = catchAsync(async (req, res) => {
    const { outletId } = validated(res, 'params', outletIdParams);
    const { includeUnavailable } = validated(res, 'query', outletMenuQuery);
    const data = await outletMenuService.getOutletMenu(outletId, includeUnavailable ?? false);
    sendResponse(res, { status: httpStatus.OK, data });
});

export const assignMenuItem = catchAsync(async (req, res) => {
    const { outletId, menuItemId } = validated(res, 'params', assignmentParams);
    const body = validated(res, 'body', assignmentBody);
    const { created, assignment } = await outletMenuService.assignMenuItem(
        outletId,
        menuItemId,
        body
    );
    sendResponse(res, {
        status: created ? httpStatus.CREATED : httpStatus.OK,
        message: created ? 'Menu item assigned to outlet' : 'Outlet menu item updated',
        data: assignment,
    });
});

export const unassignMenuItem = catchAsync(async (req, res) => {
    const { outletId, menuItemId } = validated(res, 'params', assignmentParams);
    await outletMenuService.unassignMenuItem(outletId, menuItemId);
    sendResponse(res, { status: httpStatus.OK, message: 'Menu item removed from outlet' });
});
