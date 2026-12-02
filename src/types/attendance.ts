import { Student, SubscriptionType } from './student';

export type AttendanceStatus = 'حاضر' | 'غائب';

export type DisplayAttendanceStatus = AttendanceStatus | 'لم يسجل';

export type PaymentStatus = 'مدفوع' | 'لم يدفع';

export interface DailyStudentRecord {
  studentId: string;
  studentName: string;
  date: string; // YYYY-MM-DD
  subscriptionType: SubscriptionType;
  attendanceStatus: DisplayAttendanceStatus;
  paymentStatus?: PaymentStatus; // Used for per-session daily payments
  updatedAt: string;
}

export type DailyRecordsByDateMap = Record<
  string, // YYYY-MM-DD
  Record<string, DailyStudentRecord> // keyed by studentId
>;

export interface MonthlySubscriptionRecord {
  studentId: string;
  studentName: string;
  monthKey: string; // YYYY-MM
  subscriptionType: 'شهري' | 'حالة خاصة';
  paymentStatus: PaymentStatus;
  paidAtDate: string; // YYYY-MM-DD
}

export type MonthlySubscriptionsByMonthMap = Record<
  string, // YYYY-MM
  Record<string, MonthlySubscriptionRecord> // keyed by studentId
>;

export interface UnpaidSessionsAlert {
  student: Student;
  count: number;
  unpaidDates: string[]; // sorted ascending YYYY-MM-DD
  message: string;
}

export const CAIRO_TIME_ZONE = 'Africa/Cairo';

export interface CairoDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateISO: string;
}

export function getCairoDateParts(date: Date = new Date()): CairoDateParts {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: CAIRO_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const lookup: Record<string, string> = {};
    for (const part of parts) {
      if (part.type !== 'literal') {
        lookup[part.type] = part.value;
      }
    }
    const year = Number(lookup.year);
    const month = Number(lookup.month);
    const day = Number(lookup.day);
    const hour = Number(lookup.hour) % 24;
    const minute = Number(lookup.minute);
    const second = Number(lookup.second);
    const dateISO = `${String(year).padStart(4, '0')}-${String(month).padStart(
      2,
      '0'
    )}-${String(day).padStart(2, '0')}`;
    return { year, month, day, hour, minute, second, dateISO };
  } catch {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hour = date.getHours();
    const minute = date.getMinutes();
    const second = date.getSeconds();
    const dateISO = `${String(year).padStart(4, '0')}-${String(month).padStart(
      2,
      '0'
    )}-${String(day).padStart(2, '0')}`;
    return { year, month, day, hour, minute, second, dateISO };
  }
}

export function getCairoTodayISO(date: Date = new Date()): string {
  return getCairoDateParts(date).dateISO;
}

export function shiftDateISO(dateISO: string, deltaDays: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const shifted = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCairoYesterdayISO(date: Date = new Date()): string {
  return shiftDateISO(getCairoTodayISO(date), -1);
}

/**
 * Returns milliseconds remaining until the next 00:00:00 (midnight) in Africa/Cairo,
 * safely accounting for potential DST transitions.
 */
export function getMsUntilNextCairoMidnight(now: Date = new Date()): number {
  const parts = getCairoDateParts(now);
  const tomorrowISO = shiftDateISO(parts.dateISO, 1);
  const secondsElapsedToday =
    parts.hour * 3600 + parts.minute * 60 + parts.second;
  const secondsLeftApprox = Math.max(1, 86400 - secondsElapsedToday);
  let targetMs =
    now.getTime() + secondsLeftApprox * 1000 - now.getMilliseconds();

  // Verify the target instant actually lands in tomorrowISO in Africa/Cairo (handles DST shifts)
  for (let adjust = 0; adjust < 4; adjust += 1) {
    const checkDate = getCairoTodayISO(new Date(targetMs));
    if (checkDate < tomorrowISO) {
      targetMs += 3600_000;
    } else if (checkDate > tomorrowISO) {
      targetMs -= 3600_000;
    } else {
      const checkParts = getCairoDateParts(new Date(targetMs));
      if (checkParts.hour > 0) {
        targetMs -= checkParts.hour * 3600_000;
      }
      break;
    }
  }

  return Math.max(1000, targetMs - now.getTime());
}

export function getTodayLocalISO(): string {
  return getCairoTodayISO();
}

export function getMonthKeyFromDate(dateISO: string): string {
  return dateISO.slice(0, 7);
}

export function formatArabicDate(dateISO: string): string {
  if (!dateISO) return '';
  const [year, month, day] = dateISO.split('-').map(Number);
  if (!year || !month || !day) return dateISO;
  const dateObj = new Date(year, month - 1, day);
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(dateObj);
  } catch {
    return dateISO;
  }
}

