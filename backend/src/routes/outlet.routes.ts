import express from 'express';
import * as inventoryController from '../controllers/inventory.controller';
import * as outletController from '../controllers/outlet.controller';
import * as saleController from '../controllers/sale.controller';
import validate from '../middlewares/validate';
import { createSaleBody, listSalesQuery } from '../validators/sale.validator';
import {
    adjustInventoryBody,
    inventoryItemParams,
    movementsQuery,
} from '../validators/inventory.validator';
import {
    assignmentBody,
    assignmentParams,
    createOutletBody,
    outletIdParams,
    outletMenuQuery,
    updateOutletBody,
} from '../validators/outlet.validator';

const router = express.Router();

router.get('/', outletController.listOutlets);
router.post('/', validate({ body: createOutletBody }), outletController.createOutlet);
router.get('/:outletId', validate({ params: outletIdParams }), outletController.getOutlet);
router.patch(
    '/:outletId',
    validate({ params: outletIdParams, body: updateOutletBody }),
    outletController.updateOutlet
);

router.get(
    '/:outletId/menu',
    validate({ params: outletIdParams, query: outletMenuQuery }),
    outletController.getOutletMenu
);
router.put(
    '/:outletId/menu-items/:menuItemId',
    validate({ params: assignmentParams, body: assignmentBody }),
    outletController.assignMenuItem
);
router.delete(
    '/:outletId/menu-items/:menuItemId',
    validate({ params: assignmentParams }),
    outletController.unassignMenuItem
);

router.get(
    '/:outletId/inventory',
    validate({ params: outletIdParams }),
    inventoryController.getInventory
);
router.get(
    '/:outletId/inventory/movements',
    validate({ params: outletIdParams, query: movementsQuery }),
    inventoryController.getMovements
);
router.post(
    '/:outletId/inventory/:menuItemId/adjustments',
    validate({ params: inventoryItemParams, body: adjustInventoryBody }),
    inventoryController.adjustStock
);

router.post(
    '/:outletId/sales',
    validate({ params: outletIdParams, body: createSaleBody }),
    saleController.createSale
);
router.get(
    '/:outletId/sales',
    validate({ params: outletIdParams, query: listSalesQuery }),
    saleController.listOutletSales
);

export default router;
