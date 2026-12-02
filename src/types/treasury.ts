export type TreasuryEntryType = 'income' | 'expense';

export interface PaymentTransaction {
  id: string;
  studentId: string;
  studentName: string;
  paymentType: 'monthly' | 'per_session' | 'special_case';
  periodOrSessionDate: string;
  relatedAttendanceId: string | null;
  paidAtISO: string;
  paidAtDate: string;
  amount: number | null;
  note: string;
}

export interface TreasuryEntry {
  id: string;
  entryType: TreasuryEntryType;
  title: string;
  amount: number;
  entryDate: string;
  note: string;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export function formatCurrencyAmount(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('ar-EG', {
    minimumFractionDigits: Number.isInteger(safe) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
}
