import sequelize, { withTransaction } from './sequelize';
import { runMigrations } from './migrator';
import { Inventory, MenuItem, Outlet, OutletMenuItem, OutletReceiptCounter, Sale } from '../models';
import { createSale } from '../services/sale.service';

const outlets = [
    { code: 'HQ-DT', name: 'Downtown Flagship', address: '12 Market Street' },
    { code: 'MALL-01', name: 'City Mall Kiosk', address: 'Level 2, City Mall' },
    { code: 'AIR-T1', name: 'Airport Terminal 1', address: 'Departure Hall, Gate A' },
];

const menuItems = [
    { sku: 'BEV-LAT', name: 'Caffe Latte', category: 'Beverage', basePrice: 4.5 },
    { sku: 'BEV-AME', name: 'Americano', category: 'Beverage', basePrice: 3.5 },
    { sku: 'BEV-MAT', name: 'Iced Matcha Latte', category: 'Beverage', basePrice: 5.25 },
    { sku: 'BEV-OJ', name: 'Fresh Orange Juice', category: 'Beverage', basePrice: 4.0 },
    { sku: 'FD-CROI', name: 'Butter Croissant', category: 'Bakery', basePrice: 3.25 },
    { sku: 'FD-MUF', name: 'Blueberry Muffin', category: 'Bakery', basePrice: 3.0 },
    { sku: 'FD-CLUB', name: 'Chicken Club Sandwich', category: 'Food', basePrice: 9.5 },
    { sku: 'FD-BOWL', name: 'Teriyaki Rice Bowl', category: 'Food', basePrice: 11.0 },
    { sku: 'FD-SALAD', name: 'Caesar Salad', category: 'Food', basePrice: 8.75 },
    { sku: 'DS-CAKE', name: 'Cheesecake Slice', category: 'Dessert', basePrice: 5.5 },
];

const assignments: Record<string, { sku: string; priceOverride?: number; stock: number }[]> = {
    'HQ-DT': [
        { sku: 'BEV-LAT', stock: 120 },
        { sku: 'BEV-AME', stock: 150 },
        { sku: 'BEV-MAT', stock: 60 },
        { sku: 'FD-CROI', stock: 80 },
        { sku: 'FD-CLUB', stock: 40 },
        { sku: 'FD-BOWL', stock: 35 },
        { sku: 'FD-SALAD', stock: 30 },
        { sku: 'DS-CAKE', stock: 25 },
    ],
    'MALL-01': [
        { sku: 'BEV-LAT', stock: 80 },
        { sku: 'BEV-AME', stock: 90 },
        { sku: 'BEV-OJ', stock: 50 },
        { sku: 'FD-MUF', stock: 45 },
        { sku: 'FD-CROI', stock: 45 },
        { sku: 'DS-CAKE', stock: 20 },
    ],
    'AIR-T1': [
        { sku: 'BEV-LAT', priceOverride: 6.0, stock: 100 },
        { sku: 'BEV-AME', priceOverride: 5.0, stock: 100 },
        { sku: 'BEV-OJ', priceOverride: 5.5, stock: 40 },
        { sku: 'FD-CLUB', priceOverride: 12.5, stock: 30 },
        { sku: 'FD-CROI', priceOverride: 4.25, stock: 60 },
    ],
};

const seed = async () => {
    await runMigrations(sequelize);

    await withTransaction(async (transaction) => {
        const outletIds = new Map<string, number>();
        for (const outlet of outlets) {
            const [row] = await Outlet.findOrCreate({
                where: { code: outlet.code },
                defaults: outlet,
                transaction,
            });
            outletIds.set(outlet.code, row.id);
            await OutletReceiptCounter.findOrCreate({
                where: { outletId: row.id },
                defaults: { outletId: row.id, lastNumber: 0 },
                transaction,
            });
        }

        const menuItemIds = new Map<string, number>();
        for (const item of menuItems) {
            const [row] = await MenuItem.findOrCreate({
                where: { sku: item.sku },
                defaults: item,
                transaction,
            });
            menuItemIds.set(item.sku, row.id);
        }

        for (const [outletCode, items] of Object.entries(assignments)) {
            const outletId = outletIds.get(outletCode)!;
            for (const item of items) {
                const menuItemId = menuItemIds.get(item.sku)!;
                await OutletMenuItem.findOrCreate({
                    where: { outletId, menuItemId },
                    defaults: { outletId, menuItemId, priceOverride: item.priceOverride ?? null },
                    transaction,
                });
                await Inventory.findOrCreate({
                    where: { outletId, menuItemId },
                    defaults: { outletId, menuItemId, quantity: item.stock },
                    transaction,
                });
            }
        }
    });

    await seedSampleSales();

    console.log('Seed data loaded');
};

const seedSampleSales = async () => {
    if ((await Sale.count()) > 0) return;

    let state = 42;
    const random = () => {
        state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
        return state / 2_147_483_648;
    };

    const outletRows = await Outlet.findAll({ order: [['id', 'ASC']] });
    for (const outlet of outletRows) {
        const menu = await OutletMenuItem.findAll({
            where: { outletId: outlet.id },
            order: [['menuItemId', 'ASC']],
        });
        const ids = menu.map((row) => row.menuItemId);
        for (let i = 0; i < 15; i += 1) {
            const lineCount = 1 + Math.floor(random() * 3);
            const items = Array.from({ length: lineCount }, () => ({
                menuItemId: ids[Math.floor(random() ** 1.6 * ids.length)],
                quantity: 1 + Math.floor(random() * 2),
            }));
            await createSale(outlet.id, { items, idempotencyKey: `seed-${outlet.code}-${i}` });
        }
    }
};

seed()
    .catch((error) => {
        console.error('Seeding failed', error);
        process.exitCode = 1;
    })
    .finally(() => sequelize.close());
