import {
    CreationOptional,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    Model,
} from 'sequelize';
import sequelize from '../db/sequelize';

class OutletReceiptCounter extends Model<
    InferAttributes<OutletReceiptCounter>,
    InferCreationAttributes<OutletReceiptCounter>
> {
    declare outletId: number;
    declare lastNumber: CreationOptional<number>;
}

OutletReceiptCounter.init(
    {
        outletId: { type: DataTypes.BIGINT, primaryKey: true },
        lastNumber: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
    },
    {
        sequelize,
        tableName: 'outlet_receipt_counters',
        modelName: 'outletReceiptCounter',
        timestamps: false,
    }
);

export default OutletReceiptCounter;
