export type SubscriptionType = 'شهري' | 'بالحصة' | 'حالة خاصة';

export const SUBSCRIPTION_TYPES: SubscriptionType[] = [
  'شهري',
  'بالحصة',
  'حالة خاصة',
];

export type MonthlySubscriptionStatus = 'مدفوع' | 'لم يدفع' | 'منتهي' | 'موقوف';

export type StudentEnrollmentStatus = 'pending' | 'active';
export type StudentRegistrationSource = 'self' | 'admin';

export interface Student {
  id: string;
  name: string;
  subscriptionType: SubscriptionType;
  monthlyStatus?: MonthlySubscriptionStatus;
  studentCode?: string;
  enrollmentStatus?: StudentEnrollmentStatus;
  registrationSource?: StudentRegistrationSource;
}

export interface StudentPortalSession {
  studentId: string;
  studentName: string;
  studentCode: string;
  enrollmentStatus: StudentEnrollmentStatus;
}

export interface StudentAttendanceSession {
  studentId: string;
  studentName: string;
  studentCode: string;
}

export interface StudentAttendanceEntry {
  date: string; // YYYY-MM-DD
  status: 'حاضر' | 'غائب';
}

export const SEQUENTIAL_STUDENT_CODE_REGEX =
  /^[A-Z]{1,4}([1-9][0-9]{0,2}|1000)$/;
export const LEGACY_STUDENT_CODE_REGEX =
  /^STD-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4,5}$/;

export function normalizeStudentCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidStudentCodeFormat(code: string): boolean {
  const normalized = normalizeStudentCode(code);
  return (
    SEQUENTIAL_STUDENT_CODE_REGEX.test(normalized) ||
    LEGACY_STUDENT_CODE_REGEX.test(normalized)
  );
}

export function normalizeStudentName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase();
}

function groupIndexToPrefix(group: number): string {
  let n = group;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

/**
 * Formats a 1-based monotonic sequence index into the dar student code pattern:
 * 1..1000     -> A1..A1000
 * 1001..2000  -> B1..B1000
 * 2001..3000  -> C1..C1000
 * ...
 * 25001..26000 -> Z1..Z1000
 * 26001..27000 -> AA1..AA1000
 */
export function formatSequentialStudentCode(index: number): string {
  if (!Number.isInteger(index) || index < 1) {
    throw new Error(`Invalid student sequence index: ${index}`);
  }
  const zeroBased = index - 1;
  const group = Math.floor(zeroBased / 1000);
  const num = (zeroBased % 1000) + 1;
  return `${groupIndexToPrefix(group)}${num}`;
}

export function parseSequentialStudentCodeIndex(code: string): number | null {
  const normalized = normalizeStudentCode(code);
  if (!SEQUENTIAL_STUDENT_CODE_REGEX.test(normalized)) {
    return null;
  }
  const match = /^([A-Z]{1,4})(\d+)$/.exec(normalized);
  if (!match) return null;
  const [, prefix, numStr] = match;
  const num = Number(numStr);
  if (!Number.isInteger(num) || num < 1 || num > 1000) return null;

  let prefixValue = 0;
  for (let i = 0; i < prefix.length; i += 1) {
    prefixValue = prefixValue * 26 + (prefix.charCodeAt(i) - 64);
  }
  const group = prefixValue - 1;
  return group * 1000 + num;
}
