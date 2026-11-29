import {
    CreationOptional,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    Model,
    NonAttribute,
} from 'sequelize';
import sequelize from '../db/sequelize';
import type MenuItem from './menuItem.model';
import type Outlet from './outlet.model';

class OutletMenuItem extends Model<
    InferAttributes<OutletMenuItem>,
    InferCreationAttributes<OutletMenuItem>
> {
    declare outletId: number;
    declare menuItemId: number;
    declare priceOverride: CreationOptional<number | null>;
    declare isAvailable: CreationOptional<boolean>;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;
    declare menuItem?: NonAttribute<MenuItem>;
    declare outlet?: NonAttribute<Outlet>;
}

OutletMenuItem.init(
    {
        outletId: { type: DataTypes.BIGINT, primaryKey: true },
        menuItemId: { type: DataTypes.BIGINT, primaryKey: true },
        priceOverride: { type: DataTypes.DECIMAL(12, 2) },
        isAvailable: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
    },
    { sequelize, tableName: 'outlet_menu_items', modelName: 'outletMenuItem' }
);

export default OutletMenuItem;
