import express from 'express';
import * as reportController from '../controllers/report.controller';
import validate from '../middlewares/validate';
import { revenueQuery, topItemsQuery } from '../validators/report.validator';

const router = express.Router();

router.get('/revenue', validate({ query: revenueQuery }), reportController.getRevenue);
router.get('/top-items', validate({ query: topItemsQuery }), reportController.getTopItems);

export default router;
