import type { ReactNode } from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  accent?: 'blue' | 'green' | 'amber' | 'red' | 'slate';
  onClick?: () => void;
}

const accentClasses = {
  blue: 'bg-fresh-blue-soft text-fresh-blue',
  green: 'bg-success-container text-success',
  amber: 'bg-warning-container text-warning',
  red: 'bg-error-container text-error',
  slate: 'bg-surface-container text-ink-muted',
};

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  accent = 'blue',
  onClick,
}: StatCardProps) {
  const Component = onClick ? 'button' : 'div';

  return (
    <Component
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full rounded-xl border border-border bg-surface p-4 text-left shadow-xs transition ${
        onClick ? 'cursor-pointer hover:border-fresh-blue/40 hover:shadow-sm' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-ink-muted">{title}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {value}
          </p>
          {subtitle && <p className="mt-1 text-xs text-ink-muted">{subtitle}</p>}
        </div>
        {icon && (
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accentClasses[accent]}`}>
            {icon}
          </div>
        )}
      </div>
    </Component>
  );
}
