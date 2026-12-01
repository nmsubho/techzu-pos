import { useState } from 'react';
import { api } from '../../api/client';
import { DateRangeFilter, Empty, Loading, Notice, PageHeader } from '../../components/ui';
import {
    cardClass,
    codeClass,
    cx,
    headingClass,
    numClass,
    tableClass,
} from '../../lib/styles';
import { useAsync } from '../../hooks/useAsync';
import { money } from '../../lib/format';

const statClass = 'flex flex-col rounded-[10px] border border-border bg-surface px-5 py-4';
const statValueClass = 'text-2xl font-semibold tabular-nums';
const barColClass = 'hidden w-[22%] md:table-cell';

const Dashboard = () => {
    const [range, setRange] = useState({ from: '', to: '' });
    const revenue = useAsync(() => api.reports.revenue(range), [range.from, range.to]);
    const topItems = useAsync(() => api.reports.topItems(range), [range.from, range.to]);

    const maxRevenue = Math.max(1, ...(revenue.data?.data.map((row) => row.totalRevenue) ?? [0]));

    return (
        <>
            <PageHeader
                title="Sales overview"
                subtitle="Revenue and best sellers across every outlet"
                actions={<DateRangeFilter from={range.from} to={range.to} onChange={setRange} />}
            />

            <Notice tone="error">{revenue.error ?? topItems.error}</Notice>

            <section className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
                <div className={statClass}>
                    <span className="text-[0.8rem] text-muted">Total revenue</span>
                    <span className={statValueClass}>
                        {money(revenue.data?.meta.totalRevenue ?? 0)}
                    </span>
                </div>
                <div className={statClass}>
                    <span className="text-[0.8rem] text-muted">Sales</span>
                    <span className={statValueClass}>{revenue.data?.meta.saleCount ?? 0}</span>
                </div>
                <div className={statClass}>
                    <span className="text-[0.8rem] text-muted">Outlets</span>
                    <span className={statValueClass}>{revenue.data?.data.length ?? 0}</span>
                </div>
            </section>

            <section className={cardClass}>
                <h2 className={headingClass}>Revenue by outlet</h2>
                {revenue.loading && !revenue.data ? (
                    <Loading />
                ) : (
                    <table className={tableClass}>
                        <thead>
                            <tr>
                                <th>Outlet</th>
                                <th className={numClass}>Sales</th>
                                <th className={numClass}>Items sold</th>
                                <th className={numClass}>Avg. ticket</th>
                                <th className={numClass}>Revenue</th>
                                <th className={barColClass} aria-hidden="true" />
                            </tr>
                        </thead>
                        <tbody>
                            {revenue.data?.data.map((row) => (
                                <tr key={row.outletId}>
                                    <td>
                                        <strong>{row.outletName}</strong>
                                        <span className={codeClass}>{row.outletCode}</span>
                                    </td>
                                    <td className={numClass}>{row.saleCount}</td>
                                    <td className={numClass}>{row.itemsSold}</td>
                                    <td className={numClass}>{money(row.averageTicket)}</td>
                                    <td className={cx(numClass, 'font-semibold')}>{money(row.totalRevenue)}</td>
                                    <td className={barColClass} aria-hidden="true">
                                        <span
                                            className="block h-2 min-w-0.5 rounded bg-accent"
                                            style={{
                                                width: `${(row.totalRevenue / maxRevenue) * 100}%`,
                                            }}
                                        />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </section>

            <section>
                <h2 className={headingClass}>Top 5 items per outlet</h2>
                {topItems.loading && !topItems.data ? (
                    <Loading />
                ) : (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
                        {topItems.data?.map((outlet) => (
                            <article className={cardClass} key={outlet.outletId}>
                                <h3 className="mb-3 text-[0.98rem] font-semibold tracking-tight">
                                    {outlet.outletName}{' '}
                                    <span className={codeClass}>{outlet.outletCode}</span>
                                </h3>
                                {outlet.items.length === 0 ? (
                                    <Empty>No sales in this period</Empty>
                                ) : (
                                    <ol className="tabular-nums">
                                        {outlet.items.map((item) => (
                                            <li
                                                key={item.menuItemId}
                                                className="grid grid-cols-[1.6rem_1fr_auto_auto] items-center gap-2.5 border-b border-border py-1.5 last:border-b-0"
                                            >
                                                <span className="grid size-6.5 place-items-center rounded-full bg-accent-soft text-[0.8rem] font-bold text-accent-strong">{item.rank}</span>
                                                <span>{item.name}</span>
                                                <span className="text-sm text-muted">
                                                    {item.quantitySold} sold
                                                </span>
                                                <span className="min-w-18 text-right font-semibold">
                                                    {money(item.revenue)}
                                                </span>
                                            </li>
                                        ))}
                                    </ol>
                                )}
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </>
    );
};

export default Dashboard;
