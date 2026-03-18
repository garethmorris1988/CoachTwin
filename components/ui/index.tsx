'use client';

import { cn } from '@/utils/cn';
import { forwardRef, useState } from 'react';

// ─── Button ───────────────────────────────────────────────────────
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, disabled, children, ...props }, ref) => {
    const base = 'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed';
    const variants = {
      primary: 'bg-[rgb(var(--accent))] text-black hover:bg-[rgb(var(--accent))]/90',
      secondary: 'bg-[rgb(var(--surface2))] text-[rgb(var(--text))] border border-[rgb(var(--border))] hover:border-[rgb(var(--border2))]',
      ghost: 'bg-transparent text-[rgb(var(--text2))] hover:text-[rgb(var(--text))] hover:bg-[rgb(var(--surface2))]',
      danger: 'bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20',
    };
    const sizes = { sm: 'text-xs px-3 py-1.5', md: 'text-sm px-4 py-2', lg: 'text-base px-6 py-3' };

    return (
      <button ref={ref} disabled={disabled || loading}
        className={cn(base, variants[variant], sizes[size], className)} {...props}>
        {loading && <Spinner size={14} />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

// ─── Card ─────────────────────────────────────────────────────────
export function Card({ children, className, onClick }: {
  children: React.ReactNode; className?: string; onClick?: () => void;
}) {
  return (
    <div onClick={onClick} className={cn(
      'bg-[rgb(var(--surface))] border border-[rgb(var(--border))] rounded-xl',
      onClick && 'cursor-pointer hover:border-[rgb(var(--border2))] hover:-translate-y-0.5 transition-all duration-200',
      className
    )}>
      {children}
    </div>
  );
}

// ─── Badge ────────────────────────────────────────────────────────
export function Badge({ children, variant = 'default' }: {
  children: React.ReactNode;
  variant?: 'default' | 'green' | 'orange' | 'red' | 'blue' | 'accent';
}) {
  const variants = {
    default: 'bg-[rgb(var(--surface3))] text-[rgb(var(--text2))] border-[rgb(var(--border))]',
    green: 'bg-green-500/10 text-green-400 border-green-500/20',
    orange: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
    red: 'bg-red-500/10 text-red-400 border-red-500/20',
    blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    accent: 'bg-[rgb(var(--accent))]/10 text-[rgb(var(--accent))] border-[rgb(var(--accent))]/20',
  };
  return (
    <span className={cn('inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border', variants[variant])}>
      {children}
    </span>
  );
}

// ─── Progress ─────────────────────────────────────────────────────
export function Progress({ value, max = 100, color, className }: {
  value: number; max?: number; color?: string; className?: string;
}) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className={cn('h-1.5 bg-[rgb(var(--surface3))] rounded-full overflow-hidden', className)}>
      <div className="h-full rounded-full transition-all duration-500"
        style={{ width: `${pct}%`, background: color || 'rgb(var(--accent))' }} />
    </div>
  );
}

// ─── Spinner ──────────────────────────────────────────────────────
export function Spinner({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <div className={cn('animate-spin rounded-full border-2 border-current border-t-transparent', className)}
      style={{ width: size, height: size, flexShrink: 0 }} />
  );
}

// ─── Input ────────────────────────────────────────────────────────
export function Input({ label, hint, error, className, required, ...props }:
  React.InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string; error?: string; required?: boolean }
) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && <label className="text-xs font-medium text-[rgb(var(--text2))] uppercase tracking-wide">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
      </label>}
      <input {...props} required={required}
        className={cn(
          'bg-[rgb(var(--surface2))] border rounded-lg px-3.5 py-2.5 text-sm text-[rgb(var(--text))]',
          'outline-none focus:border-[rgb(var(--accent))]/60 transition-colors placeholder:text-[rgb(var(--text3))]',
          error ? 'border-red-500/50' : 'border-[rgb(var(--border))]'
        )} />
      {hint && !error && <p className="text-xs text-[rgb(var(--text3))]">{hint}</p>}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

// ─── Textarea ─────────────────────────────────────────────────────
export function Textarea({ label, hint, className, ...props }:
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: string }
) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && <label className="text-xs font-medium text-[rgb(var(--text2))] uppercase tracking-wide">{label}</label>}
      <textarea {...props}
        className="bg-[rgb(var(--surface2))] border border-[rgb(var(--border))] rounded-lg px-3.5 py-2.5 text-sm text-[rgb(var(--text))] outline-none focus:border-[rgb(var(--accent))]/60 transition-colors placeholder:text-[rgb(var(--text3))] resize-none min-h-[100px]" />
      {hint && <p className="text-xs text-[rgb(var(--text3))]">{hint}</p>}
    </div>
  );
}

// ─── Select ───────────────────────────────────────────────────────
export function Select({ label, options, className, ...props }:
  React.SelectHTMLAttributes<HTMLSelectElement> & {
    label?: string;
    options: { value: string; label: string }[];
  }
) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && <label className="text-xs font-medium text-[rgb(var(--text2))] uppercase tracking-wide">{label}</label>}
      <select {...props}
        className="bg-[rgb(var(--surface2))] border border-[rgb(var(--border))] rounded-lg px-3.5 py-2.5 text-sm text-[rgb(var(--text))] outline-none focus:border-[rgb(var(--accent))]/60 transition-colors">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

// ─── Toggle ───────────────────────────────────────────────────────
export function Toggle({ checked, onChange, label }: {
  checked: boolean; onChange: (v: boolean) => void; label?: string;
}) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer">
      <button type="button" onClick={() => onChange(!checked)}
        className={cn('relative w-9 h-5 rounded-full border transition-all duration-200',
          checked ? 'bg-[rgb(var(--accent))] border-[rgb(var(--accent))]' : 'bg-[rgb(var(--surface3))] border-[rgb(var(--border))]'
        )}>
        <div className={cn('absolute top-0.5 w-4 h-4 rounded-full transition-all duration-200',
          checked ? 'left-[calc(100%-18px)] bg-black' : 'left-0.5 bg-[rgb(var(--text3))]'
        )} />
      </button>
      {label && <span className="text-sm text-[rgb(var(--text2))]">{label}</span>}
    </label>
  );
}

// ─── Modal ────────────────────────────────────────────────────────
export function Modal({ title, children, onClose, width = 480 }: {
  title: string; children: React.ReactNode; onClose: () => void; width?: number;
}) {
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-5 animate-fade-in"
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-[rgb(var(--surface))] border border-[rgb(var(--border))] rounded-2xl max-h-[90vh] overflow-auto animate-slide-up"
        style={{ width: '100%', maxWidth: width }}>
        <div className="flex items-center justify-between p-5 border-b border-[rgb(var(--border))]">
          <h3 className="font-semibold text-base">{title}</h3>
          <button onClick={onClose} className="text-[rgb(var(--text3))] hover:text-[rgb(var(--text))] text-xl leading-none w-7 h-7 flex items-center justify-center">×</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────
export function EmptyState({ icon, title, description, action }: {
  icon: string; title: string; description: string; action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center gap-4">
      <div className="text-5xl opacity-20">{icon}</div>
      <div>
        <p className="font-semibold text-base mb-1">{title}</p>
        <p className="text-sm text-[rgb(var(--text2))] max-w-xs">{description}</p>
      </div>
      {action}
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse bg-[rgb(var(--surface2))] rounded-lg', className)} />;
}
