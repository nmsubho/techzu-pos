import {
    CreationOptional,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    Model,
    NonAttribute,
} from 'sequelize';
import sequelize from '../db/sequelize';
import type Outlet from './outlet.model';
import type SaleItem from './saleItem.model';

class Sale extends Model<InferAttributes<Sale>, InferCreationAttributes<Sale>> {
    declare id: CreationOptional<number>;
    declare outletId: number;
    declare receiptNumber: number;
    declare receiptCode: string;
    declare idempotencyKey: string | null;
    declare itemCount: number;
    declare totalAmount: number;
    declare createdAt: CreationOptional<Date>;
    declare outlet?: NonAttribute<Outlet>;
    declare items?: NonAttribute<SaleItem[]>;
}

Sale.init(
    {
        id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
        outletId: { type: DataTypes.BIGINT, allowNull: false },
        receiptNumber: { type: DataTypes.BIGINT, allowNull: false },
        receiptCode: { type: DataTypes.STRING(40), allowNull: false },
        idempotencyKey: { type: DataTypes.STRING(64) },
        itemCount: { type: DataTypes.INTEGER, allowNull: false },
        totalAmount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
        createdAt: DataTypes.DATE,
    },
    { sequelize, tableName: 'sales', modelName: 'sale', updatedAt: false }
);

export default Sale;
