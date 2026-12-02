import {
  Timestamp,
  Transaction,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './config';
import { OperationType, handleFirestoreError } from './errors';
import {
  attendanceStatusFromDb,
  attendanceStatusToDb,
  clampString,
  competitionStatusToDb,
  compressDataUrlIfNeeded,
  computeNameHash24,
  mapCompetitionDocToModel,
  mapCompetitionRegistrationDocToModel,
  mapPaymentDocToTransaction,
  mapRecitationDocToModel,
  mapSettingsDocToModel,
  mapStudentDocToModel,
  mapTreasuryEntryDocToModel,
  mapUserDocToAppUser,
  monthlyStatusToDb,
  paymentStatusFromDb,
  paymentStatusToDb,
  requestStatusFromDb,
  requestStatusToDb,
  sanitizeId,
  subscriptionTypeFromDb,
  subscriptionTypeToDb,
  timestampToISO,
} from './mappers';
import {
  AttendanceStatus,
  DailyRecordsByDateMap,
  MonthlySubscriptionsByMonthMap,
  getCairoTodayISO,
  getCairoYesterdayISO,
  getMonthKeyFromDate,
  getTodayLocalISO,
} from '../types/attendance';
import {
  CompetitionLevel,
  CompetitionRegistration,
  CompetitionStatus,
  QuranCompetition,
} from '../types/competition';
import { RecitationRequest, RecitationRequestStatus } from '../types/recitation';
import { DEFAULT_DAR_SETTINGS, DarSettings } from '../types/settings';
import {
  Student,
  StudentAttendanceEntry,
  StudentAttendanceSession,
  StudentPortalSession,
  SubscriptionType,
  formatSequentialStudentCode,
  isValidStudentCodeFormat,
  normalizeStudentCode,
  normalizeStudentName,
} from '../types/student';
import {
  MonthlyPeriodsMap,
  MonthlySubscriptionStatus,
  addOneMonthISO,
} from '../types/subscription';
import {
  UnifiedStudentRequest,
  generateUniqueTrackingCode,
  isValidTrackingCodeFormat,
  normalizeTrackingCode,
} from '../types/tracking';
import {
  PaymentTransaction,
  TreasuryEntry,
  TreasuryEntryType,
} from '../types/treasury';
import { AccountStatus, AppUser, UserRole } from '../types/user';

// ---------------------------------------------------------------------------
// Public & Shared Subscriptions
// ---------------------------------------------------------------------------

export function subscribeSettings(
  onData: (settings: DarSettings) => void
): () => void {
  const path = 'settings/general';
  return onSnapshot(
    doc(db, 'settings', 'general'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_DAR_SETTINGS);
        return;
      }
      onData(mapSettingsDocToModel(snap.data() as Record<string, unknown>));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveSettingsToFirestore(
  next: Omit<DarSettings, 'updatedAt'>
): Promise<void> {
  const path = 'settings/general';
  try {
    const safeLogo = next.logoDataUrl
      ? await compressDataUrlIfNeeded(next.logoDataUrl, 450_000)
      : null;

    const safeMonthlyFee =
      typeof next.monthlyFee === 'number' && Number.isFinite(next.monthlyFee)
        ? Math.min(100000, Math.max(0, Math.round(next.monthlyFee * 100) / 100))
        : 0;
    const safeSessionFee =
      typeof next.sessionFee === 'number' && Number.isFinite(next.sessionFee)
        ? Math.min(100000, Math.max(0, Math.round(next.sessionFee * 100) / 100))
        : 0;
    const safeSpecialCaseFee =
      typeof next.specialCaseFee === 'number' &&
      Number.isFinite(next.specialCaseFee)
        ? Math.min(
            100000,
            Math.max(0, Math.round(next.specialCaseFee * 100) / 100)
          )
        : 0;

    await setDoc(doc(db, 'settings', 'general'), {
      dar_name: clampString(next.darName, 100),
      logo_data_url: safeLogo,
      whatsapp_number: clampString(next.whatsappNumber, 30),
      phone_number_1: clampString(next.phoneNumber1, 30),
      phone_number_2: clampString(next.phoneNumber2, 30),
      phone_number_3: clampString(next.phoneNumber3, 30),
      boys_group_url: clampString(next.boysGroupUrl, 500),
      girls_group_url: clampString(next.girlsGroupUrl, 500),
      monthly_fee: safeMonthlyFee,
      session_fee: safeSessionFee,
      special_case_fee: safeSpecialCaseFee,
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeCompetitions(
  onData: (competitions: QuranCompetition[]) => void
): () => void {
  const path = 'competitions';
  const q = query(collection(db, path), orderBy('created_at', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapCompetitionDocToModel(d.data() as Record<string, unknown>)
      );
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// ---------------------------------------------------------------------------
// Public Visitor Operations (No Authentication Required)
// ---------------------------------------------------------------------------

async function allocateUniqueTrackingCode(): Promise<string> {
  const emptySet = new Set<string>();
  for (let i = 0; i < 10; i += 1) {
    const candidate = generateUniqueTrackingCode(emptySet);
    emptySet.add(candidate);
    try {
      const snap = await getDoc(doc(db, 'tracking_lookup', candidate));
      if (!snap.exists()) {
        return candidate;
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.GET,
        `tracking_lookup/${candidate}`
      );
    }
  }
  return generateUniqueTrackingCode(emptySet);
}

const STUDENT_COUNTER_DOC_PATH = 'student_code_counter';
const MAX_SEQUENCE_COLLISION_SKIP = 20;

interface AllocatedSequenceCode {
  studentCode: string;
  allocatedIndex: number;
  counterExists: boolean;
}

/**
 * Performs ONLY transaction.get() reads so callers can safely execute all reads
 * prior to any transaction.set() / transaction.update() writes.
 */
async function allocateNextSequentialCodeInTx(
  tx: Transaction
): Promise<AllocatedSequenceCode> {
  const counterRef = doc(db, 'system', STUDENT_COUNTER_DOC_PATH);
  const counterSnap = await tx.get(counterRef);
  const rawLastIndex = counterSnap.exists()
    ? Number(counterSnap.data().last_index ?? 0)
    : 0;
  const startIndex =
    Number.isInteger(rawLastIndex) && rawLastIndex >= 0 ? rawLastIndex + 1 : 1;

  for (let offset = 0; offset < MAX_SEQUENCE_COLLISION_SKIP; offset += 1) {
    const candidateIndex = startIndex + offset;
    const candidateCode = formatSequentialStudentCode(candidateIndex);
    const accessSnap = await tx.get(
      doc(db, 'student_portal_access', candidateCode)
    );
    if (!accessSnap.exists()) {
      return {
        studentCode: candidateCode,
        allocatedIndex: candidateIndex,
        counterExists: counterSnap.exists(),
      };
    }
  }

  throw new Error('تعذر تخصيص كود تسلسلي متاح للطالب. يرجى المحاولة مرة أخرى.');
}

function writeCounterInTx(
  tx: Transaction,
  allocated: AllocatedSequenceCode,
  studentId: string
): void {
  const counterRef = doc(db, 'system', STUDENT_COUNTER_DOC_PATH);
  const payload = {
    last_index: allocated.allocatedIndex,
    last_student_id: studentId,
    updated_at: serverTimestamp(),
  };
  if (allocated.counterExists) {
    tx.update(counterRef, payload);
  } else {
    tx.set(counterRef, payload);
  }
}

export async function registerFirstTimeStudentInPortal(
  nameInput: string
): Promise<{ ok: boolean; session?: StudentPortalSession; error?: string }> {
  const cleanName = clampString(nameInput.replace(/\s+/g, ' '), 100);
  const normalizedName = clampString(normalizeStudentName(cleanName), 100);

  if (cleanName.length < 2 || normalizedName.length < 2) {
    return {
      ok: false,
      error: 'يرجى إدخال اسم الطالب الكامل (حرفان على الأقل).',
    };
  }

  const studentId = `std-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  try {
    const studentCode = await runTransaction(db, async (tx) => {
      const allocated = await allocateNextSequentialCodeInTx(tx);

      tx.set(doc(db, 'students', studentId), {
        id: studentId,
        name: cleanName,
        subscription_type: 'per_session',
        monthly_start_date: null,
        monthly_renewal_date: null,
        monthly_status: null,
        is_active: false,
        student_code: allocated.studentCode,
        enrollment_status: 'pending',
        registration_source: 'self',
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });

      tx.set(doc(db, 'student_portal_access', allocated.studentCode), {
        id: allocated.studentCode,
        student_id: studentId,
        student_name: cleanName,
        name_normalized: normalizedName,
        enrollment_status: 'pending',
        is_active: false,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });

      writeCounterInTx(tx, allocated, studentId);
      return allocated.studentCode;
    });

    return {
      ok: true,
      session: {
        studentId,
        studentName: cleanName,
        studentCode,
        enrollmentStatus: 'pending',
      },
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `students/${studentId}`
    );
  }
}

export async function signInStudentWithCode(
  nameInput: string,
  codeInput: string
): Promise<{ ok: boolean; session?: StudentPortalSession; error?: string }> {
  const cleanName = clampString(nameInput.replace(/\s+/g, ' '), 100);
  const normalizedName = normalizeStudentName(cleanName);
  const normalizedCode = normalizeStudentCode(codeInput);

  if (cleanName.length < 2 || normalizedName.length < 2) {
    return { ok: false, error: 'يرجى إدخال اسم الطالب الكامل.' };
  }

  if (!normalizedCode || !isValidStudentCodeFormat(normalizedCode)) {
    return {
      ok: false,
      error: 'كود الطالب غير صحيح. تأكد من كتابة الكود كاملًا (مثال: A1).',
    };
  }

  const path = `student_portal_access/${normalizedCode}`;
  try {
    const snap = await getDoc(doc(db, 'student_portal_access', normalizedCode));
    if (!snap.exists()) {
      return {
        ok: false,
        error: 'كود الطالب غير مسجل في النظام أو تم حذف الحساب.',
      };
    }

    const data = snap.data() as Record<string, unknown>;
    const storedNormalized = String(data.name_normalized ?? '');
    if (storedNormalized !== normalizedName) {
      return {
        ok: false,
        error: 'الاسم المدخل لا يطابق الاسم المسجل لهذا الكود.',
      };
    }

    return {
      ok: true,
      session: {
        studentId: String(data.student_id ?? ''),
        studentName: String(data.student_name ?? cleanName),
        studentCode: normalizedCode,
        enrollmentStatus:
          data.enrollment_status === 'active' ? 'active' : 'pending',
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function signInStudentPortalByCode(
  codeInput: string
): Promise<{ ok: boolean; session?: StudentPortalSession; error?: string }> {
  const normalizedCode = normalizeStudentCode(codeInput);

  if (!normalizedCode || !isValidStudentCodeFormat(normalizedCode)) {
    return {
      ok: false,
      error: 'كود الطالب غير صحيح. تأكد من كتابة الكود كاملًا (مثال: A1).',
    };
  }

  const path = `student_portal_access/${normalizedCode}`;
  try {
    const snap = await getDoc(doc(db, 'student_portal_access', normalizedCode));
    if (!snap.exists()) {
      return {
        ok: false,
        error: 'كود الطالب غير مسجل في النظام أو تم حذف الحساب.',
      };
    }

    const data = snap.data() as Record<string, unknown>;
    const studentId = String(data.student_id ?? '').trim();
    const studentName = String(data.student_name ?? '').trim();
    if (!studentId || !studentName) {
      return {
        ok: false,
        error: 'تعذر التحقق من بيانات الطالب لهذا الكود.',
      };
    }

    return {
      ok: true,
      session: {
        studentId,
        studentName,
        studentCode: normalizedCode,
        enrollmentStatus:
          data.enrollment_status === 'active' ? 'active' : 'pending',
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function verifyStudentPortalSession(
  session: StudentPortalSession
): Promise<StudentPortalSession | null> {
  const normalizedCode = normalizeStudentCode(session.studentCode);
  if (!isValidStudentCodeFormat(normalizedCode)) {
    return null;
  }

  try {
    const snap = await getDoc(doc(db, 'student_portal_access', normalizedCode));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      studentId: String(data.student_id ?? session.studentId),
      studentName: String(data.student_name ?? session.studentName),
      studentCode: normalizedCode,
      enrollmentStatus:
        data.enrollment_status === 'active' ? 'active' : 'pending',
    };
  } catch {
    return session;
  }
}

export async function signInStudentAttendanceByCode(
  codeInput: string
): Promise<{ ok: boolean; session?: StudentAttendanceSession; error?: string }> {
  const normalizedCode = normalizeStudentCode(codeInput);

  if (!normalizedCode || !isValidStudentCodeFormat(normalizedCode)) {
    return {
      ok: false,
      error: 'كود الطالب غير صحيح. تأكد من كتابة الكود كاملًا (مثال: A1).',
    };
  }

  const path = `student_portal_access/${normalizedCode}`;
  try {
    const snap = await getDoc(doc(db, 'student_portal_access', normalizedCode));
    if (!snap.exists()) {
      return {
        ok: false,
        error: 'كود الطالب غير مسجل في النظام. يرجى التأكد من الكود والمحاولة مرة أخرى.',
      };
    }

    const data = snap.data() as Record<string, unknown>;
    const studentId = String(data.student_id ?? '').trim();
    const studentName = String(data.student_name ?? '').trim();
    if (!studentId || !studentName) {
      return {
        ok: false,
        error: 'تعذر التحقق من بيانات الطالب لهذا الكود.',
      };
    }

    return {
      ok: true,
      session: {
        studentId,
        studentName,
        studentCode: normalizedCode,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function verifyStudentAttendanceSession(
  session: StudentAttendanceSession
): Promise<StudentAttendanceSession | null> {
  const normalizedCode = normalizeStudentCode(session.studentCode);
  if (!isValidStudentCodeFormat(normalizedCode)) {
    return null;
  }

  try {
    const snap = await getDoc(doc(db, 'student_portal_access', normalizedCode));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      studentId: String(data.student_id ?? session.studentId),
      studentName: String(data.student_name ?? session.studentName),
      studentCode: normalizedCode,
    };
  } catch {
    return session;
  }
}

export function subscribeStudentAttendanceByCode(
  studentCode: string,
  onData: (payload: {
    studentName: string | null;
    entries: StudentAttendanceEntry[];
    totalPresent: number;
    totalAbsent: number;
  }) => void,
  onMissingAccount: () => void
): () => void {
  const normalizedCode = normalizeStudentCode(studentCode);
  if (!isValidStudentCodeFormat(normalizedCode)) {
    onMissingAccount();
    return () => {};
  }

  let latestName: string | null = null;
  let latestEntries: StudentAttendanceEntry[] = [];
  let latestPresent = 0;
  let latestAbsent = 0;
  let attendanceLoaded = false;

  const emit = () => {
    if (!attendanceLoaded) return;
    onData({
      studentName: latestName,
      entries: latestEntries,
      totalPresent: latestPresent,
      totalAbsent: latestAbsent,
    });
  };

  const accessPath = `student_portal_access/${normalizedCode}`;
  const unsubAccess = onSnapshot(
    doc(db, 'student_portal_access', normalizedCode),
    (snap) => {
      if (!snap.exists()) {
        onMissingAccount();
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const name = String(data.student_name ?? '').trim();
      if (name) {
        latestName = name;
      }
      emit();
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, accessPath);
    }
  );

  const summaryPath = `student_attendance/${normalizedCode}`;
  const unsubSummary = onSnapshot(
    doc(db, 'student_attendance', normalizedCode),
    (snap) => {
      attendanceLoaded = true;
      if (!snap.exists()) {
        latestEntries = [];
        latestPresent = 0;
        latestAbsent = 0;
        emit();
        return;
      }

      const data = snap.data() as Record<string, unknown>;
      const summaryName = String(data.student_name ?? '').trim();
      if (summaryName && !latestName) {
        latestName = summaryName;
      }

      const rawRecords =
        data.records && typeof data.records === 'object'
          ? (data.records as Record<string, unknown>)
          : {};

      const entries: StudentAttendanceEntry[] = [];
      let presentCount = 0;
      let absentCount = 0;

      Object.entries(rawRecords).forEach(([date, rawStatus]) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
        if (rawStatus === 'present') {
          presentCount += 1;
          entries.push({ date, status: 'حاضر' });
        } else if (rawStatus === 'absent') {
          absentCount += 1;
          entries.push({ date, status: 'غائب' });
        }
      });

      entries.sort((a, b) => b.date.localeCompare(a.date));
      latestEntries = entries;
      latestPresent = presentCount;
      latestAbsent = absentCount;
      emit();
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, summaryPath);
    }
  );

  return () => {
    unsubAccess();
    unsubSummary();
  };
}

export async function submitPublicRecitationRequest(
  studentNameInput: string,
  studentId?: string | null
): Promise<{ ok: boolean; trackingCode?: string; error?: string }> {
  const cleanName = clampString(studentNameInput.replace(/\s+/g, ' '), 100);
  if (cleanName.length < 2) {
    return { ok: false, error: 'يرجى إدخال اسم الطالب كاملًا.' };
  }

  const reqId = `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const todayISO = getTodayLocalISO();
  const trackingCode = await allocateUniqueTrackingCode();

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'recitation_requests', reqId), {
      id: reqId,
      student_name: cleanName,
      student_id: studentId ? sanitizeId(studentId) : null,
      request_date: todayISO,
      student_note: '',
      status: 'pending',
      admin_note: '',
      tracking_code: trackingCode,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    batch.set(doc(db, 'tracking_lookup', trackingCode), {
      id: trackingCode,
      kind: 'recitation',
      request_id: reqId,
      type_label: 'طلب تسميع',
      detail_label: '',
      student_name: cleanName,
      request_date: todayISO,
      status: 'pending',
      admin_note: '',
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    await batch.commit();
    return { ok: true, trackingCode };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `recitation_requests/${reqId}`
    );
  }
}

export async function submitPublicCompetitionRegistration(payload: {
  competition: QuranCompetition;
  level: CompetitionLevel;
  studentName: string;
  studentId?: string | null;
}): Promise<{ ok: boolean; trackingCode?: string; error?: string }> {
  const cleanName = clampString(
    payload.studentName.replace(/\s+/g, ' '),
    100
  );
  if (cleanName.length < 2) {
    return { ok: false, error: 'يرجى إدخال اسم الطالب كاملًا.' };
  }

  const nameHash = await computeNameHash24(cleanName);
  const compId = sanitizeId(payload.competition.id);
  const regId = `${compId}_${nameHash}`;

  // Check anonymized lock first so duplicate attempts show a polite message cleanly
  try {
    const lockSnap = await getDoc(doc(db, 'competition_reg_locks', regId));
    if (lockSnap.exists()) {
      return {
        ok: false,
        error: 'هذا الطالب مسجل بالفعل في هذه المسابقة ولا يمكن تكرار التسجيل.',
      };
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `competition_reg_locks/${regId}`
    );
  }

  const trackingCode = await allocateUniqueTrackingCode();
  const todayISO = getTodayLocalISO();

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'competition_registrations', regId), {
      id: regId,
      competition_id: compId,
      competition_title: clampString(payload.competition.title, 150),
      level_id: clampString(payload.level.id, 128),
      level_name: clampString(payload.level.name, 40),
      student_name: cleanName,
      student_id: payload.studentId ? sanitizeId(payload.studentId) : null,
      registered_at: todayISO,
      status: 'accepted',
      admin_note: '',
      tracking_code: trackingCode,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    batch.set(doc(db, 'competition_reg_locks', regId), {
      id: regId,
      competition_id: compId,
      created_at: serverTimestamp(),
    });
    batch.set(doc(db, 'tracking_lookup', trackingCode), {
      id: trackingCode,
      kind: 'competition',
      request_id: regId,
      type_label: clampString(`تسجيل مسابقة: ${payload.competition.title}`, 200),
      detail_label: clampString(`المستوى ${payload.level.name}`, 200),
      student_name: cleanName,
      request_date: todayISO,
      status: 'accepted',
      admin_note: '',
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    await batch.commit();
    return { ok: true, trackingCode };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `competition_registrations/${regId}`
    );
  }
}

export async function lookupTrackingByCode(
  codeInput: string
): Promise<UnifiedStudentRequest | null> {
  const normalized = normalizeTrackingCode(codeInput);
  if (!isValidTrackingCodeFormat(normalized)) {
    return null;
  }

  const path = `tracking_lookup/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'tracking_lookup', normalized));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      id: String(data.request_id ?? normalized),
      kind: data.kind === 'competition' ? 'competition' : 'recitation',
      typeLabel: String(data.type_label ?? ''),
      detailLabel:
        typeof data.detail_label === 'string' && data.detail_label
          ? data.detail_label
          : undefined,
      studentName: String(data.student_name ?? ''),
      requestDate: String(data.request_date ?? ''),
      status: requestStatusFromDb(data.status),
      sheikhNote: String(data.admin_note ?? ''),
      trackingCode: normalized,
      updatedAt: timestampToISO(data.updated_at),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ---------------------------------------------------------------------------
// Staff & Admin Subscriptions
// ---------------------------------------------------------------------------

export function subscribeStudents(
  onData: (students: Student[], monthlyPeriods: MonthlyPeriodsMap) => void
): () => void {
  const path = 'students';
  const q = query(collection(db, path), orderBy('created_at', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const students: Student[] = [];
      const periods: MonthlyPeriodsMap = {};
      snap.docs.forEach((d) => {
        const mapped = mapStudentDocToModel(d.data() as Record<string, unknown>);
        students.push(mapped.student);
        if (mapped.period) {
          periods[mapped.student.id] = mapped.period;
        }
      });
      onData(students, periods);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAttendance(
  onData: (dailyMap: DailyRecordsByDateMap) => void
): () => void {
  const path = 'attendance';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const next: DailyRecordsByDateMap = {};
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const date = String(data.date ?? '');
        const studentId = String(data.student_id ?? '');
        if (!date || !studentId) return;
        if (!next[date]) next[date] = {};
        const subType = subscriptionTypeFromDb(data.subscription_type);
        next[date][studentId] = {
          studentId,
          studentName: String(data.student_name ?? ''),
          date,
          subscriptionType: subType,
          attendanceStatus: attendanceStatusFromDb(data.status),
          paymentStatus:
            subType === 'بالحصة'
              ? paymentStatusFromDb(data.payment_status) ?? 'لم يدفع'
              : undefined,
          updatedAt: timestampToISO(data.updated_at),
        };
      });
      onData(next);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribePayments(
  onData: (monthlySubs: MonthlySubscriptionsByMonthMap) => void
): () => void {
  const path = 'payments';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const next: MonthlySubscriptionsByMonthMap = {};
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        if (
          data.payment_type !== 'monthly' &&
          data.payment_type !== 'special_case'
        ) {
          return;
        }
        const rawPeriod = String(data.period_or_session_date ?? '');
        const monthKey = rawPeriod.slice(0, 7);
        const studentId = String(data.student_id ?? '');
        if (!monthKey || !studentId) return;
        if (!next[monthKey]) next[monthKey] = {};
        next[monthKey][studentId] = {
          studentId,
          studentName: String(data.student_name ?? ''),
          monthKey,
          subscriptionType:
            data.payment_type === 'special_case' ? 'حالة خاصة' : 'شهري',
          paymentStatus: 'مدفوع',
          paidAtDate:
            rawPeriod.length === 10
              ? rawPeriod
              : timestampToISO(data.paid_at).slice(0, 10),
        };
      });
      onData(next);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribePaymentTransactions(
  onData: (transactions: PaymentTransaction[]) => void
): () => void {
  const path = 'payments';
  const q = query(collection(db, path), orderBy('paid_at', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapPaymentDocToTransaction(d.data() as Record<string, unknown>)
        )
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeTreasuryEntries(
  onData: (entries: TreasuryEntry[]) => void
): () => void {
  const path = 'treasury_entries';
  const q = query(collection(db, path), orderBy('created_at', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapTreasuryEntryDocToModel(d.data() as Record<string, unknown>)
        )
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeRecitationRequests(
  onData: (requests: RecitationRequest[]) => void
): () => void {
  const path = 'recitation_requests';
  const q = query(collection(db, path), orderBy('created_at', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapRecitationDocToModel(d.data() as Record<string, unknown>)
        )
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeCompetitionRegistrations(
  onData: (registrations: CompetitionRegistration[]) => void
): () => void {
  const path = 'competition_registrations';
  const q = query(collection(db, path), orderBy('created_at', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapCompetitionRegistrationDocToModel(d.data() as Record<string, unknown>)
        )
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUsers(
  onData: (users: AppUser[]) => void
): () => void {
  const path = 'users';
  const q = query(collection(db, path), orderBy('created_at', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapUserDocToAppUser(d.data() as Record<string, unknown>)
        )
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// ---------------------------------------------------------------------------
// Students, Attendance & Payments Mutations
// ---------------------------------------------------------------------------

export async function addStudentToFirestore(data: {
  name: string;
  subscriptionType: SubscriptionType;
}): Promise<string> {
  const studentId = `std-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const isMonthly =
    data.subscriptionType === 'شهري' || data.subscriptionType === 'حالة خاصة';
  const cleanName = clampString(data.name.replace(/\s+/g, ' '), 100);
  const normalizedName = clampString(normalizeStudentName(cleanName), 100);
  const path = `students/${studentId}`;

  try {
    return await runTransaction(db, async (tx) => {
      const allocated = await allocateNextSequentialCodeInTx(tx);

      tx.set(doc(db, 'students', studentId), {
        id: studentId,
        name: cleanName,
        subscription_type: subscriptionTypeToDb(data.subscriptionType),
        monthly_start_date: null,
        monthly_renewal_date: null,
        monthly_status: isMonthly ? 'unpaid' : null,
        is_active: true,
        student_code: allocated.studentCode,
        enrollment_status: 'active',
        registration_source: 'admin',
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });

      tx.set(doc(db, 'student_portal_access', allocated.studentCode), {
        id: allocated.studentCode,
        student_id: studentId,
        student_name: cleanName,
        name_normalized: normalizedName,
        enrollment_status: 'active',
        is_active: true,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });

      tx.set(doc(db, 'student_attendance', allocated.studentCode), {
        id: allocated.studentCode,
        student_id: studentId,
        student_name: cleanName,
        records: {},
        updated_at: serverTimestamp(),
      });

      writeCounterInTx(tx, allocated, studentId);
      return allocated.studentCode;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentInFirestore(
  studentId: string,
  data: { name: string; subscriptionType: SubscriptionType }
): Promise<void> {
  const cleanId = sanitizeId(studentId);
  const path = `students/${cleanId}`;
  const isMonthly =
    data.subscriptionType === 'شهري' || data.subscriptionType === 'حالة خاصة';
  const cleanName = clampString(data.name.replace(/\s+/g, ' '), 100);
  const normalizedName = clampString(normalizeStudentName(cleanName), 100);

  try {
    await runTransaction(db, async (tx) => {
      const studentRef = doc(db, 'students', cleanId);
      const snap = await tx.get(studentRef);
      if (!snap.exists()) {
        throw new Error('لم يتم العثور على سجل الطالب.');
      }

      const existing = snap.data() as Record<string, unknown>;
      const rawCode =
        typeof existing.student_code === 'string'
          ? normalizeStudentCode(existing.student_code)
          : '';
      const hasPermanentCode = isValidStudentCodeFormat(rawCode);

      const allocated = hasPermanentCode
        ? null
        : await allocateNextSequentialCodeInTx(tx);
      const studentCode = hasPermanentCode ? rawCode : allocated!.studentCode;

      const currentEnrollment =
        existing.enrollment_status === 'pending' ? 'pending' : 'active';
      const currentIsActive = existing.is_active !== false;

      const accessRef = doc(db, 'student_portal_access', studentCode);
      const accessSnap = await tx.get(accessRef);
      const summaryRef = doc(db, 'student_attendance', studentCode);
      const summarySnap = await tx.get(summaryRef);

      tx.update(studentRef, {
        name: cleanName,
        subscription_type: subscriptionTypeToDb(data.subscriptionType),
        monthly_start_date: isMonthly
          ? typeof existing.monthly_start_date === 'string' && existing.monthly_start_date
            ? existing.monthly_start_date
            : null
          : null,
        monthly_renewal_date: isMonthly
          ? typeof existing.monthly_renewal_date === 'string' && existing.monthly_renewal_date
            ? existing.monthly_renewal_date
            : null
          : null,
        monthly_status: isMonthly
          ? (existing.monthly_status as string) || 'unpaid'
          : null,
        student_code: studentCode,
        updated_at: serverTimestamp(),
      });

      if (accessSnap.exists()) {
        tx.update(accessRef, {
          student_name: cleanName,
          name_normalized: normalizedName,
          enrollment_status: currentEnrollment,
          is_active: currentIsActive,
          updated_at: serverTimestamp(),
        });
      } else {
        tx.set(accessRef, {
          id: studentCode,
          student_id: cleanId,
          student_name: cleanName,
          name_normalized: normalizedName,
          enrollment_status: currentEnrollment,
          is_active: currentIsActive,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
      }

      if (summarySnap.exists()) {
        tx.update(summaryRef, {
          student_name: cleanName,
          updated_at: serverTimestamp(),
        });
      }

      if (allocated) {
        writeCounterInTx(tx, allocated, cleanId);
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function approvePendingStudentInFirestore(
  student: Student,
  subscriptionType: SubscriptionType,
  editedName?: string
): Promise<void> {
  const cleanId = sanitizeId(student.id);
  const path = `students/${cleanId}`;
  const isMonthly =
    subscriptionType === 'شهري' || subscriptionType === 'حالة خاصة';
  const cleanName = clampString(
    (editedName ?? student.name).replace(/\s+/g, ' '),
    100
  );
  const normalizedName = clampString(normalizeStudentName(cleanName), 100);

  try {
    await runTransaction(db, async (tx) => {
      const studentRef = doc(db, 'students', cleanId);
      const snap = await tx.get(studentRef);
      if (!snap.exists()) {
        throw new Error('لم يتم العثور على سجل الطالب.');
      }

      const existing = snap.data() as Record<string, unknown>;
      const rawCode =
        typeof existing.student_code === 'string'
          ? normalizeStudentCode(existing.student_code)
          : student.studentCode
          ? normalizeStudentCode(student.studentCode)
          : '';
      const hasPermanentCode = isValidStudentCodeFormat(rawCode);

      const allocated = hasPermanentCode
        ? null
        : await allocateNextSequentialCodeInTx(tx);
      const studentCode = hasPermanentCode ? rawCode : allocated!.studentCode;

      const accessRef = doc(db, 'student_portal_access', studentCode);
      const accessSnap = await tx.get(accessRef);
      const summaryRef = doc(db, 'student_attendance', studentCode);
      const summarySnap = await tx.get(summaryRef);

      tx.update(studentRef, {
        name: cleanName,
        subscription_type: subscriptionTypeToDb(subscriptionType),
        monthly_start_date: null,
        monthly_renewal_date: null,
        monthly_status: isMonthly ? 'unpaid' : null,
        enrollment_status: 'active',
        is_active: true,
        student_code: studentCode,
        updated_at: serverTimestamp(),
      });

      if (accessSnap.exists()) {
        tx.update(accessRef, {
          student_name: cleanName,
          name_normalized: normalizedName,
          enrollment_status: 'active',
          is_active: true,
          updated_at: serverTimestamp(),
        });
      } else {
        tx.set(accessRef, {
          id: studentCode,
          student_id: cleanId,
          student_name: cleanName,
          name_normalized: normalizedName,
          enrollment_status: 'active',
          is_active: true,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
      }

      if (summarySnap.exists()) {
        tx.update(summaryRef, {
          student_name: cleanName,
          updated_at: serverTimestamp(),
        });
      } else {
        tx.set(summaryRef, {
          id: studentCode,
          student_id: cleanId,
          student_name: cleanName,
          records: {},
          updated_at: serverTimestamp(),
        });
      }

      if (allocated) {
        writeCounterInTx(tx, allocated, cleanId);
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function generateMissingStudentCodeInFirestore(
  student: Student
): Promise<string> {
  const cleanId = sanitizeId(student.id);
  const path = `students/${cleanId}`;
  const cleanName = clampString(student.name.replace(/\s+/g, ' '), 100);
  const normalizedName = clampString(normalizeStudentName(cleanName), 100);

  try {
    return await runTransaction(db, async (tx) => {
      const studentRef = doc(db, 'students', cleanId);
      const snap = await tx.get(studentRef);
      if (!snap.exists()) {
        throw new Error('لم يتم العثور على سجل الطالب.');
      }

      const existing = snap.data() as Record<string, unknown>;
      const rawExistingCode =
        typeof existing.student_code === 'string'
          ? normalizeStudentCode(existing.student_code)
          : '';
      const hasPermanentCode = isValidStudentCodeFormat(rawExistingCode);

      const allocated = hasPermanentCode
        ? null
        : await allocateNextSequentialCodeInTx(tx);
      const studentCode = hasPermanentCode
        ? rawExistingCode
        : allocated!.studentCode;

      const accessRef = doc(db, 'student_portal_access', studentCode);
      const accessSnap = await tx.get(accessRef);

      if (!hasPermanentCode) {
        tx.update(studentRef, {
          student_code: studentCode,
          updated_at: serverTimestamp(),
        });
      }

      const currentEnrollment =
        existing.enrollment_status === 'pending' ? 'pending' : 'active';
      const currentIsActive = existing.is_active !== false;

      if (!accessSnap.exists()) {
        tx.set(accessRef, {
          id: studentCode,
          student_id: cleanId,
          student_name: cleanName,
          name_normalized: normalizedName,
          enrollment_status: currentEnrollment,
          is_active: currentIsActive,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
      }

      if (allocated) {
        writeCounterInTx(tx, allocated, cleanId);
      }

      return studentCode;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentFromFirestore(
  studentId: string,
  studentCode?: string
): Promise<void> {
  const cleanId = sanitizeId(studentId);
  const path = `students/${cleanId}`;
  try {
    let targetCode =
      studentCode && isValidStudentCodeFormat(studentCode)
        ? normalizeStudentCode(studentCode)
        : '';

    if (!targetCode) {
      const snap = await getDoc(doc(db, 'students', cleanId));
      const existingCode = snap.data()?.student_code;
      if (
        typeof existingCode === 'string' &&
        isValidStudentCodeFormat(existingCode)
      ) {
        targetCode = normalizeStudentCode(existingCode);
      }
    }

    const batch = writeBatch(db);
    batch.delete(doc(db, 'students', cleanId));
    if (targetCode) {
      batch.delete(doc(db, 'student_portal_access', targetCode));
      batch.delete(doc(db, 'student_attendance', targetCode));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function sanitizeAttendanceRecordsMap(
  raw: unknown
): Record<string, 'present' | 'absent'> {
  const clean: Record<string, 'present' | 'absent'> = {};
  if (!raw || typeof raw !== 'object') return clean;
  const entries = Object.entries(raw as Record<string, unknown>)
    .filter(
      ([date, val]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        (val === 'present' || val === 'absent')
    )
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 2000);
  entries.forEach(([date, val]) => {
    clean[date] = val as 'present' | 'absent';
  });
  return clean;
}

async function fetchHistoricalAttendanceRecordsForStudent(
  studentId: string
): Promise<Record<string, 'present' | 'absent'>> {
  const snap = await getDocs(
    query(collection(db, 'attendance'), where('student_id', '==', studentId))
  );
  const raw: Record<string, 'present' | 'absent'> = {};
  snap.docs.forEach((d) => {
    const data = d.data() as Record<string, unknown>;
    const date = String(data.date ?? '');
    const status = data.status;
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      (status === 'present' || status === 'absent')
    ) {
      raw[date] = status;
    }
  });
  return sanitizeAttendanceRecordsMap(raw);
}

export async function upsertAttendanceRecord(payload: {
  student: Student;
  date: string;
  status: AttendanceStatus | null;
  paymentStatus?: 'مدفوع' | 'لم يدفع';
  logPayment?: boolean;
  amount?: number;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const studentId = sanitizeId(payload.student.id);
  const attId = `${studentId}_${payload.date}`;
  const path = `attendance/${attId}`;
  const cleanStudentName = clampString(payload.student.name, 100);

  try {
    const attRef = doc(db, 'attendance', attId);
    let resolvedCode =
      payload.student.studentCode &&
      isValidStudentCodeFormat(payload.student.studentCode)
        ? normalizeStudentCode(payload.student.studentCode)
        : '';

    if (!resolvedCode) {
      const studentSnap = await getDoc(doc(db, 'students', studentId));
      const rawDbCode = studentSnap.data()?.student_code;
      if (typeof rawDbCode === 'string' && isValidStudentCodeFormat(rawDbCode)) {
        resolvedCode = normalizeStudentCode(rawDbCode);
      }
    }

    const summaryRef = resolvedCode
      ? doc(db, 'student_attendance', resolvedCode)
      : null;

    const [existingSnap, summarySnap] = await Promise.all([
      getDoc(attRef),
      summaryRef ? getDoc(summaryRef) : Promise.resolve(null),
    ]);

    const batch = writeBatch(db);

    const dbStatus = attendanceStatusToDb(payload.status ?? 'لم يسجل');
    const dbPaymentStatus = paymentStatusToDb(
      payload.student.subscriptionType,
      payload.paymentStatus
    );

    if (existingSnap.exists()) {
      batch.update(attRef, {
        student_name: cleanStudentName,
        subscription_type: subscriptionTypeToDb(payload.student.subscriptionType),
        status: dbStatus,
        payment_status: dbPaymentStatus,
        recorded_by: uid,
        updated_at: serverTimestamp(),
      });
    } else {
      batch.set(attRef, {
        id: attId,
        student_id: studentId,
        student_name: cleanStudentName,
        date: payload.date,
        subscription_type: subscriptionTypeToDb(payload.student.subscriptionType),
        status: dbStatus,
        payment_status: dbPaymentStatus,
        recorded_by: uid,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }

    if (summaryRef && cleanStudentName.length >= 2) {
      const baseRecords = summarySnap?.exists()
        ? sanitizeAttendanceRecordsMap(summarySnap.data()?.records)
        : await fetchHistoricalAttendanceRecordsForStudent(studentId);

      const nextRecords = { ...baseRecords };
      if (dbStatus === 'present' || dbStatus === 'absent') {
        nextRecords[payload.date] = dbStatus;
      } else {
        delete nextRecords[payload.date];
      }
      const boundedRecords = sanitizeAttendanceRecordsMap(nextRecords);

      if (summarySnap?.exists()) {
        batch.update(summaryRef, {
          student_name: cleanStudentName,
          records: boundedRecords,
          updated_at: serverTimestamp(),
        });
      } else {
        batch.set(summaryRef, {
          id: resolvedCode,
          student_id: studentId,
          student_name: cleanStudentName,
          records: boundedRecords,
          updated_at: serverTimestamp(),
        });
      }
    }

    if (payload.logPayment && payload.student.subscriptionType === 'بالحصة') {
      const payId = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const safeAmount =
        typeof payload.amount === 'number' &&
        Number.isFinite(payload.amount) &&
        payload.amount >= 0
          ? Math.min(100000, Math.round(payload.amount * 100) / 100)
          : null;
      batch.set(doc(db, 'payments', payId), {
        id: payId,
        student_id: studentId,
        student_name: cleanStudentName,
        payment_type: 'per_session',
        period_or_session_date: payload.date,
        related_attendance_id: attId,
        paid_at: serverTimestamp(),
        recorded_by: uid,
        note: '',
        ...(safeAmount !== null ? { amount: safeAmount } : {}),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordMonthlyPaymentInFirestore(
  student: Student,
  dateISO: string,
  amount?: number
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const validDateISO = /^\d{4}-\d{2}-\d{2}$/.test(dateISO)
    ? dateISO
    : getTodayLocalISO();
  const studentId = sanitizeId(student.id);
  const payId = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nextRenewal = addOneMonthISO(validDateISO);
  const safeAmount =
    typeof amount === 'number' && Number.isFinite(amount) && amount >= 0
      ? Math.min(100000, Math.round(amount * 100) / 100)
      : null;

  const paymentType =
    student.subscriptionType === 'حالة خاصة' ? 'special_case' : 'monthly';

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'students', studentId), {
      monthly_start_date: validDateISO,
      monthly_renewal_date: nextRenewal,
      monthly_status: 'paid',
      updated_at: serverTimestamp(),
    });
    batch.set(doc(db, 'payments', payId), {
      id: payId,
      student_id: studentId,
      student_name: clampString(student.name, 100),
      payment_type: paymentType,
      period_or_session_date: validDateISO,
      related_attendance_id: null,
      paid_at: serverTimestamp(),
      recorded_by: uid,
      note: '',
      ...(safeAmount !== null ? { amount: safeAmount } : {}),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payments/${payId}`);
  }
}

export async function createTreasuryEntryInFirestore(payload: {
  entryType: TreasuryEntryType;
  title: string;
  amount: number;
  entryDate: string;
  note: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const entryId = `trs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `treasury_entries/${entryId}`;
  const safeAmount = Math.min(
    1000000,
    Math.max(0.01, Math.round(payload.amount * 100) / 100)
  );

  try {
    await setDoc(doc(db, 'treasury_entries', entryId), {
      id: entryId,
      entry_type: payload.entryType,
      title: clampString(payload.title, 150),
      amount: safeAmount,
      entry_date: payload.entryDate,
      note: clampString(payload.note, 300),
      recorded_by: uid,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTreasuryEntryInFirestore(
  entryId: string
): Promise<void> {
  const cleanId = sanitizeId(entryId);
  const path = `treasury_entries/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'treasury_entries', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deletePaymentTransactionInFirestore(
  paymentId: string
): Promise<void> {
  const cleanId = sanitizeId(paymentId);
  const path = `payments/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'payments', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function resetTreasuryInFirestore(): Promise<{
  deletedPaymentsCount: number;
  deletedEntriesCount: number;
}> {
  try {
    const [paymentsSnap, entriesSnap] = await Promise.all([
      getDocs(collection(db, 'payments')),
      getDocs(collection(db, 'treasury_entries')),
    ]);

    const refsToDelete = [
      ...paymentsSnap.docs.map((d) => d.ref),
      ...entriesSnap.docs.map((d) => d.ref),
    ];

    const BATCH_LIMIT = 450;
    for (let i = 0; i < refsToDelete.length; i += BATCH_LIMIT) {
      const batch = writeBatch(db);
      refsToDelete.slice(i, i + BATCH_LIMIT).forEach((ref) => {
        batch.delete(ref);
      });
      await batch.commit();
    }

    return {
      deletedPaymentsCount: paymentsSnap.size,
      deletedEntriesCount: entriesSnap.size,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'treasury_entries');
  }
}

export async function updateMonthlySubscriptionInFirestore(
  student: Student,
  data: {
    startDate: string | null;
    renewalDate: string | null;
    status: MonthlySubscriptionStatus;
  }
): Promise<void> {
  const studentId = sanitizeId(student.id);
  const path = `students/${studentId}`;
  try {
    await updateDoc(doc(db, 'students', studentId), {
      monthly_start_date: data.startDate || null,
      monthly_renewal_date: data.renewalDate || null,
      monthly_status: monthlyStatusToDb(data.status),
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Automatic End-of-Day Attendance Processing (Africa/Cairo Midnight)
// ---------------------------------------------------------------------------

export interface AutoAttendanceRunResult {
  date: string;
  alreadyProcessed: boolean;
  markedAbsentCount: number;
  skippedExistingCount: number;
  totalActiveStudents: number;
}

const inFlightAutoAttendanceRuns = new Map<
  string,
  Promise<AutoAttendanceRunResult | null>
>();

const AUTO_ABSENT_TX_CHUNK_SIZE = 200;

interface EligibleStudentSnapshot {
  id: string;
  name: string;
  subscriptionType: SubscriptionType;
  studentCode?: string;
}

async function syncMarkedAbsentToStudentSummaries(
  dateISO: string,
  studentsList: Array<{ id: string; name: string; studentCode?: string }>
): Promise<void> {
  const validTargets = studentsList.filter(
    (s) => s.studentCode && isValidStudentCodeFormat(s.studentCode)
  );
  if (validTargets.length === 0) return;

  const CHUNK = 400;
  for (let i = 0; i < validTargets.length; i += CHUNK) {
    const chunk = validTargets.slice(i, i + CHUNK);
    const snaps = await Promise.all(
      chunk.map((s) =>
        getDoc(doc(db, 'student_attendance', normalizeStudentCode(s.studentCode!)))
      )
    );

    const batch = writeBatch(db);
    let hasWrites = false;

    for (let idx = 0; idx < chunk.length; idx += 1) {
      const student = chunk[idx];
      const code = normalizeStudentCode(student.studentCode!);
      const cleanName = clampString(student.name, 100);
      if (cleanName.length < 2) continue;

      const snap = snaps[idx];
      const summaryRef = doc(db, 'student_attendance', code);
      const baseRecords = snap.exists()
        ? sanitizeAttendanceRecordsMap(snap.data()?.records)
        : await fetchHistoricalAttendanceRecordsForStudent(sanitizeId(student.id));

      const nextRecords = sanitizeAttendanceRecordsMap({
        ...baseRecords,
        [dateISO]: 'absent',
      });

      if (snap.exists()) {
        batch.update(summaryRef, {
          student_name: cleanName,
          records: nextRecords,
          updated_at: serverTimestamp(),
        });
      } else {
        batch.set(summaryRef, {
          id: code,
          student_id: sanitizeId(student.id),
          student_name: cleanName,
          records: nextRecords,
          updated_at: serverTimestamp(),
        });
      }
      hasWrites = true;
    }

    if (hasWrites) {
      await batch.commit();
    }
  }
}

export async function syncStudentAttendanceSummariesForStaff(
  students: Student[],
  dailyRecordsByDate: DailyRecordsByDateMap,
  syncedSignatures: Map<string, string>
): Promise<void> {
  if (!auth.currentUser?.uid) return;

  const recordsByStudentId = new Map<string, Record<string, 'present' | 'absent'>>();
  Object.entries(dailyRecordsByDate).forEach(([date, byStudent]) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    Object.values(byStudent).forEach((rec) => {
      if (rec.attendanceStatus !== 'حاضر' && rec.attendanceStatus !== 'غائب') {
        return;
      }
      let map = recordsByStudentId.get(rec.studentId);
      if (!map) {
        map = {};
        recordsByStudentId.set(rec.studentId, map);
      }
      map[date] = rec.attendanceStatus === 'حاضر' ? 'present' : 'absent';
    });
  });

  const pendingSync: Array<{
    studentId: string;
    code: string;
    cleanName: string;
    normalizedName: string;
    enrollmentStatus: 'pending' | 'active';
    isActive: boolean;
    records: Record<string, 'present' | 'absent'>;
    signature: string;
  }> = [];

  students.forEach((student) => {
    if (!student.studentCode || !isValidStudentCodeFormat(student.studentCode)) {
      return;
    }
    const code = normalizeStudentCode(student.studentCode);
    const cleanName = clampString(student.name, 100);
    const normalizedName = clampString(normalizeStudentName(cleanName), 100);
    if (cleanName.length < 2 || normalizedName.length < 2) return;

    const cleanRecords = sanitizeAttendanceRecordsMap(
      recordsByStudentId.get(student.id) ?? {}
    );
    const sortedKeys = Object.keys(cleanRecords).sort();
    const signature = JSON.stringify({
      n: cleanName,
      r: sortedKeys.map((k) => `${k}:${cleanRecords[k]}`),
    });

    if (syncedSignatures.get(code) === signature) {
      return;
    }

    const isPending = student.enrollmentStatus === 'pending';
    pendingSync.push({
      studentId: sanitizeId(student.id),
      code,
      cleanName,
      normalizedName,
      enrollmentStatus: isPending ? 'pending' : 'active',
      isActive: !isPending,
      records: cleanRecords,
      signature,
    });
  });

  if (pendingSync.length === 0) return;

  const CHUNK = 200;
  for (let i = 0; i < pendingSync.length; i += CHUNK) {
    const chunk = pendingSync.slice(i, i + CHUNK);
    const [summarySnaps, accessSnaps] = await Promise.all([
      Promise.all(
        chunk.map((item) => getDoc(doc(db, 'student_attendance', item.code)))
      ),
      Promise.all(
        chunk.map((item) => getDoc(doc(db, 'student_portal_access', item.code)))
      ),
    ]);

    const batch = writeBatch(db);
    let hasWrites = false;

    chunk.forEach((item, idx) => {
      const snap = summarySnaps[idx];
      const accessSnap = accessSnaps[idx];

      if (!accessSnap.exists()) {
        batch.set(doc(db, 'student_portal_access', item.code), {
          id: item.code,
          student_id: item.studentId,
          student_name: item.cleanName,
          name_normalized: item.normalizedName,
          enrollment_status: item.enrollmentStatus,
          is_active: item.isActive,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
        hasWrites = true;
      }

      if (snap.exists()) {
        const existingData = snap.data() as Record<string, unknown>;
        const existingName = String(existingData.student_name ?? '');
        const existingRecords = sanitizeAttendanceRecordsMap(existingData.records);
        const existingKeys = Object.keys(existingRecords).sort();
        const existingSignature = JSON.stringify({
          n: existingName,
          r: existingKeys.map((k) => `${k}:${existingRecords[k]}`),
        });
        if (existingSignature === item.signature) {
          syncedSignatures.set(item.code, item.signature);
          return;
        }
        batch.update(doc(db, 'student_attendance', item.code), {
          student_name: item.cleanName,
          records: item.records,
          updated_at: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'student_attendance', item.code), {
          id: item.code,
          student_id: item.studentId,
          student_name: item.cleanName,
          records: item.records,
          updated_at: serverTimestamp(),
        });
      }
      syncedSignatures.set(item.code, item.signature);
      hasWrites = true;
    });

    if (hasWrites) {
      await batch.commit();
    }
  }
}

export async function processEndOfDayAttendanceForDate(
  targetDateISO: string
): Promise<AutoAttendanceRunResult | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDateISO)) {
    return null;
  }

  // Only process dates strictly before today in Africa/Cairo
  const cairoToday = getCairoTodayISO();
  if (targetDateISO >= cairoToday) {
    return null;
  }

  const existingPromise = inFlightAutoAttendanceRuns.get(targetDateISO);
  if (existingPromise) {
    return existingPromise;
  }

  const runPromise = (async (): Promise<AutoAttendanceRunResult | null> => {
    const runRef = doc(db, 'attendance_auto_runs', targetDateISO);
    try {
      const existingRunSnap = await getDoc(runRef);
      if (existingRunSnap.exists()) {
        return {
          date: targetDateISO,
          alreadyProcessed: true,
          markedAbsentCount: 0,
          skippedExistingCount: 0,
          totalActiveStudents: 0,
        };
      }

      const [studentsSnap, attendanceSnap] = await Promise.all([
        getDocs(
          query(collection(db, 'students'), where('is_active', '==', true))
        ),
        getDocs(
          query(
            collection(db, 'attendance'),
            where('date', '==', targetDateISO)
          )
        ),
      ]);

      const eligibleStudents: EligibleStudentSnapshot[] = [];
      studentsSnap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        if (data.enrollment_status === 'pending') return;
        if (data.is_active === false) return;

        // Skip students created strictly after targetDateISO in Africa/Cairo
        if (data.created_at instanceof Timestamp) {
          const createdCairoISO = getCairoTodayISO(data.created_at.toDate());
          if (createdCairoISO > targetDateISO) {
            return;
          }
        }

        const studentId = sanitizeId(String(data.id ?? d.id));
        const studentName = clampString(String(data.name ?? ''), 100);
        if (studentName.length < 2) return;

        const rawCode =
          typeof data.student_code === 'string' &&
          isValidStudentCodeFormat(data.student_code)
            ? normalizeStudentCode(data.student_code)
            : undefined;

        eligibleStudents.push({
          id: studentId,
          name: studentName,
          subscriptionType: subscriptionTypeFromDb(data.subscription_type),
          studentCode: rawCode,
        });
      });

      const recordedStatusByStudent = new Map<string, string>();
      attendanceSnap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const sid = String(data.student_id ?? '');
        const status = String(data.status ?? '');
        if (sid) {
          recordedStatusByStudent.set(sid, status);
        }
      });

      const candidates: EligibleStudentSnapshot[] = [];
      let skippedFromQuery = 0;

      eligibleStudents.forEach((student) => {
        const existingStatus = recordedStatusByStudent.get(student.id);
        if (existingStatus === 'present' || existingStatus === 'absent') {
          skippedFromQuery += 1;
        } else {
          candidates.push(student);
        }
      });

      const firstChunk = candidates.slice(0, AUTO_ABSENT_TX_CHUNK_SIZE);
      const overflowCandidates = candidates.slice(AUTO_ABSENT_TX_CHUNK_SIZE);

      const tx0Result = await runTransaction(db, async (tx) => {
        const lockSnap = await tx.get(runRef);
        if (lockSnap.exists()) {
          return {
            alreadyProcessed: true,
            markedCount: 0,
            skippedCount: 0,
          };
        }

        // Read phase: inspect every candidate attendance doc in transaction
        const attEntries = await Promise.all(
          firstChunk.map(async (student) => {
            const attId = `${student.id}_${targetDateISO}`;
            const attRef = doc(db, 'attendance', attId);
            const attSnap = await tx.get(attRef);
            return { student, attId, attRef, attSnap };
          })
        );

        let markedCount = 0;
        let skippedInTx = 0;

        // Write phase: never overwrite existing 'present' or 'absent' records
        attEntries.forEach(({ student, attId, attRef, attSnap }) => {
          const dbSubType = subscriptionTypeToDb(student.subscriptionType);
          const dbPaymentStatus = paymentStatusToDb(
            student.subscriptionType,
            undefined
          );

          if (attSnap.exists()) {
            const status = String(attSnap.data().status ?? '');
            if (status === 'present' || status === 'absent') {
              skippedInTx += 1;
              return;
            }
            tx.update(attRef, {
              student_name: student.name,
              subscription_type: dbSubType,
              status: 'absent',
              payment_status: dbPaymentStatus,
              recorded_by: uid,
              updated_at: serverTimestamp(),
            });
            markedCount += 1;
            return;
          }

          tx.set(attRef, {
            id: attId,
            student_id: student.id,
            student_name: student.name,
            date: targetDateISO,
            subscription_type: dbSubType,
            status: 'absent',
            payment_status: dbPaymentStatus,
            recorded_by: uid,
            created_at: serverTimestamp(),
            updated_at: serverTimestamp(),
          });
          markedCount += 1;
        });

        const totalSkipped = skippedFromQuery + skippedInTx;
        tx.set(runRef, {
          id: targetDateISO,
          date: targetDateISO,
          marked_absent_count: markedCount + overflowCandidates.length,
          total_active_students: eligibleStudents.length,
          skipped_existing_count: totalSkipped,
          triggered_by: uid,
          timezone: 'Africa/Cairo',
          processed_at: serverTimestamp(),
        });

        return {
          alreadyProcessed: false,
          markedCount,
          skippedCount: totalSkipped,
        };
      });

      if (tx0Result.alreadyProcessed) {
        return {
          date: targetDateISO,
          alreadyProcessed: true,
          markedAbsentCount: 0,
          skippedExistingCount: 0,
          totalActiveStudents: eligibleStudents.length,
        };
      }

      let overflowMarked = 0;
      let overflowSkipped = 0;

      for (
        let i = 0;
        i < overflowCandidates.length;
        i += AUTO_ABSENT_TX_CHUNK_SIZE
      ) {
        const chunk = overflowCandidates.slice(
          i,
          i + AUTO_ABSENT_TX_CHUNK_SIZE
        );
        const chunkRes = await runTransaction(db, async (tx) => {
          const attEntries = await Promise.all(
            chunk.map(async (student) => {
              const attId = `${student.id}_${targetDateISO}`;
              const attRef = doc(db, 'attendance', attId);
              const attSnap = await tx.get(attRef);
              return { student, attId, attRef, attSnap };
            })
          );

          let chunkMarked = 0;
          let chunkSkipped = 0;

          attEntries.forEach(({ student, attId, attRef, attSnap }) => {
            const dbSubType = subscriptionTypeToDb(student.subscriptionType);
            const dbPaymentStatus = paymentStatusToDb(
              student.subscriptionType,
              undefined
            );

            if (attSnap.exists()) {
              const status = String(attSnap.data().status ?? '');
              if (status === 'present' || status === 'absent') {
                chunkSkipped += 1;
                return;
              }
              tx.update(attRef, {
                student_name: student.name,
                subscription_type: dbSubType,
                status: 'absent',
                payment_status: dbPaymentStatus,
                recorded_by: uid,
                updated_at: serverTimestamp(),
              });
              chunkMarked += 1;
              return;
            }

            tx.set(attRef, {
              id: attId,
              student_id: student.id,
              student_name: student.name,
              date: targetDateISO,
              subscription_type: dbSubType,
              status: 'absent',
              payment_status: dbPaymentStatus,
              recorded_by: uid,
              created_at: serverTimestamp(),
              updated_at: serverTimestamp(),
            });
            chunkMarked += 1;
          });

          return { chunkMarked, chunkSkipped };
        });

        overflowMarked += chunkRes.chunkMarked;
        overflowSkipped += chunkRes.chunkSkipped;
      }

      await syncMarkedAbsentToStudentSummaries(targetDateISO, candidates);

      return {
        date: targetDateISO,
        alreadyProcessed: false,
        markedAbsentCount: tx0Result.markedCount + overflowMarked,
        skippedExistingCount: tx0Result.skippedCount + overflowSkipped,
        totalActiveStudents: eligibleStudents.length,
      };
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `attendance_auto_runs/${targetDateISO}`
      );
    } finally {
      inFlightAutoAttendanceRuns.delete(targetDateISO);
    }
  })();

  inFlightAutoAttendanceRuns.set(targetDateISO, runPromise);
  return runPromise;
}

export async function runAutomaticEndOfDayAttendanceCatchUp(): Promise<AutoAttendanceRunResult | null> {
  const yesterdayCairoISO = getCairoYesterdayISO();
  return processEndOfDayAttendanceForDate(yesterdayCairoISO);
}

/**
 * Immediately marks any unrecorded active students on `dateISO` as 'absent'
 * without overwriting students who already have 'present' or 'absent' in Firestore.
 */
export async function markUnrecordedStudentsAbsentForDateInFirestore(
  dateISO: string,
  students: Student[],
  excludeStudentIds: string[] = []
): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    return 0;
  }

  const excludeSet = new Set(excludeStudentIds.map((id) => sanitizeId(id)));
  const path = `attendance/*_${dateISO}`;

  try {
    const existingSnap = await getDocs(
      query(collection(db, 'attendance'), where('date', '==', dateISO))
    );

    const existingByStudent = new Map<
      string,
      { exists: boolean; status: string }
    >();
    existingSnap.docs.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      const sid = sanitizeId(String(data.student_id ?? ''));
      if (sid) {
        existingByStudent.set(sid, {
          exists: true,
          status: String(data.status ?? ''),
        });
      }
    });

    const candidates = students.filter((student) => {
      if (student.enrollmentStatus === 'pending') return false;
      const sid = sanitizeId(student.id);
      if (excludeSet.has(sid)) return false;
      const existing = existingByStudent.get(sid);
      if (
        existing &&
        (existing.status === 'present' || existing.status === 'absent')
      ) {
        return false;
      }
      return clampString(student.name, 100).length >= 2;
    });

    if (candidates.length === 0) {
      return 0;
    }

    const BATCH_LIMIT = 400;
    let markedCount = 0;

    for (let i = 0; i < candidates.length; i += BATCH_LIMIT) {
      const chunk = candidates.slice(i, i + BATCH_LIMIT);
      const batch = writeBatch(db);

      chunk.forEach((student) => {
        const studentId = sanitizeId(student.id);
        const attId = `${studentId}_${dateISO}`;
        const attRef = doc(db, 'attendance', attId);
        const existing = existingByStudent.get(studentId);
        const cleanName = clampString(student.name, 100);
        const dbSubType = subscriptionTypeToDb(student.subscriptionType);
        const dbPaymentStatus = paymentStatusToDb(
          student.subscriptionType,
          undefined
        );

        if (existing?.exists) {
          batch.update(attRef, {
            student_name: cleanName,
            subscription_type: dbSubType,
            status: 'absent',
            payment_status: dbPaymentStatus,
            recorded_by: uid,
            updated_at: serverTimestamp(),
          });
        } else {
          batch.set(attRef, {
            id: attId,
            student_id: studentId,
            student_name: cleanName,
            date: dateISO,
            subscription_type: dbSubType,
            status: 'absent',
            payment_status: dbPaymentStatus,
            recorded_by: uid,
            created_at: serverTimestamp(),
            updated_at: serverTimestamp(),
          });
        }
        markedCount += 1;
      });

      await batch.commit();
    }

    await syncMarkedAbsentToStudentSummaries(dateISO, candidates);

    return markedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Competitions & Registrations (Admin)
// ---------------------------------------------------------------------------

export async function createCompetitionInFirestore(data: {
  title: string;
  month: string;
  description: string;
  location: string;
  registrationDeadline: string;
  status: CompetitionStatus;
  coverImage: string;
  note: string;
  boysContact: string;
  girlsContact: string;
  levels: CompetitionLevel[];
}): Promise<void> {
  const compId = `comp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const path = `competitions/${compId}`;
  try {
    const safeCover = data.coverImage
      ? await compressDataUrlIfNeeded(data.coverImage, 450_000)
      : '';
    await setDoc(doc(db, 'competitions', compId), {
      id: compId,
      title: clampString(data.title, 150),
      month: clampString(data.month, 60),
      description: clampString(data.description, 1000),
      location: clampString(data.location, 200),
      cover_image: safeCover,
      note: clampString(data.note, 1000),
      boys_contact: clampString(data.boysContact, 300),
      girls_contact: clampString(data.girlsContact, 300),
      registration_deadline: data.registrationDeadline,
      status: competitionStatusToDb(data.status),
      levels: data.levels.slice(0, 10).map((lvl, idx) => ({
        id: sanitizeId(lvl.id || `lvl-${idx + 1}`),
        name: lvl.name,
        memorization_scope: clampString(lvl.memorizationScope, 200),
        conditions: clampString(lvl.conditions ?? '', 500),
      })),
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCompetitionInFirestore(
  competitionId: string,
  data: Partial<{
    title: string;
    month: string;
    description: string;
    location: string;
    registrationDeadline: string;
    status: CompetitionStatus;
    coverImage: string;
    note: string;
    boysContact: string;
    girlsContact: string;
    levels: CompetitionLevel[];
  }>
): Promise<void> {
  const cleanId = sanitizeId(competitionId);
  const path = `competitions/${cleanId}`;
  try {
    const updates: Record<string, unknown> = {
      updated_at: serverTimestamp(),
    };
    if (data.title !== undefined) updates.title = clampString(data.title, 150);
    if (data.month !== undefined) updates.month = clampString(data.month, 60);
    if (data.description !== undefined)
      updates.description = clampString(data.description, 1000);
    if (data.location !== undefined)
      updates.location = clampString(data.location, 200);
    if (data.registrationDeadline !== undefined)
      updates.registration_deadline = data.registrationDeadline;
    if (data.status !== undefined)
      updates.status = competitionStatusToDb(data.status);
    if (data.coverImage !== undefined) {
      updates.cover_image = data.coverImage
        ? await compressDataUrlIfNeeded(data.coverImage, 450_000)
        : '';
    }
    if (data.note !== undefined) updates.note = clampString(data.note, 1000);
    if (data.boysContact !== undefined)
      updates.boys_contact = clampString(data.boysContact, 300);
    if (data.girlsContact !== undefined)
      updates.girls_contact = clampString(data.girlsContact, 300);
    if (data.levels !== undefined) {
      updates.levels = data.levels.slice(0, 10).map((lvl, idx) => ({
        id: sanitizeId(lvl.id || `lvl-${idx + 1}`),
        name: lvl.name,
        memorization_scope: clampString(lvl.memorizationScope, 200),
        conditions: clampString(lvl.conditions ?? '', 500),
      }));
    }

    await updateDoc(doc(db, 'competitions', cleanId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCompetitionWithRegistrationsInFirestore(
  competitionId: string,
  relatedRegistrations: CompetitionRegistration[]
): Promise<void> {
  const cleanId = sanitizeId(competitionId);
  const path = `competitions/${cleanId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'competitions', cleanId));
    relatedRegistrations.forEach((reg) => {
      const regId = sanitizeId(reg.id);
      batch.delete(doc(db, 'competition_registrations', regId));
      batch.delete(doc(db, 'competition_reg_locks', regId));
      if (reg.trackingCode && isValidTrackingCodeFormat(reg.trackingCode)) {
        batch.delete(doc(db, 'tracking_lookup', reg.trackingCode));
      }
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateCompetitionRegistrationWithTracking(
  registration: CompetitionRegistration,
  updates: { status?: RecitationRequestStatus; sheikhNote?: string }
): Promise<void> {
  const regId = sanitizeId(registration.id);
  const path = `competition_registrations/${regId}`;
  try {
    const batch = writeBatch(db);
    const nextStatus =
      updates.status !== undefined
        ? requestStatusToDb(updates.status)
        : requestStatusToDb(registration.status);
    const nextNote =
      updates.sheikhNote !== undefined
        ? clampString(updates.sheikhNote, 500)
        : clampString(registration.sheikhNote ?? '', 500);

    batch.update(doc(db, 'competition_registrations', regId), {
      status: nextStatus,
      admin_note: nextNote,
      updated_at: serverTimestamp(),
    });

    if (
      registration.trackingCode &&
      isValidTrackingCodeFormat(registration.trackingCode)
    ) {
      batch.update(doc(db, 'tracking_lookup', registration.trackingCode), {
        status: nextStatus,
        admin_note: nextNote,
        updated_at: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCompetitionRegistrationInFirestore(
  registration: CompetitionRegistration
): Promise<void> {
  const regId = sanitizeId(registration.id);
  const path = `competition_registrations/${regId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'competition_registrations', regId));
    batch.delete(doc(db, 'competition_reg_locks', regId));
    if (
      registration.trackingCode &&
      isValidTrackingCodeFormat(registration.trackingCode)
    ) {
      batch.delete(doc(db, 'tracking_lookup', registration.trackingCode));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Recitation Requests (Admin)
// ---------------------------------------------------------------------------

export async function createRecitationRequestByAdmin(
  student: Student,
  studentNote: string
): Promise<void> {
  const reqId = `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const todayISO = getTodayLocalISO();
  const trackingCode = await allocateUniqueTrackingCode();
  const path = `recitation_requests/${reqId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'recitation_requests', reqId), {
      id: reqId,
      student_name: clampString(student.name, 100),
      student_id: sanitizeId(student.id),
      request_date: todayISO,
      student_note: clampString(studentNote, 300),
      status: 'pending',
      admin_note: '',
      tracking_code: trackingCode,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    batch.set(doc(db, 'tracking_lookup', trackingCode), {
      id: trackingCode,
      kind: 'recitation',
      request_id: reqId,
      type_label: 'طلب تسميع',
      detail_label: clampString(studentNote, 200),
      student_name: clampString(student.name, 100),
      request_date: todayISO,
      status: 'pending',
      admin_note: '',
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRecitationRequestWithTracking(
  request: RecitationRequest,
  updates: {
    status?: RecitationRequestStatus;
    sheikhNote?: string;
  }
): Promise<void> {
  const reqId = sanitizeId(request.id);
  const path = `recitation_requests/${reqId}`;
  try {
    const batch = writeBatch(db);
    const nextStatus =
      updates.status !== undefined
        ? requestStatusToDb(updates.status)
        : requestStatusToDb(request.status);
    const nextNote =
      updates.sheikhNote !== undefined
        ? clampString(updates.sheikhNote, 500)
        : clampString(request.sheikhNote, 500);

    batch.update(doc(db, 'recitation_requests', reqId), {
      status: nextStatus,
      admin_note: nextNote,
      updated_at: serverTimestamp(),
    });

    if (
      request.trackingCode &&
      isValidTrackingCodeFormat(request.trackingCode)
    ) {
      batch.update(doc(db, 'tracking_lookup', request.trackingCode), {
        status: nextStatus,
        admin_note: nextNote,
        updated_at: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Users Management (Admin)
// ---------------------------------------------------------------------------

export async function updateUserProfileInFirestore(
  userId: string,
  updates: { fullName: string; status: AccountStatus; role?: UserRole }
): Promise<void> {
  const cleanId = sanitizeId(userId);
  const path = `users/${cleanId}`;
  try {
    const payload: Record<string, unknown> = {
      full_name: clampString(updates.fullName, 100),
      is_active: updates.status === 'نشط',
      updated_at: serverTimestamp(),
    };
    if (updates.role === 'admin' || updates.role === 'attendance_staff') {
      payload.role = updates.role;
    }
    if (updates.status === 'نشط') {
      payload.approval_status = 'approved';
    }
    await updateDoc(doc(db, 'users', cleanId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleUserStatusInFirestore(
  user: AppUser
): Promise<void> {
  const cleanId = sanitizeId(user.id);
  const path = `users/${cleanId}`;
  const activating = user.status !== 'نشط';
  try {
    const payload: Record<string, unknown> = {
      is_active: activating,
      updated_at: serverTimestamp(),
    };
    if (activating) {
      payload.approval_status = 'approved';
    }
    await updateDoc(doc(db, 'users', cleanId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function approveSupervisorRequestInFirestore(
  userId: string
): Promise<void> {
  const cleanId = sanitizeId(userId);
  const path = `users/${cleanId}`;
  try {
    await updateDoc(doc(db, 'users', cleanId), {
      approval_status: 'approved',
      is_active: true,
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rejectSupervisorRequestInFirestore(
  userId: string
): Promise<void> {
  const cleanId = sanitizeId(userId);
  const path = `users/${cleanId}`;
  try {
    await updateDoc(doc(db, 'users', cleanId), {
      approval_status: 'rejected',
      is_active: false,
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserFromFirestore(userId: string): Promise<void> {
  const cleanId = sanitizeId(userId);
  const path = `users/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
