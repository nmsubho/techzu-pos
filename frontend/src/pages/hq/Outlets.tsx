import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, describeError } from '../../api/client';
import { Badge, Notice, PageHeader } from '../../components/ui';
import {
    actionsClass,
    buttonClass,
    cardClass,
    codeClass,
    fieldClass,
    formClass,
    headingClass,
    inputClass,
    rowLinkClass,
    tableClass,
    twoColClass,
} from '../../lib/styles';
import { useOutlets } from '../../context/OutletsContext';

const Outlets = () => {
    const { outlets, error, reload } = useOutlets();
    const [form, setForm] = useState({ code: '', name: '', address: '' });
    const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
        null
    );

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setFeedback(null);
        try {
            const { data } = await api.outlets.create({
                code: form.code,
                name: form.name,
                address: form.address || undefined,
            });
            setForm({ code: '', name: '', address: '' });
            setFeedback({ tone: 'success', text: `Created ${data.name}` });
            await reload();
        } catch (err) {
            setFeedback({ tone: 'error', text: describeError(err) });
        }
    };

    const toggle = async (id: number, isActive: boolean) => {
        try {
            await api.outlets.update(id, { isActive });
            await reload();
        } catch (err) {
            setFeedback({ tone: 'error', text: describeError(err) });
        }
    };

    return (
        <>
            <PageHeader
                title="Outlets"
                subtitle="Locations that receive the HQ menu and record sales"
            />
            <Notice tone="error">{error}</Notice>
            <div className={twoColClass}>
                <section className={cardClass}>
                    <h2 className={headingClass}>All outlets</h2>
                    <table className={tableClass}>
                        <thead>
                            <tr>
                                <th>Outlet</th>
                                <th>Address</th>
                                <th>Status</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {outlets.map((outlet) => (
                                <tr key={outlet.id}>
                                    <td>
                                        <Link to={`/outlet/${outlet.id}/pos`} className={rowLinkClass}>
                                            {outlet.name}
                                        </Link>
                                        <span className={codeClass}>{outlet.code}</span>
                                    </td>
                                    <td>{outlet.address ?? '—'}</td>
                                    <td>
                                        <Badge tone={outlet.isActive ? 'ok' : 'neutral'}>
                                            {outlet.isActive ? 'Open' : 'Inactive'}
                                        </Badge>
                                    </td>
                                    <td className={actionsClass}>
                                        <button
                                            className={buttonClass({ variant: 'ghost', size: 'small' })}
                                            onClick={() => toggle(outlet.id, !outlet.isActive)}
                                        >
                                            {outlet.isActive ? 'Deactivate' : 'Activate'}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>

                <section className={cardClass}>
                    <h2 className={headingClass}>New outlet</h2>
                    <form className={formClass} onSubmit={submit}>
                        <label className={fieldClass}>
                            Code
                            <input
                                className={inputClass}
                                required
                                value={form.code}
                                onChange={(e) => setForm({ ...form, code: e.target.value })}
                                placeholder="MALL-02"
                                pattern="[A-Za-z0-9\-]{2,20}"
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
                            Address
                            <input
                                className={inputClass}
                                value={form.address}
                                onChange={(e) => setForm({ ...form, address: e.target.value })}
                            />
                        </label>
                        <Notice tone={feedback?.tone ?? 'info'}>{feedback?.text}</Notice>
                        <button className={buttonClass({ variant: 'primary' })}>Create outlet</button>
                    </form>
                </section>
            </div>
        </>
    );
};

export default Outlets;
