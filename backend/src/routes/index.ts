import express from 'express';
import sequelize from '../db/sequelize';
import catchAsync from '../shared/catchAsync';
import menuItemRoutes from './menuItem.routes';
import outletRoutes from './outlet.routes';
import reportRoutes from './report.routes';
import saleRoutes from './sale.routes';

const router = express.Router();

const HEALTH_DB_TIMEOUT_MS = 3_000;

const checkDatabase = async (): Promise<boolean> => {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
            () => reject(new Error('Database check timed out')),
            HEALTH_DB_TIMEOUT_MS
        );
    });
    try {
        await Promise.race([sequelize.authenticate(), timeout]);
        return true;
    } catch (error) {
        console.error('Health check failed:', error instanceof Error ? error.message : error);
        return false;
    } finally {
        clearTimeout(timer);
    }
};

router.get(
    '/health',
    catchAsync(async (req, res) => {
        const databaseUp = await checkDatabase();
        res.set('Cache-Control', 'no-store');
        res.status(databaseUp ? 200 : 503).json({
            success: databaseUp,
            status: databaseUp ? 'ok' : 'unavailable',
            checks: { database: databaseUp ? 'up' : 'down' },
            uptimeSeconds: Math.round(process.uptime()),
        });
    })
);

router.use('/menu-items', menuItemRoutes);
router.use('/outlets', outletRoutes);
router.use('/sales', saleRoutes);
router.use('/reports', reportRoutes);

export default router;
