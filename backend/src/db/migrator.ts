import fs from 'node:fs/promises';
import path from 'node:path';
import { QueryTypes, Sequelize } from 'sequelize';

const MIGRATIONS_DIR = path.resolve(__dirname, '../../migrations');
const LOCK_KEY = 727_001;

export const runMigrations = async (
    sequelize: Sequelize,
    log: (message: string) => void = console.log
): Promise<string[]> => {
    const files = (await fs.readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();

    return sequelize.transaction(async (transaction) => {
        await sequelize.query('SELECT pg_advisory_xact_lock(:key)', {
            replacements: { key: LOCK_KEY },
            transaction,
        });
        await sequelize.query(
            `CREATE TABLE IF NOT EXISTS schema_migrations (
                name VARCHAR(255) PRIMARY KEY,
                applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )`,
            { transaction }
        );

        const rows = await sequelize.query<{ name: string }>('SELECT name FROM schema_migrations', {
            type: QueryTypes.SELECT,
            transaction,
        });
        const done = new Set(rows.map((row) => row.name));
        const applied: string[] = [];

        for (const file of files) {
            if (done.has(file)) continue;
            const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
            await sequelize.query(sql, { transaction });
            await sequelize.query('INSERT INTO schema_migrations (name) VALUES (:name)', {
                replacements: { name: file },
                transaction,
            });
            applied.push(file);
            log(`Applied migration ${file}`);
        }

        return applied;
    });
};
