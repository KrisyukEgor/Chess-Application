import { useState } from 'react';

import type { AdminStatsParams } from '@/entities/admin';
import { ru } from '@/shared/i18n';

export type Period = '7' | '30' | '90' | 'custom';

function buildStatsParams(period: Period, from: string, to: string): AdminStatsParams {
  if (period === 'custom' && from && to) {
    return {
      from: new Date(`${from}T00:00:00.000Z`).toISOString(),
      to: new Date(`${to}T23:59:59.999Z`).toISOString(),
    };
  }
  const days = period === 'custom' ? 7 : Number(period);
  return { days: days as 7 | 30 | 90 };
}

export function useAdminPeriod() {
  const [period, setPeriod] = useState<Period>('7');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const custom = period === 'custom';
  const customIncomplete = custom && (!from || !to);
  const customOutOfOrder = custom && Boolean(from && to) && from > to;
  const statsEnabled = !custom || (!customIncomplete && !customOutOfOrder);
  let hint: string | null = null;
  if (customOutOfOrder) hint = ru.admin.periodOrderError;
  else if (customIncomplete) hint = ru.admin.periodHint;

  return {
    period,
    setPeriod,
    from,
    setFrom,
    to,
    setTo,
    statsEnabled,
    hint,
    statsParams: buildStatsParams(period, from, to),
  };
}

export type AdminPeriodState = ReturnType<typeof useAdminPeriod>;
