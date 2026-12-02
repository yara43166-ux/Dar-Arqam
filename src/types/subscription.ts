import { getTodayLocalISO } from './attendance';
import type { MonthlySubscriptionStatus } from './student';

export type { MonthlySubscriptionStatus };

export interface MonthlySubscriptionPeriod {
  studentId: string;
  startDate: string; // YYYY-MM-DD
  renewalDate: string; // YYYY-MM-DD
  status: MonthlySubscriptionStatus;
  updatedAt: string;
}

export type MonthlyPeriodsMap = Record<string, MonthlySubscriptionPeriod>;

export function addDaysISO(dateISO: string, days: number): string {
  const [year, month, day] = dateISO.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dayStr = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dayStr}`;
}

export function addOneMonthISO(dateISO: string): string {
  const [year, month, day] = dateISO.split('-').map(Number);
  const targetMonthIndex = month; // 0-indexed next month (since month is 1-12)
  const lastDayOfTargetMonth = new Date(year, targetMonthIndex + 1, 0).getDate();
  const d = new Date(year, targetMonthIndex, Math.min(day, lastDayOfTargetMonth));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dayStr = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dayStr}`;
}

export function computeDaysRemaining(renewalDateISO: string): number {
  const todayISO = getTodayLocalISO();
  const [ty, tm, td] = todayISO.split('-').map(Number);
  const [ry, rm, rd] = renewalDateISO.split('-').map(Number);
  const todayTime = new Date(ty, tm - 1, td).getTime();
  const renewalTime = new Date(ry, rm - 1, rd).getTime();
  return Math.round((renewalTime - todayTime) / (1000 * 60 * 60 * 24));
}
