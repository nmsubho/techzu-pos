import { InferAttributes } from 'sequelize';
import { Outlet as OutletModel, OutletReceiptCounter } from '../models';
import { CreateOutletInput, UpdateOutletInput } from '../validators/outlet.validator';
import { definedOnly, RepoOptions } from './helpers';

export type Outlet = InferAttributes<OutletModel>;

export const findAll = async (options: RepoOptions = {}): Promise<Outlet[]> => {
    const outlets = await OutletModel.findAll({ order: [['name', 'ASC']], ...options });
    return outlets.map((outlet) => outlet.get({ plain: true }));
};

export const findById = async (id: number, options: RepoOptions = {}): Promise<Outlet | null> => {
    const outlet = await OutletModel.findByPk(id, options);
    return outlet?.get({ plain: true }) ?? null;
};

export const insert = async (
    input: CreateOutletInput,
    options: RepoOptions = {}
): Promise<Outlet> => {
    const outlet = await OutletModel.create(
        {
            code: input.code,
            name: input.name,
            address: input.address ?? null,
            isActive: input.isActive ?? true,
        },
        options
    );
    return outlet.get({ plain: true });
};

export const update = async (
    id: number,
    input: UpdateOutletInput,
    options: RepoOptions = {}
): Promise<Outlet | null> => {
    const [, rows] = await OutletModel.update(definedOnly(input), {
        where: { id },
        returning: true,
        ...options,
    });
    return rows[0]?.get({ plain: true }) ?? null;
};

export const createReceiptCounter = async (outletId: number, options: RepoOptions = {}) => {
    await OutletReceiptCounter.findOrCreate({
        where: { outletId },
        defaults: { outletId, lastNumber: 0 },
        ...options,
    });
};
