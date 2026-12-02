import { Timestamp } from 'firebase/firestore';
import {
  AttendanceStatus,
  DisplayAttendanceStatus,
  PaymentStatus,
} from '../types/attendance';
import {
  CompetitionLevel,
  CompetitionRegistration,
  CompetitionStatus,
  LevelNumberLabel,
  QuranCompetition,
} from '../types/competition';
import { RecitationRequest, RecitationRequestStatus } from '../types/recitation';
import { DarSettings } from '../types/settings';
import {
  Student,
  StudentEnrollmentStatus,
  StudentRegistrationSource,
  SubscriptionType,
} from '../types/student';
import { MonthlySubscriptionPeriod, MonthlySubscriptionStatus } from '../types/subscription';
import { PaymentTransaction, TreasuryEntry } from '../types/treasury';
import { AccountStatus, AppUser, UserApprovalStatus, UserRole } from '../types/user';

export function timestampToISO(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return new Date().toISOString();
}

export function subscriptionTypeToDb(
  val: SubscriptionType
): 'monthly' | 'per_session' | 'special_case' {
  if (val === 'شهري') return 'monthly';
  if (val === 'حالة خاصة') return 'special_case';
  return 'per_session';
}

export function subscriptionTypeFromDb(val: unknown): SubscriptionType {
  if (val === 'monthly') return 'شهري';
  if (val === 'special_case') return 'حالة خاصة';
  return 'بالحصة';
}

export function attendanceStatusToDb(
  val: DisplayAttendanceStatus
): 'present' | 'absent' | 'not_recorded' {
  if (val === 'حاضر') return 'present';
  if (val === 'غائب') return 'absent';
  return 'not_recorded';
}

export function attendanceStatusFromDb(val: unknown): DisplayAttendanceStatus {
  if (val === 'present') return 'حاضر';
  if (val === 'absent') return 'غائب';
  return 'لم يسجل';
}

export function paymentStatusToDb(
  subType: SubscriptionType,
  payment?: PaymentStatus
): 'paid' | 'unpaid' | 'not_applicable' {
  if (subType === 'شهري' || subType === 'حالة خاصة') return 'not_applicable';
  return payment === 'مدفوع' ? 'paid' : 'unpaid';
}

export function paymentStatusFromDb(val: unknown): PaymentStatus | undefined {
  if (val === 'paid') return 'مدفوع';
  if (val === 'unpaid') return 'لم يدفع';
  return undefined;
}

export function monthlyStatusToDb(
  val: MonthlySubscriptionStatus
): 'paid' | 'unpaid' | 'expired' | 'suspended' {
  if (val === 'مدفوع') return 'paid';
  if (val === 'لم يدفع') return 'unpaid';
  if (val === 'منتهي') return 'expired';
  return 'suspended';
}

export function monthlyStatusFromDb(val: unknown): MonthlySubscriptionStatus {
  if (val === 'paid') return 'مدفوع';
  if (val === 'expired') return 'منتهي';
  if (val === 'suspended') return 'موقوف';
  return 'لم يدفع';
}

export function requestStatusToDb(
  val: RecitationRequestStatus
): 'pending' | 'accepted' | 'rejected' {
  if (val === 'مقبول') return 'accepted';
  if (val === 'مرفوض') return 'rejected';
  return 'pending';
}

export function requestStatusFromDb(val: unknown): RecitationRequestStatus {
  if (val === 'accepted') return 'مقبول';
  if (val === 'rejected') return 'مرفوض';
  return 'جديد';
}

export function competitionStatusToDb(
  val: CompetitionStatus
): 'open' | 'closed' | 'ended' {
  if (val === 'التسجيل مفتوح') return 'open';
  if (val === 'التسجيل مغلق') return 'closed';
  return 'ended';
}

export function competitionStatusFromDb(val: unknown): CompetitionStatus {
  if (val === 'open') return 'التسجيل مفتوح';
  if (val === 'closed') return 'التسجيل مغلق';
  return 'انتهت المسابقة';
}

export function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

export async function computeNameHash24(normalizedName: string): Promise<string> {
  const input = normalizedName.trim().replace(/\s+/g, ' ').toLowerCase();
  const data = new TextEncoder().encode(input);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 24);
}

export async function compressDataUrlIfNeeded(
  dataUrl: string,
  maxChars = 450_000
): Promise<string> {
  if (dataUrl.length <= maxChars) return dataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 900;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl.slice(0, maxChars));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const compressed = canvas.toDataURL('image/jpeg', 0.78);
      resolve(compressed.length <= maxChars ? compressed : compressed.slice(0, maxChars));
    };
    img.onerror = () => resolve(dataUrl.slice(0, maxChars));
    img.src = dataUrl;
  });
}

