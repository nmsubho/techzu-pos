import type {
    InventoryItem,
    InventoryMovement,
    MenuItem,
    MenuItemDetail,
    Outlet,
    OutletMenuItem,
    OutletRevenue,
    OutletTopItems,
    Sale,
} from './types';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export class ApiRequestError extends Error {
    status: number;
    details: unknown;

    constructor(status: number, message: string, details: unknown) {
        super(message);
        this.status = status;
        this.details = details;
    }
}

interface Envelope<T> {
    success: boolean;
    message: string | null;
    meta: unknown;
    data: T;
    details?: unknown;
}

const request = async <T>(method: string, path: string, body?: unknown) => {
    const response = await fetch(`${BASE_URL}${path}`, {
        method,
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => null)) as Envelope<T> | null;
    if (!response.ok || !payload?.success) {
        throw new ApiRequestError(
            response.status,
            payload?.message ?? `Request failed with status ${response.status}`,
            payload?.details
        );
    }
    return payload;
};

const get = async <T>(path: string) => (await request<T>('GET', path)).data;

const query = (params: Record<string, string | number | boolean | undefined>) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== '') search.set(key, String(value));
    }
    const text = search.toString();
    return text ? `?${text}` : '';
};

export interface DateRange {
    from?: string;
    to?: string;
}

export const api = {
    outlets: {
        list: () => get<Outlet[]>('/outlets'),
        create: (body: { code: string; name: string; address?: string }) =>
            request<Outlet>('POST', '/outlets', body),
        update: (id: number, body: Partial<Omit<Outlet, 'id'>>) =>
            request<Outlet>('PATCH', `/outlets/${id}`, body),
        menu: (id: number, includeUnavailable = false) =>
            get<OutletMenuItem[]>(`/outlets/${id}/menu${query({ includeUnavailable })}`),
        assign: (
            outletId: number,
            menuItemId: number,
            body: { priceOverride: number | null; isAvailable: boolean }
        ) => request<OutletMenuItem>('PUT', `/outlets/${outletId}/menu-items/${menuItemId}`, body),
        unassign: (outletId: number, menuItemId: number) =>
            request<null>('DELETE', `/outlets/${outletId}/menu-items/${menuItemId}`),
        inventory: (id: number) => get<InventoryItem[]>(`/outlets/${id}/inventory`),
        movements: (id: number) =>
            get<InventoryMovement[]>(`/outlets/${id}/inventory/movements?limit=30`),
        adjust: (
            outletId: number,
            menuItemId: number,
            body: { quantityChange: number; reason: 'RESTOCK' | 'ADJUSTMENT'; note?: string }
        ) => request('POST', `/outlets/${outletId}/inventory/${menuItemId}/adjustments`, body),
        sales: async (id: number, page: number, range: DateRange) => {
            const payload = await request<Sale[]>(
                'GET',
                `/outlets/${id}/sales${query({ page, limit: 15, ...range })}`
            );
            return {
                data: payload.data,
                meta: payload.meta as { page: number; total: number; totalPages: number },
            };
        },
        createSale: (
            id: number,
            body: { items: { menuItemId: number; quantity: number }[]; idempotencyKey: string }
        ) => request<Sale>('POST', `/outlets/${id}/sales`, body),
    },
    menuItems: {
        list: (filter: { search?: string; category?: string } = {}) =>
            get<MenuItem[]>(`/menu-items${query(filter)}`),
        get: (id: number) => get<MenuItemDetail>(`/menu-items/${id}`),
        create: (body: {
            sku: string;
            name: string;
            category?: string | null;
            description?: string | null;
            basePrice: number;
        }) => request<MenuItem>('POST', '/menu-items', body),
        update: (id: number, body: Partial<Omit<MenuItem, 'id'>>) =>
            request<MenuItem>('PATCH', `/menu-items/${id}`, body),
    },
    sales: {
        get: (id: number) => get<Sale>(`/sales/${id}`),
    },
    reports: {
        revenue: async (range: DateRange) => {
            const payload = await request<OutletRevenue[]>(
                'GET',
                `/reports/revenue${query({ ...range })}`
            );
            return {
                data: payload.data,
                meta: payload.meta as { totalRevenue: number; saleCount: number },
            };
        },
        topItems: (range: DateRange) =>
            get<OutletTopItems[]>(`/reports/top-items${query({ ...range })}`),
    },
};

export const describeError = (error: unknown): string => {
    if (error instanceof ApiRequestError) {
        if (Array.isArray(error.details) && error.details.length > 0) {
            const parts = error.details.map((detail: Record<string, unknown>) => {
                if (detail.reason === 'INSUFFICIENT_STOCK') {
                    return `${detail.name}: only ${detail.available} left`;
                }
                if (detail.reason === 'UNAVAILABLE') return `${detail.name} is unavailable`;
                if (detail.reason === 'NOT_ASSIGNED')
                    return `Item ${detail.menuItemId} not on this menu`;
                if (detail.path !== undefined)
                    return `${detail.path || 'request'}: ${detail.message}`;
                return JSON.stringify(detail);
            });
            return `${error.message} — ${parts.join('; ')}`;
        }
        return error.message;
    }
    return error instanceof Error ? error.message : 'Unexpected error';
};
