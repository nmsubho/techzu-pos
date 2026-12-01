export const cx = (...classes: (string | false | null | undefined)[]) =>
    classes.filter(Boolean).join(' ');

type ButtonVariant = 'default' | 'primary' | 'ghost';
type ButtonSize = 'small' | 'medium' | 'large';

const buttonVariants: Record<ButtonVariant, string> = {
    default: 'border-border bg-surface enabled:hover:bg-surface-alt',
    primary: 'border-accent bg-accent text-white enabled:hover:bg-accent-strong',
    ghost: 'border-transparent bg-transparent text-muted enabled:hover:bg-surface-alt',
};

const buttonSizes: Record<ButtonSize, string> = {
    small: 'px-2.5 py-1 text-sm',
    medium: 'px-3.5 py-2',
    large: 'px-4 py-3 text-lg',
};

export const buttonClass = ({
    variant = 'default',
    size = 'medium',
    block = false,
}: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean } = {}) =>
    cx(
        'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        buttonVariants[variant],
        buttonSizes[size],
        block && 'w-full'
    );

export const inputClass =
    'w-full rounded-lg border border-border bg-surface px-2.5 py-2 placeholder:text-muted/70';

export const compactInputClass =
    'w-26 rounded-lg border border-border bg-surface px-2 py-1 text-right placeholder:text-muted/70';

export const formClass = 'flex flex-col gap-3.5';

export const fieldClass = 'flex flex-col gap-1 text-sm font-medium';

export const checkboxLabelClass = 'inline-flex items-center gap-2 text-sm';

export const cardClass =
    'min-w-0 rounded-[10px] border border-border bg-surface px-5 py-4 shadow-card';

export const twoColClass = 'grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]';

export const headingClass = 'mb-3 text-[1.05rem] font-semibold tracking-tight';

export const tableClass = cx(
    'block w-full border-collapse overflow-x-auto tabular-nums md:table',
    '[&_th]:border-b [&_th]:border-border [&_th]:px-2.5 [&_th]:py-2 [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wider [&_th]:text-muted',
    '[&_td]:border-b [&_td]:border-border [&_td]:px-2.5 [&_td]:py-2.5 [&_td]:align-middle',
    '[&_tr:last-child>td]:border-b-0'
);

export const compactTableClass = cx(tableClass, '[&_td]:py-1.5 [&_td]:text-[0.9rem]');

export const numClass = 'text-right!';

export const actionsClass = 'space-x-1.5 whitespace-nowrap text-right!';

export const codeClass = 'ml-2 inline-block font-mono text-xs text-muted first:ml-0';

export const rowLinkClass = 'font-semibold text-accent no-underline hover:underline';