export function mapUserDocToAppUser(data: Record<string, unknown>): AppUser {
  const isActive = Boolean(data.is_active);
  const role: UserRole = data.role === 'admin' ? 'admin' : 'attendance_staff';
  const status: AccountStatus = isActive ? 'نشط' : 'معطل';
  const rawApproval = data.approval_status;
  const approvalStatus: UserApprovalStatus =
    rawApproval === 'pending' || rawApproval === 'rejected' || rawApproval === 'approved'
      ? rawApproval
      : 'approved';

  return {
    id: String(data.id ?? ''),
    fullName: String(data.full_name ?? ''),
    username: String(data.username ?? ''),
    role,
    status,
    approvalStatus,
    isSystemPrimary: Boolean(data.is_system_primary),
    createdAt: timestampToISO(data.created_at),
    updatedAt: timestampToISO(data.updated_at),
  };
}

export function mapStudentDocToModel(data: Record<string, unknown>): {
  student: Student;
  period: MonthlySubscriptionPeriod | null;
} {
  const id = String(data.id ?? '');
  const subscriptionType = subscriptionTypeFromDb(data.subscription_type);
  const enrollmentStatus: StudentEnrollmentStatus =
    data.enrollment_status === 'pending' ? 'pending' : 'active';
  const registrationSource: StudentRegistrationSource =
    data.registration_source === 'self' ? 'self' : 'admin';
  const studentCode =
    typeof data.student_code === 'string' && data.student_code.trim()
      ? data.student_code.trim()
      : undefined;

  const hasDates =
    typeof data.monthly_start_date === 'string' &&
    data.monthly_start_date.trim() !== '' &&
    typeof data.monthly_renewal_date === 'string' &&
    data.monthly_renewal_date.trim() !== '';

  const isPeriodTracked =
    subscriptionType === 'شهري' || subscriptionType === 'حالة خاصة';

  const monthlyStatus = isPeriodTracked
    ? monthlyStatusFromDb(
        data.monthly_status ?? (hasDates ? 'paid' : 'unpaid')
      )
    : undefined;

  const student: Student = {
    id,
    name: String(data.name ?? ''),
    subscriptionType,
    monthlyStatus,
    studentCode,
    enrollmentStatus,
    registrationSource,
  };

  let period: MonthlySubscriptionPeriod | null = null;
  if (isPeriodTracked && hasDates && monthlyStatus) {
    period = {
      studentId: id,
      startDate: String(data.monthly_start_date),
      renewalDate: String(data.monthly_renewal_date),
      status: monthlyStatus,
      updatedAt: timestampToISO(data.updated_at),
    };
  }

  return { student, period };
}

export function mapRecitationDocToModel(
  data: Record<string, unknown>
): RecitationRequest {
  return {
    id: String(data.id ?? ''),
    studentId:
      typeof data.student_id === 'string' && data.student_id
        ? data.student_id
        : String(data.id ?? ''),
    studentName: String(data.student_name ?? ''),
    requestDate: String(data.request_date ?? ''),
    studentNote: String(data.student_note ?? ''),
    status: requestStatusFromDb(data.status),
    sheikhNote: String(data.admin_note ?? ''),
    trackingCode: String(data.tracking_code ?? ''),
    createdAt: timestampToISO(data.created_at),
    updatedAt: timestampToISO(data.updated_at),
  };
}

export function mapCompetitionDocToModel(
  data: Record<string, unknown>
): QuranCompetition {
  const rawLevels = Array.isArray(data.levels) ? data.levels : [];
  const levels: CompetitionLevel[] = rawLevels.slice(0, 10).map((lvl, idx) => {
    const obj = (lvl ?? {}) as Record<string, unknown>;
    return {
      id: String(obj.id ?? `lvl-${idx + 1}`),
      name: (String(obj.name ?? 'الأول') as LevelNumberLabel),
      memorizationScope: String(obj.memorization_scope ?? ''),
      conditions: String(obj.conditions ?? ''),
    };
  });

  return {
    id: String(data.id ?? ''),
    title: String(data.title ?? ''),
    month: String(data.month ?? ''),
    description: String(data.description ?? ''),
    location: String(data.location ?? ''),
    registrationDeadline: String(data.registration_deadline ?? ''),
    status: competitionStatusFromDb(data.status),
    coverImage: String(data.cover_image ?? ''),
    note: String(data.note ?? ''),
    boysContact: String(data.boys_contact ?? ''),
    girlsContact: String(data.girls_contact ?? ''),
    levels,
    createdAt: timestampToISO(data.created_at),
    updatedAt: timestampToISO(data.updated_at),
  };
}

