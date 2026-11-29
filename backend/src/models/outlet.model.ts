import {
    CreationOptional,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    Model,
} from 'sequelize';
import sequelize from '../db/sequelize';

class Outlet extends Model<InferAttributes<Outlet>, InferCreationAttributes<Outlet>> {
    declare id: CreationOptional<number>;
    declare code: string;
    declare name: string;
    declare address: CreationOptional<string | null>;
    declare isActive: CreationOptional<boolean>;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;
}

Outlet.init(
    {
        id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
        code: { type: DataTypes.STRING(20), allowNull: false, unique: true },
        name: { type: DataTypes.STRING(120), allowNull: false },
        address: { type: DataTypes.TEXT },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
    },
    { sequelize, tableName: 'outlets', modelName: 'outlet' }
);

export default Outlet;
