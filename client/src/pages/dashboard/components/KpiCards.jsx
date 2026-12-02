import React from 'react';
import {
  IndianRupee,
  ShoppingBag,
  Wallet,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { formatCurrency } from '../../../utils/formatters';

const TrendBadge = ({ changePct }) => {
  if (changePct === null || changePct === undefined) {
    return (
      <span className="text-[11px] font-medium text-slate-400">
        Current period
      </span>
    );
  }

  const isPositive = changePct >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
        isPositive ? 'text-emerald-600' : 'text-rose-600'
      }`}
    >
      {isPositive ? (
        <ArrowUpRight className="h-3 w-3" />
      ) : (
        <ArrowDownRight className="h-3 w-3" />
      )}
      {Math.abs(changePct)}% vs prior
    </span>
  );
};

const KpiCards = ({ kpis }) => {
  const totalRevenue = kpis?.totalRevenue || { value: 0, changePct: null };
  const totalBills = kpis?.totalBills || { value: 0, changePct: null };
  const grossProfit = kpis?.grossProfit || { available: false, value: 0 };
  const lowStockProducts = kpis?.lowStockProducts || { value: 0, outOfStock: 0 };

  const cards = [
    {
      title: 'Total Sales',
      value: formatCurrency(totalRevenue.value),
      icon: IndianRupee,
      iconBg: 'bg-orange-50 text-orange-600',
      sub: <TrendBadge changePct={totalRevenue.changePct} />,
    },
    {
      title: 'Total Orders',
      value: Number(totalBills.value || 0).toLocaleString('en-IN'),
      icon: ShoppingBag,
      iconBg: 'bg-amber-50 text-amber-600',
      sub: <TrendBadge changePct={totalBills.changePct} />,
    },
    {
      title: 'Total Profit',
      value: grossProfit.available
        ? formatCurrency(grossProfit.value)
        : 'Unavailable',
      icon: Wallet,
      iconBg: 'bg-emerald-50 text-emerald-600',
      sub: (
        <span className="text-[11px] text-slate-400">
          {grossProfit.available ? 'Estimated margin' : 'Cost data needed'}
        </span>
      ),
    },
    {
      title: 'Low Stock Products',
      value: Number(lowStockProducts.value || 0).toLocaleString('en-IN'),
      icon: AlertTriangle,
      iconBg:
        lowStockProducts.value > 0
          ? 'bg-rose-50 text-rose-600'
          : 'bg-emerald-50 text-emerald-600',
      sub: (
        <span
          className={`text-[11px] font-medium ${
            lowStockProducts.outOfStock > 0 ? 'text-rose-600' : 'text-slate-400'
          }`}
        >
          {lowStockProducts.outOfStock > 0
            ? `${lowStockProducts.outOfStock} out of stock`
            : lowStockProducts.value > 0
              ? 'Needs restocking'
              : 'All stock healthy'}
        </span>
      ),
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.title}
            className="flex flex-col justify-between rounded-2xl border border-orange-100 bg-white p-4 shadow-xs transition hover:border-orange-200 dark:hover:shadow-[0_0_24px_rgba(255,140,0,0.08)] sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">
                {card.title}
              </span>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}
              >
                <Icon className="h-4 w-4" />
              </div>
            </div>

            <div className="mt-3">
              <p className="truncate text-2xl font-bold tracking-tight text-slate-900">
                {card.value}
              </p>
              <div className="mt-1.5">{card.sub}</div>
            </div>
          </div>
        );
      })}
    </section>
  );
};

export default KpiCards;
