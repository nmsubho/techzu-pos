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

export type MovementReason = 'RESTOCK' | 'ADJUSTMENT' | 'SALE';

class InventoryMovement extends Model<
    InferAttributes<InventoryMovement>,
    InferCreationAttributes<InventoryMovement>
> {
    declare id: CreationOptional<number>;
    declare outletId: number;
    declare menuItemId: number;
    declare quantityChange: number;
    declare quantityAfter: number;
    declare reason: MovementReason;
    declare saleId: CreationOptional<number | null>;
    declare note: CreationOptional<string | null>;
    declare createdAt: CreationOptional<Date>;
    declare menuItem?: NonAttribute<MenuItem>;
}

InventoryMovement.init(
    {
        id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
        outletId: { type: DataTypes.BIGINT, allowNull: false },
        menuItemId: { type: DataTypes.BIGINT, allowNull: false },
        quantityChange: { type: DataTypes.INTEGER, allowNull: false },
        quantityAfter: { type: DataTypes.INTEGER, allowNull: false },
        reason: { type: DataTypes.STRING(20), allowNull: false },
        saleId: { type: DataTypes.BIGINT },
        note: { type: DataTypes.TEXT },
        createdAt: DataTypes.DATE,
    },
    {
        sequelize,
        tableName: 'inventory_movements',
        modelName: 'inventoryMovement',
        updatedAt: false,
    }
);

export default InventoryMovement;
