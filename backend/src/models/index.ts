import Inventory from './inventory.model';
import InventoryMovement from './inventoryMovement.model';
import MenuItem from './menuItem.model';
import Outlet from './outlet.model';
import OutletMenuItem from './outletMenuItem.model';
import OutletReceiptCounter from './outletReceiptCounter.model';
import Sale from './sale.model';
import SaleItem from './saleItem.model';

Outlet.hasMany(OutletMenuItem, { foreignKey: 'outletId' });
OutletMenuItem.belongsTo(Outlet, { foreignKey: 'outletId', as: 'outlet' });
MenuItem.hasMany(OutletMenuItem, { foreignKey: 'menuItemId', as: 'assignments' });
OutletMenuItem.belongsTo(MenuItem, { foreignKey: 'menuItemId', as: 'menuItem' });

Inventory.belongsTo(MenuItem, { foreignKey: 'menuItemId', as: 'menuItem' });
Inventory.belongsTo(Outlet, { foreignKey: 'outletId', as: 'outlet' });

Outlet.hasOne(OutletReceiptCounter, { foreignKey: 'outletId' });

Sale.belongsTo(Outlet, { foreignKey: 'outletId', as: 'outlet' });
Sale.hasMany(SaleItem, { foreignKey: 'saleId', as: 'items' });
SaleItem.belongsTo(Sale, { foreignKey: 'saleId' });
SaleItem.belongsTo(MenuItem, { foreignKey: 'menuItemId', as: 'menuItem' });

InventoryMovement.belongsTo(MenuItem, { foreignKey: 'menuItemId', as: 'menuItem' });
InventoryMovement.belongsTo(Sale, { foreignKey: 'saleId', as: 'sale' });

export {
    Inventory,
    InventoryMovement,
    MenuItem,
    Outlet,
    OutletMenuItem,
    OutletReceiptCounter,
    Sale,
    SaleItem,
};
