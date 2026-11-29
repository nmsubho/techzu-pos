import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
    NODE_ENV: z.enum(['development', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5001),
    DATABASE_URL: z.string().min(1),
    DATABASE_SSL: z
        .enum(['true', 'false'])
        .default('false')
        .transform((value) => value === 'true'),
    DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
    STATIC_DIR: z.string().optional(),
    CORS_ORIGINS: z
        .string()
        .default('')
        .transform((value) =>
            value
                .split(',')
                .map((origin) => origin.trim())
                .filter(Boolean)
        ),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
    console.error('Invalid environment configuration', z.treeifyError(parsed.error));
    process.exit(1);
}

const env = parsed.data;

export default env;
