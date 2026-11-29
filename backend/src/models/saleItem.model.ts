import {
    CreationOptional,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    Model,
} from 'sequelize';
import sequelize from '../db/sequelize';

class SaleItem extends Model<InferAttributes<SaleItem>, InferCreationAttributes<SaleItem>> {
    declare id: CreationOptional<number>;
    declare saleId: number;
    declare outletId: number;
    declare menuItemId: number;
    declare itemName: string;
    declare quantity: number;
    declare unitPrice: number;
    declare lineTotal: number;
}

SaleItem.init(
    {
        id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
        saleId: { type: DataTypes.BIGINT, allowNull: false },
        outletId: { type: DataTypes.BIGINT, allowNull: false },
        menuItemId: { type: DataTypes.BIGINT, allowNull: false },
        itemName: { type: DataTypes.STRING(120), allowNull: false },
        quantity: { type: DataTypes.INTEGER, allowNull: false },
        unitPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
        lineTotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    },
    { sequelize, tableName: 'sale_items', modelName: 'saleItem', timestamps: false }
);

export default SaleItem;
