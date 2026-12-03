import { Loader2 } from 'lucide-react';

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  icon: Icon,
  iconPosition = 'left',
  className = '',
  onClick,
  ...props
}) => {
  const resolvedVariant = variant || 'primary';

  const baseStyles =
    'inline-flex items-center justify-center font-semibold tracking-normal transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const variants = {
    primary:
      'bg-orange-600 hover:bg-orange-700 active:bg-orange-800 text-white border border-orange-600 hover:border-orange-700',

    success:
      'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white border border-emerald-600 hover:border-emerald-700',

    secondary:
      'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:bg-slate-100',

    outline:
      'bg-transparent border border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200/70',

    danger:
      'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white border border-rose-600 hover:border-rose-700',

    ghost:
      'bg-transparent border border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200/70',

    indigo:
      'bg-slate-800 hover:bg-slate-900 active:bg-slate-950 text-white border border-slate-800',
  };

  const sizes = {
    xs: 'h-7 px-2.5 text-xs rounded gap-1.5',
    sm: 'h-8 px-3 text-xs rounded-md gap-1.5',
    md: 'h-9 px-3.5 text-[13px] rounded-md gap-2',
    lg: 'h-10 px-4 text-sm rounded-md gap-2',
  };

  return (
    <button
      type={type}
      data-vy-variant={resolvedVariant}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${baseStyles} ${variants[resolvedVariant] || variants.primary} ${
        sizes[size] || sizes.md
      } ${className}`}
      {...props}
    >
      {loading && (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
      )}

      {!loading && Icon && iconPosition === 'left' && (
        <Icon className="w-4 h-4 shrink-0" />
      )}

      {children}

      {!loading && Icon && iconPosition === 'right' && (
        <Icon className="w-4 h-4 shrink-0" />
      )}
    </button>
  );
};

export default Button;
