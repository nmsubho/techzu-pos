import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, describeError } from '../../api/client';
import type { Assignment, MenuItemDetail as MenuItemDetailData, Outlet } from '../../api/types';
import { Badge, Loading, Notice, PageHeader } from '../../components/ui';
import {
    actionsClass,
    buttonClass,
    cardClass,
    checkboxLabelClass,
    codeClass,
    compactInputClass,
    fieldClass,
    formClass,
    headingClass,
    inputClass,
    numClass,
    tableClass,
    twoColClass,
} from '../../lib/styles';
import { useOutlets } from '../../context/OutletsContext';
import { useAsync } from '../../hooks/useAsync';
import { money, stockTone } from '../../lib/format';

interface RowProps {
    outlet: Outlet;
    menuItemId: number;
    basePrice: number;
    assignment?: Assignment;
    onChanged: () => Promise<void>;
}

const AssignmentRow = ({ outlet, menuItemId, basePrice, assignment, onChanged }: RowProps) => {
    const [override, setOverride] = useState(assignment?.priceOverride?.toString() ?? '');
    const [available, setAvailable] = useState(assignment?.isAvailable ?? true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const run = async (action: () => Promise<unknown>) => {
        setBusy(true);
        setError(null);
        try {
            await action();
            await onChanged();
        } catch (err) {
            setError(describeError(err));
        } finally {
            setBusy(false);
        }
    };

    const save = () =>
        run(() =>
            api.outlets.assign(outlet.id, menuItemId, {
                priceOverride: override === '' ? null : Number(override),
                isAvailable: available,
            })
        );

    const dirty =
        assignment &&
        ((assignment.priceOverride?.toString() ?? '') !== override ||
            assignment.isAvailable !== available);

    return (
        <tr>
            <td>
                <strong>{outlet.name}</strong>
                <span className={codeClass}>{outlet.code}</span>
                {error && <div className="text-[0.8rem] text-danger">{error}</div>}
            </td>
            <td>
                {assignment ? (
                    <Badge tone="ok">Assigned</Badge>
                ) : (
                    <Badge tone="neutral">Not assigned</Badge>
                )}
            </td>
            <td className={numClass}>
                <input
                    className={compactInputClass}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder={basePrice.toFixed(2)}
                    value={override}
                    onChange={(e) => setOverride(e.target.value)}
                    aria-label={`Price override for ${outlet.name}`}
                />
            </td>
            <td>
                <label className={checkboxLabelClass}>
                    <input
                        type="checkbox"
                        checked={available}
                        onChange={(e) => setAvailable(e.target.checked)}
                    />
                    Available
                </label>
            </td>
            <td className={numClass}>
                {assignment ? (
                    <Badge tone={stockTone(assignment.stock)}>{assignment.stock}</Badge>
                ) : (
                    '—'
                )}
            </td>
            <td className={actionsClass}>
                {assignment ? (
                    <>
                        <button className={buttonClass({ size: 'small' })} disabled={busy || !dirty} onClick={save}>
                            Save
                        </button>
                        <button
                            className={buttonClass({ variant: 'ghost', size: 'small' })}
                            disabled={busy}
                            onClick={() => run(() => api.outlets.unassign(outlet.id, menuItemId))}
                        >
                            Remove
                        </button>
                    </>
                ) : (
                    <button
                        className={buttonClass({ variant: 'primary', size: 'small' })}
                        disabled={busy || !outlet.isActive}
                        onClick={save}
                    >
                        Assign
                    </button>
                )}
            </td>
        </tr>
    );
};

const DetailsForm = ({
    item,
    onSaved,
}: {
    item: MenuItemDetailData;
    onSaved: () => Promise<void>;
}) => {
    const [form, setForm] = useState({
        name: item.name,
        category: item.category ?? '',
        basePrice: item.basePrice.toString(),
        isActive: item.isActive,
    });
    const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
        null
    );

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setFeedback(null);
        try {
            await api.menuItems.update(item.id, {
                name: form.name,
                category: form.category || null,
                basePrice: Number(form.basePrice),
                isActive: form.isActive,
            });
            await onSaved();
        } catch (error) {
            setFeedback({ tone: 'error', text: describeError(error) });
        }
    };

    return (
        <form className={formClass} onSubmit={submit}>
            <label className={fieldClass}>
                Name
                <input
                    className={inputClass}
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
            </label>
            <label className={fieldClass}>
                Category
                <input
                    className={inputClass}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
            </label>
            <label className={fieldClass}>
                Base price
                <input
                    className={inputClass}
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.basePrice}
                    onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
                />
            </label>
            <label className={checkboxLabelClass}>
                <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                Active on the master menu
            </label>
            <Notice tone={feedback?.tone ?? 'info'}>{feedback?.text}</Notice>
            <button className={buttonClass({ variant: 'primary' })}>Save changes</button>
        </form>
    );
};

const assignmentKey = (outletId: number, assignment?: Assignment) =>
    assignment
        ? `${outletId}:${assignment.priceOverride}:${assignment.isAvailable}`
        : `${outletId}:none`;

const MenuItemDetail = () => {
    const menuItemId = Number(useParams().menuItemId);
    const { outlets } = useOutlets();
    const item = useAsync(() => api.menuItems.get(menuItemId), [menuItemId]);
    const [saved, setSaved] = useState(false);

    if (item.loading && !item.data) return <Loading />;
    if (!item.data) return <Notice tone="error">{item.error ?? 'Menu item not found'}</Notice>;

    const data = item.data;
    const assignments = new Map(data.assignments.map((a) => [a.outletId, a]));
    const detailsKey = `${data.name}:${data.category}:${data.basePrice}:${data.isActive}`;

    return (
        <>
            <PageHeader
                title={data.name}
                subtitle={
                    <>
                        <Link to="/hq/menu">Master menu</Link> /{' '}
                        <span className={codeClass}>{data.sku}</span>
                    </>
                }
            />

            <div className={twoColClass}>
                <section className={cardClass}>
                    <h2 className={headingClass}>Outlet assignment &amp; pricing</h2>
                    <p className="text-sm text-muted">
                        Leave the override empty to use the base price of {money(data.basePrice)}.
                    </p>
                    <table className={tableClass}>
                        <thead>
                            <tr>
                                <th>Outlet</th>
                                <th>Status</th>
                                <th className={numClass}>Price override</th>
                                <th>Availability</th>
                                <th className={numClass}>Stock</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {outlets.map((outlet) => (
                                <AssignmentRow
                                    key={assignmentKey(outlet.id, assignments.get(outlet.id))}
                                    outlet={outlet}
                                    menuItemId={menuItemId}
                                    basePrice={data.basePrice}
                                    assignment={assignments.get(outlet.id)}
                                    onChanged={item.reload}
                                />
                            ))}
                        </tbody>
                    </table>
                </section>

                <section className={cardClass}>
                    <h2 className={headingClass}>Details</h2>
                    <DetailsForm
                        key={detailsKey}
                        item={data}
                        onSaved={async () => {
                            await item.reload();
                            setSaved(true);
                        }}
                    />
                    {saved && <Notice tone="success">Saved</Notice>}
                </section>
            </div>
        </>
    );
};

export default MenuItemDetail;
