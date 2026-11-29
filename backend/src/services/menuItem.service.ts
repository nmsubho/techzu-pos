import httpStatus from 'http-status';
import ApiError from '../errors/ApiError';
import * as menuItemRepository from '../repositories/menuItem.repository';
import * as outletMenuRepository from '../repositories/outletMenu.repository';
import {
    CreateMenuItemInput,
    ListMenuItemsFilter,
    UpdateMenuItemInput,
} from '../validators/menuItem.validator';

export const listMenuItems = (filter: ListMenuItemsFilter) => menuItemRepository.findAll(filter);

export const getMenuItem = async (id: number) => {
    const menuItem = await menuItemRepository.findById(id);
    if (!menuItem) throw new ApiError(httpStatus.NOT_FOUND, `Menu item ${id} not found`);
    const assignments = await outletMenuRepository.findAssignmentsByMenuItem(id);
    return { ...menuItem, assignments };
};

export const createMenuItem = (input: CreateMenuItemInput) => menuItemRepository.insert(input);

export const updateMenuItem = async (id: number, input: UpdateMenuItemInput) => {
    const menuItem = await menuItemRepository.update(id, input);
    if (!menuItem) throw new ApiError(httpStatus.NOT_FOUND, `Menu item ${id} not found`);
    return menuItem;
};
