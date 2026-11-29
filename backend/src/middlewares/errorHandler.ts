import { ErrorRequestHandler } from 'express';
import httpStatus from 'http-status';
import { ValidationError } from 'sequelize';
import ApiError from '../errors/ApiError';
import { pgErrorOf } from '../errors/pgError';
import env from '../config/env';

const pgErrorMap: Record<string, { status: number; message: string }> = {
    '23505': { status: httpStatus.CONFLICT, message: 'Resource already exists' },
    '23503': { status: httpStatus.CONFLICT, message: 'Referenced resource does not exist' },
    '23514': { status: httpStatus.CONFLICT, message: 'Constraint violation' },
    '22P02': { status: httpStatus.BAD_REQUEST, message: 'Invalid input syntax' },
};

const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
    let status: number = httpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Something went wrong';
    let details: unknown;
    const pgError = pgErrorOf(error);

    if (error instanceof ApiError) {
        status = error.status;
        message = error.message;
        details = error.details;
    } else if (pgError?.code && pgErrorMap[pgError.code]) {
        status = pgErrorMap[pgError.code].status;
        message = pgErrorMap[pgError.code].message;
        details = { constraint: pgError.constraint, detail: pgError.detail };
    } else if (error instanceof ValidationError) {
        status = httpStatus.BAD_REQUEST;
        message = 'Validation failed';
        details = error.errors.map((item) => ({ path: item.path, message: item.message }));
    } else if (error?.type === 'entity.parse.failed') {
        status = httpStatus.BAD_REQUEST;
        message = 'Malformed JSON body';
    }

    if (status >= 500) {
        console.error(error);
    }

    res.status(status).json({
        success: false,
        message,
        details: details ?? null,
        stack: env.NODE_ENV === 'development' && status >= 500 ? error?.stack : undefined,
    });
};

export default errorHandler;
