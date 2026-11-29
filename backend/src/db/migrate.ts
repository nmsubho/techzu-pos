import sequelize from './sequelize';
import { runMigrations } from './migrator';

runMigrations(sequelize)
    .then((applied) => {
        console.log(applied.length ? `Done (${applied.length} applied)` : 'Database is up to date');
    })
    .catch((error) => {
        console.error('Migration failed', error);
        process.exitCode = 1;
    })
    .finally(() => sequelize.close());
