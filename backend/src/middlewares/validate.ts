import { RequestHandler } from 'express';
import httpStatus from 'http-status';
import { z, ZodType } from 'zod';
import ApiError from '../errors/ApiError';

interface RequestSchemas {
    body?: ZodType;
    params?: ZodType;
    query?: ZodType;
}

const validate =
    (schemas: RequestSchemas): RequestHandler =>
    (req, res, next) => {
        const issues: { location: string; path: string; message: string }[] = [];
        const validated: Record<string, unknown> = {};

        for (const location of ['params', 'query', 'body'] as const) {
            const schema = schemas[location];
            if (!schema) continue;
            const result = schema.safeParse(req[location] ?? {});
            if (result.success) {
                validated[location] = result.data;
            } else {
                for (const issue of result.error.issues) {
                    issues.push({ location, path: issue.path.join('.'), message: issue.message });
                }
            }
        }

        if (issues.length > 0) {
            throw new ApiError(httpStatus.BAD_REQUEST, 'Validation failed', issues);
        }

        res.locals.validated = validated;
        next();
    };

export const idParam = (name: string) => z.object({ [name]: z.coerce.number().int().positive() });

export default validate;
