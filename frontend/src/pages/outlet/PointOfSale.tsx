import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, describeError } from '../../api/client';
import type { OutletMenuItem, Sale } from '../../api/types';
import { Empty, Loading, Notice, PageHeader } from '../../components/ui';
import {
    buttonClass,
    cardClass,
    cx,
} from '../../lib/styles';
import { useOutlets } from '../../context/OutletsContext';
import { useAsync } from '../../hooks/useAsync';
import { formatDateTime, money, newIdempotencyKey } from '../../lib/format';

const receiptLineClass = 'flex justify-between py-1 tabular-nums';
const totalClass =
    'flex items-baseline justify-between pt-1 text-lg [&_strong]:text-2xl [&_strong]:tabular-nums';
const stepperButtonClass =
    'size-8 cursor-pointer bg-surface-alt disabled:cursor-not-allowed disabled:opacity-40';

const Receipt = ({ sale, onClose }: { sale: Sale; onClose: () => void }) => (
    <div className="flex flex-col gap-3.5" role="status">
        <div className="flex flex-col items-center border-b border-dashed border-border pb-3">
            <span className="text-sm text-muted">Receipt</span>
            <strong className="font-mono text-xl">{sale.receiptCode}</strong>
            <span className="text-sm text-muted">{formatDateTime(sale.createdAt)}</span>
        </div>
        <ul>
            {sale.items?.map((line) => (
                <li key={line.menuItemId} className={receiptLineClass}>
                    <span>
                        {line.quantity} × {line.itemName}
                    </span>
                    <span>{money(line.lineTotal)}</span>
                </li>
            ))}
        </ul>
        <div className={totalClass}>
            <span>Total</span>
            <strong>{money(sale.totalAmount)}</strong>
        </div>
        <button className={buttonClass({ variant: 'primary', block: true })} onClick={onClose}>
            New sale
        </button>
    </div>
);

