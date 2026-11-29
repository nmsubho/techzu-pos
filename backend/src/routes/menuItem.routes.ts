import express from 'express';
import * as menuItemController from '../controllers/menuItem.controller';
import validate from '../middlewares/validate';
import {
    createMenuItemBody,
    listMenuItemsQuery,
    menuItemIdParams,
    updateMenuItemBody,
} from '../validators/menuItem.validator';

const router = express.Router();

router.get('/', validate({ query: listMenuItemsQuery }), menuItemController.listMenuItems);
router.post('/', validate({ body: createMenuItemBody }), menuItemController.createMenuItem);
router.get('/:menuItemId', validate({ params: menuItemIdParams }), menuItemController.getMenuItem);
router.patch(
    '/:menuItemId',
    validate({ params: menuItemIdParams, body: updateMenuItemBody }),
    menuItemController.updateMenuItem
);

export default router;