export function mapCompetitionRegistrationDocToModel(
  data: Record<string, unknown>
): CompetitionRegistration {
  return {
    id: String(data.id ?? ''),
    competitionId: String(data.competition_id ?? ''),
    competitionTitle: String(data.competition_title ?? ''),
    levelId: String(data.level_id ?? ''),
    levelName: String(data.level_name ?? 'الأول') as LevelNumberLabel,
    studentId:
      typeof data.student_id === 'string' && data.student_id
        ? data.student_id
        : String(data.id ?? ''),
    studentName: String(data.student_name ?? ''),
    registeredAt: String(data.registered_at ?? ''),
    status: requestStatusFromDb(data.status),
    sheikhNote: String(data.admin_note ?? ''),
    trackingCode: String(data.tracking_code ?? ''),
    updatedAt: timestampToISO(data.updated_at),
  };
}

export function mapSettingsDocToModel(
  data: Record<string, unknown>
): DarSettings {
  const rawMonthly = Number(data.monthly_fee ?? 0);
  const rawSession = Number(data.session_fee ?? 0);
  const rawSpecialCase = Number(data.special_case_fee ?? 0);
  return {
    darName: String(data.dar_name ?? 'دار الأرقم'),
    logoDataUrl:
      typeof data.logo_data_url === 'string' && data.logo_data_url.trim()
        ? data.logo_data_url
        : null,
    whatsappNumber: String(data.whatsapp_number ?? '+201012345678'),
    phoneNumber1: String(data.phone_number_1 ?? ''),
    phoneNumber2: String(data.phone_number_2 ?? ''),
    phoneNumber3: String(data.phone_number_3 ?? ''),
    boysGroupUrl: String(data.boys_group_url ?? ''),
    girlsGroupUrl: String(data.girls_group_url ?? ''),
    monthlyFee:
      Number.isFinite(rawMonthly) && rawMonthly >= 0 && rawMonthly <= 100000
        ? rawMonthly
        : 0,
    sessionFee:
      Number.isFinite(rawSession) && rawSession >= 0 && rawSession <= 100000
        ? rawSession
        : 0,
    specialCaseFee:
      Number.isFinite(rawSpecialCase) &&
      rawSpecialCase >= 0 &&
      rawSpecialCase <= 100000
        ? rawSpecialCase
        : 0,
    updatedAt: timestampToISO(data.updated_at),
  };
}

export function mapPaymentDocToTransaction(
  data: Record<string, unknown>
): PaymentTransaction {
  const paidAtISO = timestampToISO(data.paid_at);
  const rawAmount = data.amount;
  const parsedAmount =
    typeof rawAmount === 'number' &&
    Number.isFinite(rawAmount) &&
    rawAmount >= 0 &&
    rawAmount <= 100000
      ? rawAmount
      : null;

  const periodOrDate = String(data.period_or_session_date ?? '');
  const recordedDate =
    /^\d{4}-\d{2}-\d{2}$/.test(periodOrDate)
      ? periodOrDate
      : paidAtISO.slice(0, 10);

  return {
    id: String(data.id ?? ''),
    studentId: String(data.student_id ?? ''),
    studentName: String(data.student_name ?? ''),
    paymentType:
      data.payment_type === 'monthly'
        ? 'monthly'
        : data.payment_type === 'special_case'
        ? 'special_case'
        : 'per_session',
    periodOrSessionDate: periodOrDate,
    relatedAttendanceId:
      typeof data.related_attendance_id === 'string' &&
      data.related_attendance_id.trim()
        ? data.related_attendance_id
        : null,
    paidAtISO,
    paidAtDate: recordedDate,
    amount: parsedAmount,
    note: String(data.note ?? ''),
  };
}

export function mapTreasuryEntryDocToModel(
  data: Record<string, unknown>
): TreasuryEntry {
  const rawAmount = Number(data.amount ?? 0);
  return {
    id: String(data.id ?? ''),
    entryType: data.entry_type === 'expense' ? 'expense' : 'income',
    title: String(data.title ?? ''),
    amount: Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 0,
    entryDate: String(data.entry_date ?? ''),
    note: String(data.note ?? ''),
    recordedBy: String(data.recorded_by ?? ''),
    createdAt: timestampToISO(data.created_at),
    updatedAt: timestampToISO(data.updated_at),
  };
}

export type { AttendanceStatus };
