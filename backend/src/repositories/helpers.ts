import { Transaction } from 'sequelize';

export interface RepoOptions {
    transaction?: Transaction;
}

export const definedOnly = <T extends object>(input: T): Partial<T> =>
    Object.fromEntries(
        Object.entries(input).filter(([, value]) => value !== undefined)
    ) as Partial<T>;
