import type { ReactNode } from 'react';
import { buttonClass, cx, inputClass } from '../lib/styles';

export const PageHeader = ({
    title,
    subtitle,
    actions,
}: {
    title: string;
    subtitle?: ReactNode;
    actions?: ReactNode;
}) => (
    <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            {subtitle && (
                <p className="mt-0.5 text-muted [&_a]:text-accent [&_a]:underline">{subtitle}</p>
            )}
        </div>
        {actions && <div>{actions}</div>}
    </header>
);

const noticeTones = {
    error: 'bg-danger-soft text-danger',
    success: 'bg-ok-soft text-ok',
    info: 'bg-accent-soft text-accent-strong',
};

export const Notice = ({
    tone,
    children,
}: {
    tone: 'error' | 'success' | 'info';
    children: ReactNode;
}) =>
    children ? (
        <div
            className={cx('rounded-lg px-3.5 py-2.5 text-[0.9rem]', noticeTones[tone])}
            role={tone === 'error' ? 'alert' : 'status'}
        >
            {children}
        </div>
    ) : null;

export const Loading = () => <div className="p-6 text-center text-muted">Loading…</div>;

export const Empty = ({ children }: { children: ReactNode }) => (
    <div className="p-6 text-center text-muted">{children}</div>
);

const badgeTones = {
    ok: 'bg-ok-soft text-ok',
    warn: 'bg-warn-soft text-warn',
    danger: 'bg-danger-soft text-danger',
    neutral: 'bg-surface-alt text-muted',
};

export const Badge = ({
    tone,
    children,
}: {
    tone: 'ok' | 'warn' | 'danger' | 'neutral';
    children: ReactNode;
}) => (
    <span
        className={cx(
            'inline-block rounded-full px-2 py-0.5 text-xs font-semibold capitalize',
            badgeTones[tone]
        )}
    >
        {children}
    </span>
);

export const DateRangeFilter = ({
    from,
    to,
    onChange,
}: {
    from: string;
    to: string;
    onChange: (range: { from: string; to: string }) => void;
}) => (
    <div className="flex items-end gap-2.5">
        <label className="flex flex-col gap-0.5 text-xs text-muted">
            From
            <input
                className={cx(inputClass, 'text-text')}
                type="date"
                value={from}
                max={to || undefined}
                onChange={(e) => onChange({ from: e.target.value, to })}
            />
        </label>
        <label className="flex flex-col gap-0.5 text-xs text-muted">
            To
            <input
                className={cx(inputClass, 'text-text')}
                type="date"
                value={to}
                min={from || undefined}
                onChange={(e) => onChange({ from, to: e.target.value })}
            />
        </label>
        {(from || to) && (
            <button
                type="button"
                className={buttonClass({ variant: 'ghost' })}
                onClick={() => onChange({ from: '', to: '' })}
            >
                Clear
            </button>
        )}
    </div>
);
