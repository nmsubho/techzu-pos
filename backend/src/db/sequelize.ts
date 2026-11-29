import pg from 'pg';
import { DataTypes, Sequelize, Transaction } from 'sequelize';
import env from '../config/env';

type ParsableType = { parse: (value: string) => unknown };

pg.types.setTypeParser(pg.types.builtins.INT8, (value) => Number(value));
(DataTypes as unknown as { postgres: { DECIMAL: ParsableType } }).postgres.DECIMAL.parse = (
    value
) => Number(value);

const sequelize = new Sequelize(env.DATABASE_URL, {
    dialect: 'postgres',
    dialectModule: pg,
    logging: false,
    pool: { max: env.DATABASE_POOL_MAX, min: 0, idle: 10_000, acquire: 30_000 },
    dialectOptions: env.DATABASE_SSL ? { ssl: { rejectUnauthorized: false } } : {},
    define: {
        underscored: true,
        freezeTableName: true,
    },
});

export const withTransaction = <T>(work: (transaction: Transaction) => Promise<T>): Promise<T> =>
    sequelize.transaction((transaction) => work(transaction));

export default sequelize;
