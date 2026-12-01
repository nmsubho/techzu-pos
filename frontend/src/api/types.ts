export interface Outlet {
    id: number;
    code: string;
    name: string;
    address: string | null;
    isActive: boolean;
}

export interface MenuItem {
    id: number;
    sku: string;
    name: string;
    description: string | null;
    category: string | null;
    basePrice: number;
    isActive: boolean;
    assignedOutletCount?: number;
}

export interface Assignment {
    outletId: number;
    outletCode: string;
    outletName: string;
    priceOverride: number | null;
    price: number;
    isAvailable: boolean;
    stock: number;
}

export interface MenuItemDetail extends MenuItem {
    assignments: Assignment[];
}

export interface OutletMenuItem {
    outletId: number;
    menuItemId: number;
    sku: string;
    name: string;
    category: string | null;
    basePrice: number;
    priceOverride: number | null;
    price: number;
    isAvailable: boolean;
    isActive: boolean;
    stock: number;
}

export interface InventoryItem {
    outletId: number;
    menuItemId: number;
    sku: string;
    name: string;
    category: string | null;
    quantity: number;
    isAvailable: boolean;
    updatedAt: string;
}

export interface InventoryMovement {
    id: number;
    menuItemId: number;
    name: string;
    quantityChange: number;
    quantityAfter: number;
    reason: 'RESTOCK' | 'ADJUSTMENT' | 'SALE';
    saleId: number | null;
    note: string | null;
    createdAt: string;
}

export interface SaleLine {
    menuItemId: number;
    itemName: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
}

export interface Sale {
    id: number;
    outletId: number;
    outletCode: string;
    outletName: string;
    receiptNumber: number;
    receiptCode: string;
    itemCount: number;
    totalAmount: number;
    createdAt: string;
    items?: SaleLine[];
}

export interface OutletRevenue {
    outletId: number;
    outletCode: string;
    outletName: string;
    saleCount: number;
    itemsSold: number;
    totalRevenue: number;
    averageTicket: number;
}

export interface OutletTopItems {
    outletId: number;
    outletCode: string;
    outletName: string;
    items: {
        rank: number;
        menuItemId: number;
        name: string;
        quantitySold: number;
        revenue: number;
    }[];
}

export interface Paged<T> {
    data: T;
    meta: { page: number; limit: number; total: number; totalPages: number };
}
