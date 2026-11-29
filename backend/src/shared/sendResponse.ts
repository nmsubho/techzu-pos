import { Response } from 'express';

interface ResponsePayload<T> {
    status: number;
    message?: string;
    meta?: unknown;
    data?: T;
}

const sendResponse = <T>(res: Response, payload: ResponsePayload<T>): void => {
    res.status(payload.status).json({
        success: true,
        message: payload.message ?? null,
        meta: payload.meta ?? null,
        data: payload.data ?? null,
    });
};

export default sendResponse;
