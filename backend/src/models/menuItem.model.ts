import {
    CreationOptional,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    Model,
} from 'sequelize';
import sequelize from '../db/sequelize';

class MenuItem extends Model<InferAttributes<MenuItem>, InferCreationAttributes<MenuItem>> {
    declare id: CreationOptional<number>;
    declare sku: string;
    declare name: string;
    declare description: CreationOptional<string | null>;
    declare category: CreationOptional<string | null>;
    declare basePrice: number;
    declare isActive: CreationOptional<boolean>;
    declare createdAt: CreationOptional<Date>;
    declare updatedAt: CreationOptional<Date>;
}

MenuItem.init(
    {
        id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
        sku: { type: DataTypes.STRING(40), allowNull: false, unique: true },
        name: { type: DataTypes.STRING(120), allowNull: false },
        description: { type: DataTypes.TEXT },
        category: { type: DataTypes.STRING(60) },
        basePrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
        isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
    },
    { sequelize, tableName: 'menu_items', modelName: 'menuItem' }
);

export default MenuItem;
