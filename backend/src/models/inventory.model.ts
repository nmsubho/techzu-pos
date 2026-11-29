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

class Inventory extends Model<InferAttributes<Inventory>, InferCreationAttributes<Inventory>> {
    declare outletId: number;
    declare menuItemId: number;
    declare quantity: CreationOptional<number>;
    declare updatedAt: CreationOptional<Date>;
    declare menuItem?: NonAttribute<MenuItem>;
}

Inventory.init(
    {
        outletId: { type: DataTypes.BIGINT, primaryKey: true },
        menuItemId: { type: DataTypes.BIGINT, primaryKey: true },
        quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        updatedAt: DataTypes.DATE,
    },
    { sequelize, tableName: 'inventories', modelName: 'inventory', createdAt: false }
);

export default Inventory;
