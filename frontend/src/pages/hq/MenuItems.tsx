import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, describeError } from '../../api/client';
import { Badge, Empty, Loading, Notice, PageHeader } from '../../components/ui';
import {
    cx,
    buttonClass,
    cardClass,
    codeClass,
    fieldClass,
    formClass,
    headingClass,
    inputClass,
    numClass,
    rowLinkClass,
    tableClass,
    twoColClass,
} from '../../lib/styles';
import { useAsync } from '../../hooks/useAsync';
import { money } from '../../lib/format';

const emptyForm = { sku: '', name: '', category: '', description: '', basePrice: '' };

const MenuItems = () => {
    const [search, setSearch] = useState('');
    const items = useAsync(
        () => api.menuItems.list({ search: search.trim() || undefined }),
        [search]
    );
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
        null
    );

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setFeedback(null);
        try {
            const { data } = await api.menuItems.create({
                sku: form.sku,
                name: form.name,
                category: form.category || null,
                description: form.description || null,
                basePrice: Number(form.basePrice),
            });
            setForm(emptyForm);
            setFeedback({
                tone: 'success',
                text: `Created ${data.name}. Open it to assign outlets.`,
            });
            await items.reload();
        } catch (error) {
            setFeedback({ tone: 'error', text: describeError(error) });
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <PageHeader
                title="Master menu"
                subtitle="Items defined by HQ and assigned to outlets"
            />

            <div className={twoColClass}>
                <section className={cardClass}>
                    <div className="mb-3 flex items-center justify-between gap-4">
                        <h2 className="text-[1.05rem] font-semibold tracking-tight">Items</h2>
                        <input
                            className={cx(inputClass, 'max-w-60')}
                            type="search"
                            placeholder="Search name or SKU"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            aria-label="Search menu items"
                        />
                    </div>
                    <Notice tone="error">{items.error}</Notice>
                    {items.loading && !items.data ? (
                        <Loading />
                    ) : items.data?.length === 0 ? (
                        <Empty>No menu items match</Empty>
                    ) : (
                        <table className={tableClass}>
                            <thead>
                                <tr>
                                    <th>Item</th>
                                    <th>Category</th>
                                    <th className={numClass}>Base price</th>
                                    <th className={numClass}>Outlets</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.data?.map((item) => (
                                    <tr key={item.id}>
                                        <td>
                                            <Link to={`/hq/menu/${item.id}`} className={rowLinkClass}>
                                                {item.name}
                                            </Link>
                                            <span className={codeClass}>{item.sku}</span>
                                        </td>
                                        <td>{item.category ?? '—'}</td>
                                        <td className={numClass}>{money(item.basePrice)}</td>
                                        <td className={numClass}>{item.assignedOutletCount ?? 0}</td>
                                        <td>
                                            <Badge tone={item.isActive ? 'ok' : 'neutral'}>
                                                {item.isActive ? 'Active' : 'Inactive'}
                                            </Badge>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </section>

                <section className={cardClass}>
                    <h2 className={headingClass}>New menu item</h2>
                    <form className={formClass} onSubmit={submit}>
                        <label className={fieldClass}>
                            SKU
                            <input
                                className={inputClass}
                                required
                                value={form.sku}
                                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                                placeholder="BEV-LAT"
                                pattern="[A-Za-z0-9\-]{2,40}"
                            />
                        </label>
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
                        <label className={fieldClass}>
                            Description
                            <textarea
                                className={inputClass}
                                rows={2}
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                            />
                        </label>
                        <Notice tone={feedback?.tone ?? 'info'}>{feedback?.text}</Notice>
                        <button className={buttonClass({ variant: 'primary' })} disabled={saving}>
                            {saving ? 'Saving…' : 'Create item'}
                        </button>
                    </form>
                </section>
            </div>
        </>
    );
};

export default MenuItems;
