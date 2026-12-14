import type { ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors',
  {
    variants: {
      variant: {
        default: 'reui-badge-muted',
        primary: 'reui-badge-primary',
        success: 'reui-badge-success',
        warning: 'reui-badge-warning',
        danger: 'reui-badge-danger',
        blue: 'reui-badge-blue',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface ReuiBadgeProps extends VariantProps<typeof badgeVariants> {
  children: ReactNode;
  className?: string;
}

export function ReuiBadge({ variant, className, children }: ReuiBadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)}>{children}</span>;
}

export function ReuiFrame({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn('reui-frame', className)}>{children}</div>;
}

export function ReuiPanel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn('reui-panel', className)}>{children}</div>;
}

export function ReuiSwitch({
  checked,
  disabled,
  onChange,
  ariaLabel,
  id,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  ariaLabel: string;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onChange}
      className="reui-switch"
      data-checked={checked ? 'true' : 'false'}
    />
  );
}
