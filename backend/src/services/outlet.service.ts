import httpStatus from 'http-status';
import { withTransaction } from '../db/sequelize';
import ApiError from '../errors/ApiError';
import * as outletRepository from '../repositories/outlet.repository';
import { CreateOutletInput, UpdateOutletInput } from '../validators/outlet.validator';

export const listOutlets = () => outletRepository.findAll();

export const getOutlet = async (id: number) => {
    const outlet = await outletRepository.findById(id);
    if (!outlet) throw new ApiError(httpStatus.NOT_FOUND, `Outlet ${id} not found`);
    return outlet;
};

export const createOutlet = (input: CreateOutletInput) =>
    withTransaction(async (transaction) => {
        const outlet = await outletRepository.insert(input, { transaction });
        await outletRepository.createReceiptCounter(outlet.id, { transaction });
        return outlet;
    });

export const updateOutlet = async (id: number, input: UpdateOutletInput) => {
    const outlet = await outletRepository.update(id, input);
    if (!outlet) throw new ApiError(httpStatus.NOT_FOUND, `Outlet ${id} not found`);
    return outlet;
};