const PointOfSaleScreen = ({ outletId }: { outletId: number }) => {
    const { outlets } = useOutlets();
    const outlet = outlets.find((o) => o.id === outletId);
    const menu = useAsync(() => api.outlets.menu(outletId), [outletId]);

    const [cart, setCart] = useState<Map<number, number>>(new Map());
    const [idempotencyKey, setIdempotencyKey] = useState(() => newIdempotencyKey(String(outletId)));
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [receipt, setReceipt] = useState<Sale | null>(null);
    const [category, setCategory] = useState<string>('All');

    const menuById = useMemo(
        () => new Map((menu.data ?? []).map((item) => [item.menuItemId, item])),
        [menu.data]
    );
    const categories = useMemo(
        () => ['All', ...new Set((menu.data ?? []).map((item) => item.category ?? 'Other'))],
        [menu.data]
    );

    const resetCart = () => {
        setCart(new Map());
        setIdempotencyKey(newIdempotencyKey(outlet?.code ?? String(outletId)));
        setError(null);
    };

    const changeQuantity = (item: OutletMenuItem, delta: number) => {
        setReceipt(null);
        setCart((current) => {
            const next = new Map(current);
            const quantity = Math.min(item.stock, (next.get(item.menuItemId) ?? 0) + delta);
            if (quantity <= 0) next.delete(item.menuItemId);
            else next.set(item.menuItemId, quantity);
            return next;
        });
    };

    const lines = [...cart.entries()]
        .map(([menuItemId, quantity]) => ({ item: menuById.get(menuItemId), quantity }))
        .filter((line): line is { item: OutletMenuItem; quantity: number } => Boolean(line.item));
    const total =
        lines.reduce((sum, line) => sum + Math.round(line.item.price * 100) * line.quantity, 0) /
        100;

    const checkout = async () => {
        setSubmitting(true);
        setError(null);
        try {
            const { data } = await api.outlets.createSale(outletId, {
                items: lines.map((line) => ({
                    menuItemId: line.item.menuItemId,
                    quantity: line.quantity,
                })),
                idempotencyKey,
            });
            setReceipt(data);
            resetCart();
            await menu.reload();
        } catch (err) {
            setError(describeError(err));
            await menu.reload();
        } finally {
            setSubmitting(false);
        }
    };

    const visible = (menu.data ?? []).filter(
        (item) => category === 'All' || (item.category ?? 'Other') === category
    );

    return (
        <>
            <PageHeader
                title="Point of sale"
                subtitle={outlet ? `${outlet.name} · ${outlet.code}` : undefined}
            />
            <Notice tone="error">{menu.error}</Notice>
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
                <section>
                    <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Categories">
                        {categories.map((name) => (
                            <button
                                key={name}
                                role="tab"
                                aria-selected={category === name}
                                className={cx(
                                    'cursor-pointer rounded-full border px-3.5 py-1 text-[0.88rem]',
                                    category === name
                                        ? 'border-text bg-text text-white'
                                        : 'border-border bg-surface'
                                )}
                                onClick={() => setCategory(name)}
                            >
                                {name}
                            </button>
                        ))}
                    </div>
                    {menu.loading && !menu.data ? (
                        <Loading />
                    ) : visible.length === 0 ? (
                        <Empty>No items are assigned to this outlet yet</Empty>
                    ) : (
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3">
                            {visible.map((item) => {
                                const inCart = cart.get(item.menuItemId) ?? 0;
                                const soldOut = item.stock === 0;
                                return (
                                    <button
                                        key={item.menuItemId}
                                        className={cx(
                                            'relative flex min-h-28 cursor-pointer flex-col items-start gap-1 rounded-[10px] border p-3.5 text-left shadow-card transition enabled:hover:border-accent enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55',
                                            inCart
                                                ? 'border-accent bg-accent-soft'
                                                : 'border-border bg-surface'
                                        )}
                                        disabled={soldOut || inCart >= item.stock}
                                        onClick={() => changeQuantity(item, 1)}
                                    >
                                        <span className="font-semibold">{item.name}</span>
                                        <span className="tabular-nums">
                                            {money(item.price)}
                                            {item.priceOverride !== null &&
                                                item.priceOverride !== item.basePrice && (
                                                    <s className="ml-1.5 text-sm text-muted">
                                                        {' '}
                                                        {money(item.basePrice)}
                                                    </s>
                                                )}
                                        </span>
                                        <span
                                            className={cx(
                                                'mt-auto text-xs',
                                                soldOut
                                                    ? 'text-danger'
                                                    : item.stock < 10
                                                      ? 'text-warn'
                                                      : 'text-muted'
                                            )}
                                        >
                                            {soldOut ? 'Sold out' : `${item.stock - inCart} left`}
                                        </span>
                                        {inCart > 0 && (
                                            <span className="absolute top-2.5 right-2.5 grid h-6.5 min-w-6.5 place-items-center rounded-full bg-accent px-1.5 text-[0.8rem] font-bold text-white">{inCart}</span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                <aside className={cx(cardClass, 'flex flex-col gap-3.5 lg:sticky lg:top-6')}>
                    {receipt ? (
                        <Receipt sale={receipt} onClose={() => setReceipt(null)} />
                    ) : (
                        <>
                            <h2 className="text-[1.05rem] font-semibold tracking-tight">Current order</h2>
                            {lines.length === 0 ? (
                                <Empty>Tap items to add them</Empty>
                            ) : (
                                <ul>
                                    {lines.map(({ item, quantity }) => (
                                        <li
                                            key={item.menuItemId}
                                            className="grid grid-cols-[1fr_auto_4.5rem] items-center gap-2.5 border-b border-border py-2"
                                        >
                                            <div className="flex flex-col">
                                                <strong>{item.name}</strong>
                                                <span className="text-sm text-muted">
                                                    {money(item.price)} each
                                                </span>
                                            </div>
                                            <div className="inline-flex items-center overflow-hidden rounded-lg border border-border">
                                                <button
                                                    className={stepperButtonClass}
                                                    aria-label={`Remove one ${item.name}`}
                                                    onClick={() => changeQuantity(item, -1)}
                                                >
                                                    −
                                                </button>
                                                <span className="min-w-8 text-center tabular-nums">{quantity}</span>
                                                <button
                                                    className={stepperButtonClass}
                                                    aria-label={`Add one ${item.name}`}
                                                    disabled={quantity >= item.stock}
                                                    onClick={() => changeQuantity(item, 1)}
                                                >
                                                    +
                                                </button>
                                            </div>
                                            <span className="text-right tabular-nums">
                                                {money(item.price * quantity)}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <div className={totalClass}>
                                <span>Total</span>
                                <strong>{money(total)}</strong>
                            </div>
                            <Notice tone="error">{error}</Notice>
                            <button
                                className={buttonClass({ variant: 'primary', size: 'large', block: true })}
                                disabled={lines.length === 0 || submitting || !outlet?.isActive}
                                onClick={checkout}
                            >
                                {submitting ? 'Processing…' : `Charge ${money(total)}`}
                            </button>
                            {lines.length > 0 && (
                                <button
                                    className={buttonClass({ variant: 'ghost', block: true })}
                                    onClick={resetCart}
                                    disabled={submitting}
                                >
                                    Clear order
                                </button>
                            )}
                        </>
                    )}
                </aside>
            </div>
        </>
    );
};

const PointOfSale = () => {
    const outletId = Number(useParams().outletId);
    return <PointOfSaleScreen key={outletId} outletId={outletId} />;
};

export default PointOfSale;
