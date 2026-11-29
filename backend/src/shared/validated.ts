import { Response } from 'express';
import { z, ZodType } from 'zod';

type Location = 'params' | 'query' | 'body';

const validated = <S extends ZodType>(res: Response, location: Location, _schema: S): z.infer<S> =>
    res.locals.validated[location] as z.infer<S>;

export default validated;
