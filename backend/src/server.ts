import app from './app';
import env from './config/env';
import sequelize from './db/sequelize';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const server = app.listen(env.PORT, (error) => {
    if (error) throw error;
    console.log(`API listening on port ${env.PORT}`);
});

let shuttingDown = false;

const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received, shutting down`);

    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

    server.close(async (serverError) => {
        await sequelize.close().catch(() => undefined);
        process.exit(serverError ? 1 : 0);
    });
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
