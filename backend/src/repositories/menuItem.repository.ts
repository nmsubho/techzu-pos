import { InferAttributes, Op, WhereOptions } from 'sequelize';
import sequelize from '../db/sequelize';
import { MenuItem as MenuItemModel } from '../models';
import {
    CreateMenuItemInput,
    ListMenuItemsFilter,
    UpdateMenuItemInput,
} from '../validators/menuItem.validator';
import { definedOnly, RepoOptions } from './helpers';

export type MenuItem = InferAttributes<MenuItemModel> & { assignedOutletCount?: number };

export const findAll = async (
    filter: ListMenuItemsFilter,
    options: RepoOptions = {}
): Promise<MenuItem[]> => {
    const where: WhereOptions<MenuItemModel>[] = [];
    if (filter.search) {
        const pattern = `%${filter.search}%`;
        where.push({
            [Op.or]: [{ name: { [Op.iLike]: pattern } }, { sku: { [Op.iLike]: pattern } }],
        });
    }
    if (filter.category) where.push({ category: filter.category });
    if (filter.isActive !== undefined) where.push({ isActive: filter.isActive });

    const items = await MenuItemModel.findAll({
        where: { [Op.and]: where },
        attributes: {
            include: [
                [
                    sequelize.literal(
                        '(SELECT COUNT(*)::int FROM outlet_menu_items omi WHERE omi.menu_item_id = "menuItem"."id")'
                    ),
                    'assignedOutletCount',
                ],
            ],
        },
        order: [
            [sequelize.literal('category IS NULL'), 'ASC'],
            ['category', 'ASC'],
            ['name', 'ASC'],
        ],
        ...options,
    });
    return items.map((item) => item.get({ plain: true }) as MenuItem);
};

export const findById = async (id: number, options: RepoOptions = {}): Promise<MenuItem | null> => {
    const item = await MenuItemModel.findByPk(id, options);
    return item?.get({ plain: true }) ?? null;
};

export const insert = async (
    input: CreateMenuItemInput,
    options: RepoOptions = {}
): Promise<MenuItem> => {
    const item = await MenuItemModel.create(
        {
            sku: input.sku,
            name: input.name,
            description: input.description ?? null,
            category: input.category ?? null,
            basePrice: input.basePrice,
            isActive: input.isActive ?? true,
        },
        options
    );
    return item.get({ plain: true });
};

export const update = async (
    id: number,
    input: UpdateMenuItemInput,
    options: RepoOptions = {}
): Promise<MenuItem | null> => {
    const [, rows] = await MenuItemModel.update(definedOnly(input), {
        where: { id },
        returning: true,
        ...options,
    });
    return rows[0]?.get({ plain: true }) ?? null;
};
