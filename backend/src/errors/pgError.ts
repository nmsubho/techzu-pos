import { DatabaseError } from 'pg';
import { BaseError } from 'sequelize';

export const pgErrorOf = (error: unknown): DatabaseError | null => {
    if (error instanceof DatabaseError) return error;
    if (error instanceof BaseError) {
        const original = (error as BaseError & { original?: unknown }).original;
        if (original instanceof DatabaseError) return original;
    }
    return null;
};
