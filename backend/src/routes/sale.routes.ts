import express from 'express';
import * as saleController from '../controllers/sale.controller';
import validate from '../middlewares/validate';
import { saleIdParams } from '../validators/sale.validator';

const router = express.Router();

router.get('/:saleId', validate({ params: saleIdParams }), saleController.getSale);

export default router;
