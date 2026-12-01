import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, describeError } from '../../api/client';
import type { InventoryItem } from '../../api/types';
import { Badge, Empty, Loading, Notice, PageHeader } from '../../components/ui';
import {
    actionsClass,
    buttonClass,
    cardClass,
    codeClass,
    compactInputClass,
    compactTableClass,
    cx,
    headingClass,
    numClass,
    tableClass,
} from '../../lib/styles';
import { useOutlets } from '../../context/outlets';
import { useAsync } from '../../hooks/useAsync';
import { formatDateTime, stockTone } from '../../lib/format';

const AdjustRow = ({
    item,
    outletId,
    onDone,
}: {
    item: InventoryItem;
    outletId: number;
    onDone: (message: string, tone: 'success' | 'error') => Promise<void>;
}) => {
    const [amount, setAmount] = useState('');
    const [busy, setBusy] = useState(false);

    const apply = async (reason: 'RESTOCK' | 'ADJUSTMENT', sign: 1 | -1) => {
        const value = Number(amount);
        if (!Number.isInteger(value) || value <= 0) return;
        setBusy(true);
        try {
            await api.outlets.adjust(outletId, item.menuItemId, {
                quantityChange: sign * value,
                reason,
            });
            setAmount('');
            await onDone(`${item.name}: ${sign > 0 ? '+' : '−'}${value}`, 'success');
        } catch (error) {
            await onDone(describeError(error), 'error');
        } finally {
            setBusy(false);
        }
    };

    return (
        <tr>
            <td>
                <strong>{item.name}</strong>
                <span className={codeClass}>{item.sku}</span>
            </td>
            <td>{item.category ?? '—'}</td>
            <td className={numClass}>
                <Badge tone={stockTone(item.quantity)}>{item.quantity}</Badge>
            </td>
            <td>{item.isAvailable ? 'On menu' : <span className="text-muted">Hidden</span>}</td>
            <td className={actionsClass}>
                <input
                    className={compactInputClass}
                    type="number"
                    min="1"
                    step="1"
                    placeholder="Qty"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    aria-label={`Quantity for ${item.name}`}
                />
                <button
                    className={buttonClass({ variant: 'primary', size: 'small' })}
                    disabled={busy || !amount}
                    onClick={() => apply('RESTOCK', 1)}
                >
                    Restock
                </button>
                <button
                    className={buttonClass({ variant: 'ghost', size: 'small' })}
                    disabled={busy || !amount}
                    onClick={() => apply('ADJUSTMENT', -1)}
                >
                    Write off
                </button>
            </td>
        </tr>
    );
};

const Inventory = () => {
    const outletId = Number(useParams().outletId);
    return <OutletInventory key={outletId} outletId={outletId} />;
};

const OutletInventory = ({ outletId }: { outletId: number }) => {
    const outlet = useOutlets().outlets.find((o) => o.id === outletId);
    const inventory = useAsync(() => api.outlets.inventory(outletId), [outletId]);
    const movements = useAsync(() => api.outlets.movements(outletId), [outletId]);
    const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
        null
    );

    const onDone = async (text: string, tone: 'success' | 'error') => {
        setFeedback({ text, tone });
        await Promise.all([inventory.reload(), movements.reload()]);
    };

    return (
        <>
            <PageHeader
                title="Inventory"
                subtitle={outlet ? `${outlet.name} · stock per menu item` : undefined}
            />
            <Notice tone="error">{inventory.error}</Notice>
            <Notice tone={feedback?.tone ?? 'info'}>{feedback?.text}</Notice>
            <section className={cardClass}>
                {inventory.loading && !inventory.data ? (
                    <Loading />
                ) : inventory.data?.length === 0 ? (
                    <Empty>No items are assigned to this outlet</Empty>
                ) : (
                    <table className={tableClass}>
                        <thead>
                            <tr>
                                <th>Item</th>
                                <th>Category</th>
                                <th className={numClass}>On hand</th>
                                <th>Menu</th>
                                <th className={actionsClass}>Adjust</th>
                            </tr>
                        </thead>
                        <tbody>
                            {inventory.data?.map((item) => (
                                <AdjustRow
                                    key={item.menuItemId}
                                    item={item}
                                    outletId={outletId}
                                    onDone={onDone}
                                />
                            ))}
                        </tbody>
                    </table>
                )}
            </section>

            <section className={cardClass}>
                <h2 className={headingClass}>Recent movements</h2>
                {movements.data?.length === 0 ? (
                    <Empty>No stock movements yet</Empty>
                ) : (
                    <table className={compactTableClass}>
                        <thead>
                            <tr>
                                <th>When</th>
                                <th>Item</th>
                                <th>Reason</th>
                                <th className={numClass}>Change</th>
                                <th className={numClass}>After</th>
                            </tr>
                        </thead>
                        <tbody>
                            {movements.data?.map((movement) => (
                                <tr key={movement.id}>
                                    <td>{formatDateTime(movement.createdAt)}</td>
                                    <td>{movement.name}</td>
                                    <td>
                                        <Badge
                                            tone={
                                                movement.reason === 'RESTOCK'
                                                    ? 'ok'
                                                    : movement.reason === 'SALE'
                                                      ? 'neutral'
                                                      : 'warn'
                                            }
                                        >
                                            {movement.reason.toLowerCase()}
                                        </Badge>
                                    </td>
                                    <td
                                        className={cx(
                                            numClass,
                                            movement.quantityChange < 0 ? 'text-danger' : 'text-ok'
                                        )}
                                    >
                                        {movement.quantityChange > 0
                                            ? `+${movement.quantityChange}`
                                            : movement.quantityChange}
                                    </td>
                                    <td className={numClass}>{movement.quantityAfter}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </section>
        </>
    );
};

export default Inventory;
