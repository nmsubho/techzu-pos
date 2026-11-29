import express from 'express';
import sequelize from '../db/sequelize';
import catchAsync from '../shared/catchAsync';
import menuItemRoutes from './menuItem.routes';
import outletRoutes from './outlet.routes';
import reportRoutes from './report.routes';
import saleRoutes from './sale.routes';

const router = express.Router();

router.get(
    '/health',
    catchAsync(async (req, res) => {
        await sequelize.authenticate();
        res.json({ success: true, status: 'ok' });
    })
);

router.use('/menu-items', menuItemRoutes);
router.use('/outlets', outletRoutes);
router.use('/sales', saleRoutes);
router.use('/reports', reportRoutes);

export default router;
