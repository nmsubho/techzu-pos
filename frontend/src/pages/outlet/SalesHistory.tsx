import { Fragment, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { Sale } from '../../api/types';
import { DateRangeFilter, Empty, Loading, Notice, PageHeader } from '../../components/ui';
import {
    buttonClass,
    cardClass,
    codeClass,
    cx,
    numClass,
    tableClass,
} from '../../lib/styles';
import { useOutlets } from '../../context/outlets';
import { useAsync } from '../../hooks/useAsync';
import { formatDateTime, money } from '../../lib/format';

const SalesHistory = () => {
    const outletId = Number(useParams().outletId);
    return <OutletSalesHistory key={outletId} outletId={outletId} />;
};

const OutletSalesHistory = ({ outletId }: { outletId: number }) => {
    const outlet = useOutlets().outlets.find((o) => o.id === outletId);
    const [page, setPage] = useState(1);
    const [range, setRange] = useState({ from: '', to: '' });
    const sales = useAsync(
        () => api.outlets.sales(outletId, page, range),
        [outletId, page, range.from, range.to]
    );
    const [expanded, setExpanded] = useState<Sale | null>(null);

    const toggle = async (sale: Sale) => {
        if (expanded?.id === sale.id) {
            setExpanded(null);
            return;
        }
        setExpanded(await api.sales.get(sale.id));
    };

    return (
        <>
            <PageHeader
                title="Sales history"
                subtitle={outlet?.name}
                actions={
                    <DateRangeFilter
                        from={range.from}
                        to={range.to}
                        onChange={(next) => {
                            setRange(next);
                            setPage(1);
                        }}
                    />
                }
            />
            <Notice tone="error">{sales.error}</Notice>
            <section className={cardClass}>
                {sales.loading && !sales.data ? (
                    <Loading />
                ) : sales.data?.data.length === 0 ? (
                    <Empty>No sales recorded</Empty>
                ) : (
                    <table className={tableClass}>
                        <thead>
                            <tr>
                                <th>Receipt</th>
                                <th>Time</th>
                                <th className={numClass}>Items</th>
                                <th className={numClass}>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {sales.data?.data.map((sale) => (
                                <Fragment key={sale.id}>
                                    <tr
                                        className="cursor-pointer hover:[&>td]:bg-surface-alt"
                                        onClick={() => toggle(sale)}
                                    >
                                        <td>
                                            <span className={cx(codeClass, 'font-semibold')}>
                                                {sale.receiptCode}
                                            </span>
                                        </td>
                                        <td>{formatDateTime(sale.createdAt)}</td>
                                        <td className={numClass}>{sale.itemCount}</td>
                                        <td className={cx(numClass, 'font-semibold')}>
                                            {money(sale.totalAmount)}
                                        </td>
                                    </tr>
                                    {expanded?.id === sale.id && (
                                        <tr className="[&>td]:bg-surface-alt">
                                            <td colSpan={4}>
                                                <ul>
                                                    {expanded.items?.map((line) => (
                                                        <li
                                                            key={line.menuItemId}
                                                            className="flex justify-between py-1 tabular-nums"
                                                        >
                                                            <span>
                                                                {line.quantity} × {line.itemName} @{' '}
                                                                {money(line.unitPrice)}
                                                            </span>
                                                            <span>{money(line.lineTotal)}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            ))}
                        </tbody>
                    </table>
                )}
                {sales.data && sales.data.meta.totalPages > 1 && (
                    <div className="mt-3 flex items-center justify-between">
                        <button
                            className={buttonClass({ size: 'small' })}
                            disabled={page <= 1}
                            onClick={() => setPage(page - 1)}
                        >
                            Previous
                        </button>
                        <span className="text-sm text-muted">
                            Page {sales.data.meta.page} of {sales.data.meta.totalPages} ·{' '}
                            {sales.data.meta.total} sales
                        </span>
                        <button
                            className={buttonClass({ size: 'small' })}
                            disabled={page >= sales.data.meta.totalPages}
                            onClick={() => setPage(page + 1)}
                        >
                            Next
                        </button>
                    </div>
                )}
            </section>
        </>
    );
};

export default SalesHistory;