export function formatArabicDayMonth(dateISO: string): string {
  if (!dateISO) return '';
  const [year, month, day] = dateISO.split('-').map(Number);
  if (!year || !month || !day) return dateISO;
  const dateObj = new Date(year, month - 1, day);
  try {
    return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
      day: 'numeric',
      month: 'long',
    }).format(dateObj);
  } catch {
    return dateISO;
  }
}

export function formatArabicMonth(dateISO: string): string {
  if (!dateISO) return '';
  const [year, month] = dateISO.split('-').map(Number);
  if (!year || !month) return dateISO;
  const dateObj = new Date(year, month - 1, 1);
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'long',
    }).format(dateObj);
  } catch {
    return dateISO.slice(0, 7);
  }
}

export interface StudentSessionHistoryItem {
  date: string; // YYYY-MM-DD
  attendanceStatus: AttendanceStatus; // 'حاضر' | 'غائب'
  isPaid: boolean;
}

/**
 * Derives a student's complete attendance & payment session history directly
 * from existing dailyRecordsByDate and monthlySubscriptionsByMonth (no duplicate state).
 */
export function getStudentSessionHistory(
  student: Student,
  dailyRecordsByDate: DailyRecordsByDateMap,
  monthlySubscriptionsByMonth: MonthlySubscriptionsByMonthMap
): {
  sessions: StudentSessionHistoryItem[];
  unpaidAttendedSessions: StudentSessionHistoryItem[];
} {
  const sortedDates = Object.keys(dailyRecordsByDate).sort((a, b) =>
    b.localeCompare(a)
  );

  const sessions: StudentSessionHistoryItem[] = [];

  sortedDates.forEach((date) => {
    const rec = dailyRecordsByDate[date]?.[student.id];
    if (
      !rec ||
      (rec.attendanceStatus !== 'حاضر' && rec.attendanceStatus !== 'غائب')
    ) {
      return;
    }

    let isPaid = false;
    if (student.subscriptionType === 'بالحصة') {
      isPaid = rec.paymentStatus === 'مدفوع';
    } else {
      const monthKey = getMonthKeyFromDate(date);
      isPaid =
        monthlySubscriptionsByMonth[monthKey]?.[student.id]?.paymentStatus ===
        'مدفوع';
    }

    sessions.push({
      date,
      attendanceStatus: rec.attendanceStatus,
      isPaid,
    });
  });

  // Unpaid attended sessions: strictly per-session attended ('حاضر') and not paid;
  // never includes 'غائب' and never includes paid sessions. Sorted chronologically.
  const unpaidAttendedSessions =
    student.subscriptionType === 'بالحصة'
      ? sessions
          .filter((s) => s.attendanceStatus === 'حاضر' && !s.isPaid)
          .slice()
          .sort((a, b) => a.date.localeCompare(b.date))
      : [];

  return {
    sessions,
    unpaidAttendedSessions,
  };
}

export function buildInitialDailyRecordsForDate(
  date: string,
  students: Student[],
  existingDateRecords?: Record<string, DailyStudentRecord>
): Record<string, DailyStudentRecord> {
  const nowISO = new Date().toISOString();
  const nextRecords: Record<string, DailyStudentRecord> = {
    ...(existingDateRecords ?? {}),
  };

  students.forEach((student) => {
    if (!nextRecords[student.id]) {
      nextRecords[student.id] = {
        studentId: student.id,
        studentName: student.name,
        date,
        subscriptionType: student.subscriptionType,
        attendanceStatus: 'لم يسجل',
        paymentStatus:
          student.subscriptionType === 'بالحصة' ? 'لم يدفع' : undefined,
        updatedAt: nowISO,
      };
    }
  });

  return nextRecords;
}

/**
 * Trigger alert ONLY when student has 3 or more unpaid attended sessions.
 * Never displays any warning for 1 or 2 unpaid sessions.
 */
export function computeUnpaidAttendedSessionsAlerts(
  students: Student[],
  dailyRecordsByDate: DailyRecordsByDateMap
): UnpaidSessionsAlert[] {
  const alerts: UnpaidSessionsAlert[] = [];
  const allDates = Object.keys(dailyRecordsByDate).sort();

  students.forEach((student) => {
    if (student.subscriptionType !== 'بالحصة') return;

    const unpaidDates: string[] = [];
    allDates.forEach((date) => {
      const rec = dailyRecordsByDate[date]?.[student.id];
      if (
        rec &&
        rec.attendanceStatus === 'حاضر' &&
        rec.paymentStatus !== 'مدفوع'
      ) {
        unpaidDates.push(date);
      }
    });

    if (unpaidDates.length >= 3) {
      alerts.push({
        student,
        count: unpaidDates.length,
        unpaidDates,
        message: `إنذار: الطالب عليه ${unpaidDates.length} حصص غير مدفوعة.`,
      });
    }
  });

  return alerts;
}
