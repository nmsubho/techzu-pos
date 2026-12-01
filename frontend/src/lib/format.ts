const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const dateTime = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export const money = (value: number) => currency.format(value);

export const formatDateTime = (value: string) => dateTime.format(new Date(value));

export const stockTone = (quantity: number) =>
    quantity === 0 ? 'danger' : quantity < 10 ? 'warn' : 'ok';

export const newIdempotencyKey = (outletCode: string) =>
    `${outletCode}-${crypto.randomUUID()}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
