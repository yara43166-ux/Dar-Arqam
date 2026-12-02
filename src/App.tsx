import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Info, CheckCircle2, X } from 'lucide-react';
import { Sidebar, NavItem } from './components/Sidebar';
import { Header } from './components/Header';
import { StatCards } from './components/StatCards';
import { AttendanceSummary } from './components/AttendanceSummary';
import { AlertsPanel } from './components/AlertsPanel';
import { QuickActions } from './components/QuickActions';
import { StudentsManagementPage } from './components/students/StudentsManagementPage';
import { StudentFormModal } from './components/students/StudentFormModal';
import { StudentDetailsModal } from './components/students/StudentDetailsModal';
import { AttendanceManagementPage } from './components/attendance/AttendanceManagementPage';
import { SubscriptionsManagementPage } from './components/subscriptions/SubscriptionsManagementPage';
import { RecitationsPage } from './components/recitations/RecitationsPage';
import { CompetitionsPage } from './components/competitions/CompetitionsPage';
import {
  CompetitionFormModal,
  CompetitionFormPayload,
} from './components/competitions/CompetitionFormModal';
import { QuickActionItem } from './types/dashboard';
import {
  Student,
  StudentPortalSession,
  SubscriptionType,
} from './types/student';
import {
  AttendanceStatus,
  DailyRecordsByDateMap,
  MonthlySubscriptionsByMonthMap,
  UnpaidSessionsAlert,
  computeUnpaidAttendedSessionsAlerts,
  formatArabicDate,
  formatArabicMonth,
  getMonthKeyFromDate,
  getMsUntilNextCairoMidnight,
  getTodayLocalISO,
} from './types/attendance';
import {
  MonthlyPeriodsMap,
  MonthlySubscriptionStatus,
  addDaysISO,
} from './types/subscription';
import {
  RecitationRequest,
  RecitationRequestStatus,
} from './types/recitation';
import {
  CompetitionLevel,
  CompetitionRegistration,
  CompetitionStatus,
  QuranCompetition,
  getEffectiveCompetitionStatus,
  isCompetitionDeadlineReached,
  normalizeCompetitionDeadlines,
} from './types/competition';
import { LoginPage } from './components/auth/LoginPage';
import { PublicPortalPage, PublicTab } from './components/public/PublicPortalPage';
import { TreasuryPage } from './components/treasury/TreasuryPage';
import { UsersManagementPage } from './components/users/UsersManagementPage';
import { UserFormPayload } from './components/users/UserFormModal';
import { SettingsPage } from './components/settings/SettingsPage';
import { StaffQuickNav, StaffSectionId } from './components/staff/StaffQuickNav';
import { StaffStudentsSection } from './components/staff/StaffStudentsSection';
import { StaffAttendanceSection } from './components/staff/StaffAttendanceSection';
import { StaffSubscriptionsSection } from './components/staff/StaffSubscriptionsSection';
import { StaffAlertsSection } from './components/staff/StaffAlertsSection';
import { useDarSettings } from './context/SettingsContext';
import { UnifiedStudentRequest } from './types/tracking';
import {
  PaymentTransaction,
  TreasuryEntry,
  TreasuryEntryType,
} from './types/treasury';
import {
  AppPageId,
  AppUser,
  AuthSession,
  ROLE_PERMISSIONS,
  canAccessPage,
} from './types/user';
import {
  createSupervisorAccountWithAuth,
  signOutStaff,
  subscribeToAuthSession,
} from './firebase/auth';
import {
  addStudentToFirestore,
  approvePendingStudentInFirestore,
  approveSupervisorRequestInFirestore,
  createCompetitionInFirestore,
  createRecitationRequestByAdmin,
  createTreasuryEntryInFirestore,
  deleteCompetitionRegistrationInFirestore,
  deleteCompetitionWithRegistrationsInFirestore,
  deletePaymentTransactionInFirestore,
  deleteStudentFromFirestore,
  deleteTreasuryEntryInFirestore,
  deleteUserFromFirestore,
  generateMissingStudentCodeInFirestore,
  lookupTrackingByCode,
  markUnrecordedStudentsAbsentForDateInFirestore,
  recordMonthlyPaymentInFirestore,
  rejectSupervisorRequestInFirestore,
  resetTreasuryInFirestore,
  runAutomaticEndOfDayAttendanceCatchUp,
  submitPublicCompetitionRegistration,
  submitPublicRecitationRequest,
  subscribeAttendance,
  subscribeCompetitionRegistrations,
  subscribeCompetitions,
  subscribePaymentTransactions,
  subscribePayments,
  subscribeRecitationRequests,
  subscribeStudents,
  subscribeTreasuryEntries,
  subscribeUsers,
  syncStudentAttendanceSummariesForStaff,
  toggleUserStatusInFirestore,
  updateCompetitionInFirestore,
  updateCompetitionRegistrationWithTracking,
  updateMonthlySubscriptionInFirestore,
  updateRecitationRequestWithTracking,
  updateStudentInFirestore,
  updateUserProfileInFirestore,
  upsertAttendanceRecord,
  verifyStudentPortalSession,
} from './firebase/services';
import { DarLogo } from './components/DarLogo';

type ActivePage = AppPageId;

const PAGE_TITLES: Record<ActivePage, string> = {
  dashboard: 'لوحة التحكم',
  students: 'إدارة الطلاب',
  attendance: 'الحضور والغياب',
  payments: 'الاشتراكات والمدفوعات',
  alerts: 'الإنذارات',
  recitations: 'طلبات التسميع',
  competitions: 'المسابقات القرآنية',
  treasury: 'الخزنة',
  users: 'إدارة المشرفين',
  settings: 'الإعدادات',
};

interface ToastState {
  message: string;
  variant: 'info' | 'success';
}

const LEGACY_DEMO_STORAGE_KEYS = [
  'dar_alarqam_demo_workspace_v1',
  'dar_alarqam_demo_workspace_v2',
  'dar_alarqam_demo_workspace_v3',
  'dar_alarqam_demo_settings_v1',
  'dar_alarqam_students_v1',
  'dar_alarqam_monthly_competitions_v2',
  'dar_alarqam_monthly_comp_regs_v2',
  'dar_alarqam_recitation_requests_v1',
  'dar_alarqam_daily_records_v3',
  'dar_alarqam_monthly_subscriptions_v2',
  'dar_alarqam_monthly_periods_v2',
  'dar_alarqam_settings_v1',
];

const STUDENT_SESSION_STORAGE_KEY = 'dar_alarqam_student_session_v1';

function resolveInitialPublicTabFromLocation(): PublicTab {
  try {
    const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    if (
      path === '/student' ||
      path === '/student-login' ||
      path === '/student-attendance'
    ) {
      return 'attendance';
    }
  } catch {
    // Ignore location access errors
  }
  return 'competitions';
}

function readStoredStudentSession(): StudentPortalSession | null {
  try {
    const raw = window.sessionStorage.getItem(STUDENT_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudentPortalSession>;
    if (
      typeof parsed.studentId === 'string' &&
      typeof parsed.studentName === 'string' &&
      typeof parsed.studentCode === 'string'
    ) {
      return {
        studentId: parsed.studentId,
        studentName: parsed.studentName,
        studentCode: parsed.studentCode,
        enrollmentStatus:
          parsed.enrollmentStatus === 'active' ? 'active' : 'pending',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const { settings } = useDarSettings();
  const [authReady, setAuthReady] = useState(false);

  const [users, setUsers] = useState<AppUser[]>([]);
  const [currentUser, setCurrentUser] = useState<AuthSession | null>(null);
  const [studentSession, setStudentSession] =
    useState<StudentPortalSession | null>(() => readStoredStudentSession());
  const [showStaffLogin, setShowStaffLogin] = useState(false);
  const [initialPublicTab, setInitialPublicTab] = useState<PublicTab>(() =>
    resolveInitialPublicTabFromLocation()
  );
  const [attendanceSnapshotReady, setAttendanceSnapshotReady] = useState(false);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeNavId, setActiveNavId] = useState<ActivePage>('dashboard');
  const [inspectedStudentId, setInspectedStudentId] = useState<string | null>(
    null
  );
  const [toast, setToast] = useState<ToastState | null>(null);

  // Quick Actions modal & navigation signals
  const [isQuickAddStudentOpen, setIsQuickAddStudentOpen] = useState(false);
  const [isQuickCreateCompOpen, setIsQuickCreateCompOpen] = useState(false);
  const [attendanceTodaySignal, setAttendanceTodaySignal] = useState(0);
  const [recordPaymentSignal, setRecordPaymentSignal] = useState(0);

  // Live Firestore-synced domain states
  const [students, setStudents] = useState<Student[]>([]);
  const [dailyRecordsByDate, setDailyRecordsByDate] =
    useState<DailyRecordsByDateMap>({});
  const [monthlySubscriptionsByMonth, setMonthlySubscriptionsByMonth] =
    useState<MonthlySubscriptionsByMonthMap>({});
  const [monthlyPeriods, setMonthlyPeriods] = useState<MonthlyPeriodsMap>({});
  const [paymentTransactions, setPaymentTransactions] = useState<
    PaymentTransaction[]
  >([]);
  const [treasuryEntries, setTreasuryEntries] = useState<TreasuryEntry[]>([]);
  const [recitationRequests, setRecitationRequests] = useState<
    RecitationRequest[]
  >([]);
  const [competitions, setCompetitions] = useState<QuranCompetition[]>([]);
  const [competitionRegistrations, setCompetitionRegistrations] = useState<
    CompetitionRegistration[]
  >([]);

  // Clear any legacy localStorage demo keys once on mount & verify student sessions
  useEffect(() => {
    try {
      LEGACY_DEMO_STORAGE_KEYS.forEach((key) => {
        window.localStorage.removeItem(key);
      });
    } catch {
      // Ignore storage access errors in restricted environments
    }

    let active = true;

    const stored = readStoredStudentSession();
    if (stored) {
      verifyStudentPortalSession(stored).then((verified) => {
        if (!active) return;
        if (!verified) {
          setStudentSession(null);
          try {
            window.sessionStorage.removeItem(STUDENT_SESSION_STORAGE_KEY);
          } catch {
            // Ignore storage error
          }
        } else {
          setStudentSession(verified);
          try {
            window.sessionStorage.setItem(
              STUDENT_SESSION_STORAGE_KEY,
              JSON.stringify(verified)
            );
          } catch {
            // Ignore storage error
          }
        }
      });
    }

    return () => {
      active = false;
    };
  }, []);

  // Sync URL popstate navigation for /student
  useEffect(() => {
    const handlePopState = () => {
      setInitialPublicTab(resolveInitialPublicTabFromLocation());
      setShowStaffLogin(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Subscribe to Firebase Auth session
  useEffect(() => {
    const unsub = subscribeToAuthSession(({ ready, session }) => {
      setAuthReady(ready);
      if (session) {
        setCurrentUser(session);
        setShowStaffLogin(false);
        try {
          if (resolveInitialPublicTabFromLocation() === 'attendance') {
            window.history.replaceState(null, '', '/');
          }
        } catch {
          // Ignore history errors
        }
        setActiveNavId((prev) =>
          canAccessPage(session.role, prev)
            ? prev
            : (ROLE_PERMISSIONS[session.role].defaultPage as ActivePage)
        );
      } else {
        setCurrentUser(null);
        setInspectedStudentId(null);
        setMobileSidebarOpen(false);
      }
    });
    return unsub;
  }, []);

  // Subscribe to public Quran competitions feed in Firestore
  useEffect(() => {
    const unsub = subscribeCompetitions(setCompetitions);
    return unsub;
  }, []);

  // Subscribe to protected Firestore collections when authenticated via Firebase
  useEffect(() => {
    if (!currentUser) {
      setStudents([]);
      setMonthlyPeriods({});
      setDailyRecordsByDate({});
      setAttendanceSnapshotReady(false);
      setMonthlySubscriptionsByMonth({});
      setPaymentTransactions([]);
      setTreasuryEntries([]);
      setRecitationRequests([]);
      setCompetitionRegistrations([]);
      setUsers([]);
      return;
    }

    setAttendanceSnapshotReady(false);
    const unsubs: Array<() => void> = [];

    if (currentUser.role === 'admin') {
      unsubs.push(subscribeRecitationRequests(setRecitationRequests));
      unsubs.push(
        subscribeCompetitionRegistrations(setCompetitionRegistrations)
      );
      unsubs.push(subscribeUsers(setUsers));
      unsubs.push(subscribePaymentTransactions(setPaymentTransactions));
      unsubs.push(subscribeTreasuryEntries(setTreasuryEntries));
    }

    unsubs.push(
      subscribeStudents((list, periods) => {
        setStudents(list);
        setMonthlyPeriods(periods);
      })
    );
    unsubs.push(
      subscribeAttendance((dailyMap) => {
        setDailyRecordsByDate(dailyMap);
        setAttendanceSnapshotReady(true);
      })
    );
    unsubs.push(subscribePayments(setMonthlySubscriptionsByMonth));

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [currentUser]);

  const syncedSummarySignaturesRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    if (!currentUser) {
      syncedSummarySignaturesRef.current.clear();
      return;
    }
    if (!attendanceSnapshotReady || students.length === 0) return;

    void syncStudentAttendanceSummariesForStaff(
      students,
      dailyRecordsByDate,
      syncedSummarySignaturesRef.current
    );
  }, [currentUser, attendanceSnapshotReady, students, dailyRecordsByDate]);

  const activeEnrolledStudents = useMemo(
    () => students.filter((s) => s.enrollmentStatus !== 'pending'),
    [students]
  );

  const dailyRecordsRef = useRef<DailyRecordsByDateMap>(dailyRecordsByDate);
  dailyRecordsRef.current = dailyRecordsByDate;
  const activeEnrolledStudentsRef = useRef<Student[]>(activeEnrolledStudents);
  activeEnrolledStudentsRef.current = activeEnrolledStudents;
  const attendanceQueueByDateRef = useRef<Map<string, Promise<void>>>(
    new Map()
  );
  const pendingPositiveAttendanceByDateRef = useRef<Map<string, Set<string>>>(
    new Map()
  );

  const pendingStudentsCount = useMemo(
    () => students.filter((s) => s.enrollmentStatus === 'pending').length,
    [students]
  );

  const pendingUsersCount = useMemo(
    () => users.filter((u) => u.approvalStatus === 'pending').length,
    [users]
  );

  const displayCompetitions = useMemo(
    () => normalizeCompetitionDeadlines(competitions).list,
    [competitions]
  );

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist deadline closures in Firestore for Admin sessions
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'admin') return;
    competitions.forEach((comp) => {
      if (
        comp.status === 'التسجيل مفتوح' &&
        isCompetitionDeadlineReached(comp.registrationDeadline)
      ) {
        void updateCompetitionInFirestore(comp.id, {
          status: 'التسجيل مغلق',
        });
      }
    });
  }, [competitions, currentUser]);

  // Automatic end-of-day absence marking at 12:00 AM Africa/Cairo (+ catch-up on staff/admin login)
  useEffect(() => {
    if (!currentUser) return;

    let active = true;
    let midnightTimer: number | null = null;

    const executeCatchUp = async () => {
      try {
        const result = await runAutomaticEndOfDayAttendanceCatchUp();
        if (
          active &&
          result &&
          !result.alreadyProcessed &&
          result.markedAbsentCount > 0
        ) {
          setToast({
            message: `تم تسجيل الغياب التلقائي لـ ${result.markedAbsentCount} طالب عن يوم ${result.date} (توقيت القاهرة).`,
            variant: 'info',
          });
        }
      } catch {
        // Structured errors are handled inside the Firestore service
      }
    };

    const scheduleNextCairoMidnight = () => {
      if (!active) return;
      if (midnightTimer !== null) {
        window.clearTimeout(midnightTimer);
      }
      const delayMs = getMsUntilNextCairoMidnight() + 1500;
      midnightTimer = window.setTimeout(() => {
        void executeCatchUp().finally(() => {
          scheduleNextCairoMidnight();
        });
      }, delayMs);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void executeCatchUp();
        scheduleNextCairoMidnight();
      }
    };

    void executeCatchUp();
    scheduleNextCairoMidnight();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      active = false;
      if (midnightTimer !== null) {
        window.clearTimeout(midnightTimer);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [currentUser]);

  // Merge active monthly subscription period status into current month payment map
  const effectiveMonthlySubscriptionsByMonth = useMemo(() => {
    const todayISO = getTodayLocalISO();
    const currentMonthKey = getMonthKeyFromDate(todayISO);
    const next: MonthlySubscriptionsByMonthMap = {
      ...monthlySubscriptionsByMonth,
    };
    const existingMonth = { ...(next[currentMonthKey] ?? {}) };
    let changed = false;

    activeEnrolledStudents.forEach((student) => {
      if (
        student.subscriptionType !== 'شهري' &&
        student.subscriptionType !== 'حالة خاصة'
      )
        return;
      if (student.monthlyStatus && student.monthlyStatus !== 'مدفوع') {
        if (existingMonth[student.id]) {
          delete existingMonth[student.id];
          changed = true;
        }
        return;
      }
      const period = monthlyPeriods[student.id];
      if (
        period &&
        period.status === 'مدفوع' &&
        !existingMonth[student.id] &&
        todayISO >= period.startDate &&
        todayISO <= period.renewalDate
      ) {
        existingMonth[student.id] = {
          studentId: student.id,
          studentName: student.name,
          monthKey: currentMonthKey,
          subscriptionType: student.subscriptionType,
          paymentStatus: 'مدفوع',
          paidAtDate: period.startDate,
        };
        changed = true;
      }
    });

    if (changed) {
      next[currentMonthKey] = existingMonth;
    }
    return next;
  }, [activeEnrolledStudents, monthlyPeriods, monthlySubscriptionsByMonth]);

  const showNotice = useCallback(
    (message: string, variant: 'info' | 'success' = 'info') => {
      setToast({ message, variant });
    },
    []
  );

  const handleFirebaseLoginSuccess = (session: AuthSession) => {
    const defaultPage = ROLE_PERMISSIONS[session.role].defaultPage;
    setCurrentUser(session);
    setShowStaffLogin(false);
    setActiveNavId(defaultPage);
    setInspectedStudentId(null);
    setMobileSidebarOpen(false);
    showNotice(`مرحبًا بك، ${session.fullName}.`, 'success');
  };

  const handleStudentLoginSuccess = (session: StudentPortalSession) => {
    setStudentSession(session);
    setShowStaffLogin(false);
    try {
      window.sessionStorage.setItem(
        STUDENT_SESSION_STORAGE_KEY,
        JSON.stringify(session)
      );
    } catch {
      // Ignore storage errors
    }
    showNotice(
      `مرحبًا بك، ${session.studentName}. كود الطالب الخاص بك: ${session.studentCode}`,
      'success'
    );
  };

  const handleStudentLogout = () => {
    setStudentSession(null);
    try {
      window.sessionStorage.removeItem(STUDENT_SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    showNotice('تم تسجيل خروج الطالب.', 'info');
  };

  const handleLogout = async () => {
    await signOutStaff();
    setCurrentUser(null);
    setShowStaffLogin(false);
    setInspectedStudentId(null);
    setMobileSidebarOpen(false);
    setActiveNavId('dashboard');
    setToast(null);
  };

  // Users Management handlers (Admin only)
  const handleCreateUser = async (
    payload: UserFormPayload
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || !ROLE_PERMISSIONS[currentUser.role].canManageUsers) {
      const msg = 'ليست لديك صلاحية لإدارة المشرفين.';
      showNotice(msg);
      return { ok: false, error: msg };
    }

    const res = await createSupervisorAccountWithAuth({
      fullName: payload.fullName,
      username: payload.username,
      temporaryPassword: payload.temporaryPassword,
      role: payload.role,
      isActive: payload.status === 'نشط',
    });

    if (!res.ok) {
      return { ok: false, error: res.error ?? 'تعذر إنشاء الحساب.' };
    }

    showNotice(`تم إنشاء حساب «${payload.fullName}» بنجاح.`, 'success');
    return { ok: true };
  };

  const handleUpdateUser = async (
    userId: string,
    payload: UserFormPayload
  ) => {
    if (!currentUser || !ROLE_PERMISSIONS[currentUser.role].canManageUsers) {
      showNotice('ليست لديك صلاحية لتعديل المشرفين.');
      return;
    }
    const target = users.find((u) => u.id === userId);
    if (!target || target.isSystemPrimary) return;

    await updateUserProfileInFirestore(userId, {
      fullName: payload.fullName,
      status: payload.status,
      role: payload.role,
    });
    showNotice(`تم تحديث بيانات المشرف «${payload.fullName}» بنجاح.`, 'success');
  };

  const handleToggleUserStatus = async (userId: string) => {
    if (!currentUser || !ROLE_PERMISSIONS[currentUser.role].canManageUsers) {
      showNotice('ليست لديك صلاحية لتغيير حالة المشرفين.');
      return;
    }
    const target = users.find((u) => u.id === userId);
    if (!target || target.isSystemPrimary) return;

    const nextStatus = target.status === 'نشط' ? 'معطل' : 'نشط';

    await toggleUserStatusInFirestore(target);
    showNotice(
      nextStatus === 'نشط'
        ? `تم تفعيل حساب «${target.fullName}» بنجاح.`
        : `تم تعطيل حساب «${target.fullName}» ومنعه من تسجيل الدخول.`,
      nextStatus === 'نشط' ? 'success' : 'info'
    );
  };

  const handleApproveSupervisor = async (userId: string) => {
    if (!currentUser || !ROLE_PERMISSIONS[currentUser.role].canManageUsers) {
      showNotice('ليست لديك صلاحية لإدارة المشرفين.');
      return;
    }
    const target = users.find((u) => u.id === userId);
    if (!target || target.isSystemPrimary) return;

    await approveSupervisorRequestInFirestore(userId);
    showNotice(
      `تمت الموافقة على حساب المشرف «${target.fullName}» وتفعيله بنجاح.`,
      'success'
    );
  };

  const handleRejectSupervisor = async (userId: string) => {
    if (!currentUser || !ROLE_PERMISSIONS[currentUser.role].canManageUsers) {
      showNotice('ليست لديك صلاحية لإدارة المشرفين.');
      return;
    }
    const target = users.find((u) => u.id === userId);
    if (!target || target.isSystemPrimary) return;

    await rejectSupervisorRequestInFirestore(userId);
    showNotice(`تم رفض طلب حساب «${target.fullName}».`, 'info');
  };

  const handleDeleteUser = async (userId: string) => {
    if (!currentUser || !ROLE_PERMISSIONS[currentUser.role].canManageUsers) {
      showNotice('ليست لديك صلاحية لحذف المشرفين.');
      return;
    }
    const target = users.find((u) => u.id === userId);
    if (!target || target.isSystemPrimary) return;

    await deleteUserFromFirestore(userId);
    showNotice(`تم حذف حساب «${target.fullName}».`, 'info');
  };

  const inspectedStudent = useMemo(
    () => students.find((s) => s.id === inspectedStudentId) ?? null,
    [students, inspectedStudentId]
  );

  const handleOpenStudentDetails = (student: Student) => {
    if (
      !currentUser ||
      !ROLE_PERMISSIONS[currentUser.role].canViewStudentDetails
    ) {
      return;
    }
    setInspectedStudentId(student.id);
  };

  // Trigger unpaid-sessions alert ONLY when student has 3 or more unpaid attended sessions
  const unpaidSessionAlerts = useMemo(
    () =>
      computeUnpaidAttendedSessionsAlerts(
        activeEnrolledStudents,
        dailyRecordsByDate
      ),
    [activeEnrolledStudents, dailyRecordsByDate]
  );

  // Settle oldest unpaid attended session for a per-session student
  const handlePayOldestUnpaidSession = async (alert: UnpaidSessionsAlert) => {
    const targetDate = alert.unpaidDates[0];
    if (!targetDate) return;

    await upsertAttendanceRecord({
      student: alert.student,
      date: targetDate,
      status: 'حاضر',
      paymentStatus: 'مدفوع',
      logPayment: true,
      amount: settings.sessionFee > 0 ? settings.sessionFee : undefined,
    });

    const remainingUnpaid = alert.count - 1;
    showNotice(
      remainingUnpaid < 3
        ? `تم تسجيل دفع حصة للطالب «${alert.student.name}» (${targetDate}) وتمت إزالة الإنذار تلقائيًا.`
        : `تم تسجيل دفع حصة للطالب «${alert.student.name}» (${targetDate}). المتبقي غير مدفوع: ${remainingUnpaid}.`,
      'success'
    );
  };

  const handleSelectNavItem = (item: NavItem) => {
    setMobileSidebarOpen(false);
    if (!currentUser || !canAccessPage(currentUser.role, item.id)) {
      showNotice('ليست لديك صلاحية للوصول إلى هذا القسم.');
      return;
    }
    if (
      item.id === 'dashboard' ||
      item.id === 'students' ||
      item.id === 'attendance' ||
      item.id === 'payments' ||
      item.id === 'alerts' ||
      item.id === 'recitations' ||
      item.id === 'competitions' ||
      item.id === 'treasury' ||
      item.id === 'users' ||
      item.id === 'settings'
    ) {
      setActiveNavId(item.id);
      return;
    }
    showNotice(`قسم «${item.label}» سيتم بناؤه في المراحل القادمة.`);
  };

  // Students CRUD handlers
  const handleAddStudent = async (data: {
    name: string;
    subscriptionType: SubscriptionType;
  }) => {
    if (!currentUser || !ROLE_PERMISSIONS[currentUser.role].canAddStudents) {
      showNotice('ليست لديك صلاحية لإضافة الطلاب.');
      return;
    }

    const code = await addStudentToFirestore(data);
    showNotice(
      `تمت إضافة الطالب «${data.name}» بنجاح. كود الطالب: ${code}`,
      'success'
    );
  };

  const handleUpdateStudent = async (
    studentId: string,
    data: { name: string; subscriptionType: SubscriptionType }
  ) => {
    await updateStudentInFirestore(studentId, data);
    showNotice(`تم تعديل بيانات الطالب «${data.name}» بنجاح.`, 'success');
  };

  const handleApprovePendingStudent = async (
    student: Student,
    subscriptionType: SubscriptionType
  ) => {
    if (!currentUser || currentUser.role !== 'admin') {
      showNotice('اعتماد الطلاب متاح للمدير الرئيسي فقط.');
      return;
    }
    await approvePendingStudentInFirestore(student, subscriptionType);
    showNotice(
      `تم اعتماد الطالب «${student.name}» باشتراك (${subscriptionType}) بنجاح.`,
      'success'
    );
  };

  const handleGenerateStudentCode = async (student: Student) => {
    const code = await generateMissingStudentCodeInFirestore(student);
    showNotice(
      `تم توليد كود للطالب «${student.name}»: ${code}`,
      'success'
    );
  };

  const handleDeleteStudent = async (studentId: string) => {
    const target = students.find((s) => s.id === studentId);
    await deleteStudentFromFirestore(studentId, target?.studentCode);
    showNotice(`تم حذف الطالب «${target?.name ?? ''}» بنجاح.`, 'success');
  };

  // Monthly Quranic Competitions handlers (Admin)
  const handleCreateCompetition = async (data: CompetitionFormPayload) => {
    const effectiveStatus = getEffectiveCompetitionStatus({
      status: data.status,
      registrationDeadline: data.registrationDeadline,
    });

    await createCompetitionInFirestore({
      ...data,
      status: effectiveStatus,
    });
    showNotice(`تم إنشاء مسابقة «${data.title}» بنجاح.`, 'success');
  };

  const handleUpdateCompetition = async (
    competitionId: string,
    data: CompetitionFormPayload
  ) => {
    const effectiveStatus = getEffectiveCompetitionStatus({
      status: data.status,
      registrationDeadline: data.registrationDeadline,
    });

    await updateCompetitionInFirestore(competitionId, {
      ...data,
      status: effectiveStatus,
    });
    showNotice(`تم تحديث بيانات مسابقة «${data.title}» بنجاح.`, 'success');
  };

  const handleUpdateCompetitionLevels = async (
    competitionId: string,
    levels: CompetitionLevel[]
  ) => {
    await updateCompetitionInFirestore(competitionId, { levels });
    showNotice('تم تحديث مستويات المسابقة بنجاح.', 'success');
  };

  const handleToggleCompetitionRegistration = async (
    competition: QuranCompetition
  ) => {
    const currentEffective = getEffectiveCompetitionStatus(competition);
    if (
      currentEffective !== 'التسجيل مفتوح' &&
      isCompetitionDeadlineReached(competition.registrationDeadline)
    ) {
      showNotice(
        'تم إغلاق التسجيل تلقائيًا لحلول آخر موعد للتسجيل. لفتحه مجددًا عدّل آخر موعد للتسجيل أولًا.',
        'info'
      );
      return;
    }

    const nextStatus: CompetitionStatus =
      currentEffective === 'التسجيل مفتوح'
        ? 'التسجيل مغلق'
        : 'التسجيل مفتوح';

    await updateCompetitionInFirestore(competition.id, {
      status: nextStatus,
    });

    showNotice(
      nextStatus === 'التسجيل مفتوح'
        ? `تم فتح التسجيل في مسابقة «${competition.title}».`
        : `تم إغلاق التسجيل في مسابقة «${competition.title}».`,
      'info'
    );
  };

  const handleDeleteCompetition = async (competitionId: string) => {
    const target = displayCompetitions.find((c) => c.id === competitionId);

    const relatedRegs = competitionRegistrations.filter(
      (r) => r.competitionId === competitionId
    );
    await deleteCompetitionWithRegistrationsInFirestore(
      competitionId,
      relatedRegs
    );
    showNotice(
      `تم حذف مسابقة «${target?.title ?? ''}» بنجاح.`,
      'info'
    );
  };

  const handleUpdateCompetitionRegistration = async (
    registration: CompetitionRegistration,
    updates: { status?: RecitationRequestStatus; sheikhNote?: string }
  ) => {
    await updateCompetitionRegistrationWithTracking(registration, updates);

    if (updates.status === 'مقبول') {
      showNotice(
        `تم قبول تسجيل الطالب «${registration.studentName}» في المسابقة.`,
        'success'
      );
    } else if (updates.status === 'مرفوض') {
      showNotice(
        `تم رفض تسجيل الطالب «${registration.studentName}» في المسابقة.`,
        'info'
      );
    } else {
      showNotice('تم حفظ ملاحظة الشيخ للطلب بنجاح.', 'success');
    }
  };

  const handleDeleteCompetitionRegistration = async (
    registration: CompetitionRegistration
  ) => {
    await deleteCompetitionRegistrationInFirestore(registration);
    showNotice('تم حذف تسجيل الطالب من المسابقة.', 'info');
  };

  // Public Student Portal handlers (with optional linked studentId when logged in)
  const handlePublicCompetitionRegister = async (payload: {
    competition: QuranCompetition;
    level: CompetitionLevel;
    studentName: string;
  }): Promise<{ ok: boolean; trackingCode?: string; error?: string }> => {
    if (
      getEffectiveCompetitionStatus(payload.competition) !== 'التسجيل مفتوح'
    ) {
      return { ok: false, error: 'التسجيل مغلق حاليًا في هذه المسابقة.' };
    }

    return submitPublicCompetitionRegistration({
      ...payload,
      studentId: studentSession?.studentId ?? null,
    });
  };

  const handlePublicRecitationSubmit = async (
    studentNameInput: string
  ): Promise<{ ok: boolean; trackingCode?: string; error?: string }> => {
    return submitPublicRecitationRequest(
      studentNameInput,
      studentSession?.studentId ?? null
    );
  };

  const handleLookupRequestByCode = useCallback(
    async (normalizedCode: string): Promise<UnifiedStudentRequest | null> => {
      return lookupTrackingByCode(normalizedCode);
    },
    []
  );

  const handleAddTreasuryEntry = async (payload: {
    entryType: TreasuryEntryType;
    title: string;
    amount: number;
    entryDate: string;
    note: string;
  }) => {
    await createTreasuryEntryInFirestore(payload);
    showNotice(
      payload.entryType === 'income'
        ? `تم تسجيل إيداع «${payload.title}» في الخزنة بنجاح.`
        : `تم تسجيل مصروف «${payload.title}» في الخزنة بنجاح.`,
      'success'
    );
  };

  const handleDeleteTreasuryEntry = async (entryId: string) => {
    await deleteTreasuryEntryInFirestore(entryId);
    showNotice('تم حذف الحركة من الخزنة.', 'info');
  };

  const handleDeletePaymentTransaction = async (paymentId: string) => {
    await deletePaymentTransactionInFirestore(paymentId);
    showNotice('تم حذف حركة الدفع من الخزنة.', 'info');
  };

  const handleResetTreasury = async () => {
    const result = await resetTreasuryInFirestore();
    const totalDeleted =
      result.deletedPaymentsCount + result.deletedEntriesCount;
    showNotice(
      totalDeleted > 0
        ? `تم تصفير الخزنة وحذف ${totalDeleted} حركة مالية بنجاح.`
        : 'الخزنة فارغة وصافية بالفعل (0 ج.م).',
      'success'
    );
    return result;
  };

  // Recitation requests: create & update handlers
  const handleCreateRecitationRequest = async (
    student: Student,
    studentNote: string
  ) => {
    await createRecitationRequestByAdmin(student, studentNote);
    showNotice('تم إرسال طلب التسميع بنجاح.', 'success');
  };

  const handleUpdateRecitationRequest = async (
    requestId: string,
    updates: {
      status?: RecitationRequestStatus;
      sheikhNote?: string;
    }
  ) => {
    const targetReq = recitationRequests.find((r) => r.id === requestId);
    if (!targetReq) return;

    await updateRecitationRequestWithTracking(targetReq, updates);

    if (updates.status === 'مقبول') {
      showNotice(
        `تم قبول طلب التسميع للطالب «${targetReq.studentName}».`,
        'success'
      );
    } else if (updates.status === 'مرفوض') {
      showNotice(
        `تم رفض طلب التسميع للطالب «${targetReq.studentName}».`,
        'info'
      );
    } else {
      showNotice('تم حفظ ملاحظة الشيخ للطلب بنجاح.', 'success');
    }
  };

  const handleEnsureDateInitialized = useCallback((_date: string) => {}, []);

  const enqueueAttendanceTask = useCallback(
    (
      date: string,
      studentIdToProtect: string | null,
      task: () => Promise<void>
    ): Promise<void> => {
      if (studentIdToProtect) {
        let protectedSet = pendingPositiveAttendanceByDateRef.current.get(date);
        if (!protectedSet) {
          protectedSet = new Set<string>();
          pendingPositiveAttendanceByDateRef.current.set(date, protectedSet);
        }
        protectedSet.add(studentIdToProtect);
      }

      const previous =
        attendanceQueueByDateRef.current.get(date) ?? Promise.resolve();

      const next = previous
        .catch(() => undefined)
        .then(task)
        .finally(() => {
          if (studentIdToProtect) {
            const setForDate =
              pendingPositiveAttendanceByDateRef.current.get(date);
            if (setForDate) {
              setForDate.delete(studentIdToProtect);
              if (setForDate.size === 0) {
                pendingPositiveAttendanceByDateRef.current.delete(date);
              }
            }
          }
          if (attendanceQueueByDateRef.current.get(date) === next) {
            attendanceQueueByDateRef.current.delete(date);
          }
        });

      attendanceQueueByDateRef.current.set(date, next);
      return next;
    },
    []
  );

  const autoMarkUnrecordedAbsent = useCallback(
    async (date: string, primaryStudentId: string) => {
      const enrolled = activeEnrolledStudentsRef.current;
      const dayMap = dailyRecordsRef.current[date] ?? {};
      const hasUnrecorded = enrolled.some(
        (s) =>
          s.id !== primaryStudentId &&
          (!dayMap[s.id] || dayMap[s.id].attendanceStatus === 'لم يسجل')
      );
      if (!hasUnrecorded) return;

      const protectedIds = Array.from(
        pendingPositiveAttendanceByDateRef.current.get(date) ?? []
      );
      const excludeIds = Array.from(
        new Set([primaryStudentId, ...protectedIds])
      );
      await markUnrecordedStudentsAbsentForDateInFirestore(
        date,
        enrolled,
        excludeIds
      );
    },
    []
  );

  const handleMarkRemainingUnrecordedAbsent = async (date: string) => {
    let markedCount = 0;
    await enqueueAttendanceTask(date, null, async () => {
      markedCount = await markUnrecordedStudentsAbsentForDateInFirestore(
        date,
        activeEnrolledStudentsRef.current,
        Array.from(pendingPositiveAttendanceByDateRef.current.get(date) ?? [])
      );
    });

    if (markedCount > 0) {
      showNotice(
        `تم احتساب ${markedCount} طالب من غير المسجلين غائبين ليوم ${date}.`,
        'info'
      );
    }
  };

  // Monthly / special-case students: record attendance and immediately mark remaining unrecorded students absent
  const handleSetMonthlyAttendance = async (
    student: Student,
    date: string,
    status: AttendanceStatus | null
  ) => {
    await enqueueAttendanceTask(
      date,
      status !== null ? student.id : null,
      async () => {
        await upsertAttendanceRecord({
          student,
          date,
          status,
        });
        if (status !== null) {
          await autoMarkUnrecordedAbsent(date, student.id);
        }
      }
    );
  };

  // Monthly & special-case students: register payment without changing daily attendance
  const handleRecordMonthlyPayment = async (student: Student, date: string) => {
    if (
      !currentUser ||
      !ROLE_PERMISSIONS[currentUser.role].canManageMonthlySubscriptions
    ) {
      showNotice('تجديد الاشتراكات متاح للمدير الرئيسي فقط.');
      return;
    }

    const defaultFee =
      student.subscriptionType === 'حالة خاصة'
        ? settings.specialCaseFee
        : settings.monthlyFee;

    await recordMonthlyPaymentInFirestore(
      student,
      date,
      defaultFee > 0 ? defaultFee : undefined
    );

    showNotice(
      `تم تسجيل اشتراك الطالب «${student.name}» لشهر ${formatArabicMonth(date)}.`,
      'success'
    );
  };

  // Per-session students: "دفع الحصة" records payment + attendance = حاضر and marks remaining unrecorded absent
  const handleRecordSessionPayment = async (student: Student, date: string) => {
    await enqueueAttendanceTask(date, student.id, async () => {
      await upsertAttendanceRecord({
        student,
        date,
        status: 'حاضر',
        paymentStatus: 'مدفوع',
        logPayment: true,
        amount: settings.sessionFee > 0 ? settings.sessionFee : undefined,
      });
      await autoMarkUnrecordedAbsent(date, student.id);
    });

    showNotice(
      `تم تسجيل دفع الحصة وحضور الطالب «${student.name}» ليوم ${date}.`,
      'success'
    );
  };

  // Per-session students: record attendance = حاضر with paymentStatus = لم يدفع and mark remaining unrecorded absent
  const handleRecordUnpaidAttendance = async (
    student: Student,
    date: string
  ) => {
    await enqueueAttendanceTask(date, student.id, async () => {
      await upsertAttendanceRecord({
        student,
        date,
        status: 'حاضر',
        paymentStatus: 'لم يدفع',
      });
      await autoMarkUnrecordedAbsent(date, student.id);
    });

    showNotice(
      `تم تسجيل حضور الطالب «${student.name}» ليوم ${date} كحصة غير مدفوعة.`,
      'info'
    );
  };

  // Per-session students: undo payment & revert attendance back to لم يسجل for the selected date
  const handleUndoSessionPayment = async (student: Student, date: string) => {
    await enqueueAttendanceTask(date, null, async () => {
      await upsertAttendanceRecord({
        student,
        date,
        status: null,
        paymentStatus: 'لم يدفع',
      });
    });

    showNotice(
      `تم التراجع عن تسجيل دفع الحصة للطالب «${student.name}».`,
      'info'
    );
  };

  // Per-session students: mark or undo "حاضر" (unpaid) for the selected date
  const handleSetSessionPresent = async (
    student: Student,
    date: string,
    present: boolean
  ) => {
    await enqueueAttendanceTask(date, present ? student.id : null, async () => {
      await upsertAttendanceRecord({
        student,
        date,
        status: present ? 'حاضر' : null,
        paymentStatus: 'لم يدفع',
      });
      if (present) {
        await autoMarkUnrecordedAbsent(date, student.id);
      }
    });

    if (present) {
      showNotice(
        `تم تسجيل حضور الطالب «${student.name}» ليوم ${date} (لم يدفع بعد).`,
        'info'
      );
    } else {
      showNotice(`تم التراجع عن تسجيل حضور الطالب «${student.name}».`, 'info');
    }
  };

  // Per-session students: mark or undo "غائب" for the selected date without registering any payment
  const handleSetSessionAbsent = async (
    student: Student,
    date: string,
    absent: boolean
  ) => {
    await enqueueAttendanceTask(date, absent ? student.id : null, async () => {
      await upsertAttendanceRecord({
        student,
        date,
        status: absent ? 'غائب' : null,
        paymentStatus: 'لم يدفع',
      });
      if (absent) {
        await autoMarkUnrecordedAbsent(date, student.id);
      }
    });

    if (absent) {
      showNotice(`تم تسجيل غياب الطالب «${student.name}».`, 'info');
    } else {
      showNotice(`تم التراجع عن تسجيل غياب الطالب «${student.name}».`, 'info');
    }
  };

  // Monthly / special-case subscription payment / renewal with explicit payment date & optional custom amount
  const handleRenewMonthlySubscription = async (
    student: Student,
    date?: string,
    customAmount?: number
  ) => {
    const paymentDate =
      date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : getTodayLocalISO();
    const defaultFee =
      student.subscriptionType === 'حالة خاصة'
        ? settings.specialCaseFee
        : settings.monthlyFee;
    const effectiveAmount =
      typeof customAmount === 'number' &&
      Number.isFinite(customAmount) &&
      customAmount >= 0
        ? customAmount
        : defaultFee > 0
        ? defaultFee
        : undefined;

    await recordMonthlyPaymentInFirestore(
      student,
      paymentDate,
      effectiveAmount
    );
    showNotice(
      student.subscriptionType === 'حالة خاصة'
        ? `تم تسجيل دفع اشتراك الحالة الخاصة للطالب «${student.name}» بتاريخ ${paymentDate} بنجاح.`
        : `تم تسجيل دفع الاشتراك الشهري للطالب «${student.name}» بتاريخ ${paymentDate} بنجاح.`,
      'success'
    );
  };

  // Edit monthly subscription period dates or status
  const handleUpdateMonthlySubscription = async (
    student: Student,
    data: {
      startDate: string | null;
      renewalDate: string | null;
      status: MonthlySubscriptionStatus;
    }
  ) => {
    await updateMonthlySubscriptionInFirestore(student, data);

    showNotice(
      `تم تعديل بيانات اشتراك الطالب «${student.name}» بنجاح.`,
      'success'
    );
  };

  // Pause monthly subscription
  const handlePauseMonthlySubscription = async (student: Student) => {
    const existing = monthlyPeriods[student.id];
    const todayISO = getTodayLocalISO();

    await updateMonthlySubscriptionInFirestore(student, {
      startDate: existing?.startDate ?? todayISO,
      renewalDate: existing?.renewalDate ?? todayISO,
      status: 'موقوف',
    });

    showNotice(`تم إيقاف اشتراك الطالب «${student.name}».`, 'info');
  };

  const dashboardLiveMetrics = useMemo(() => {
    const todayISO = getTodayLocalISO();
    const todayRecords = dailyRecordsByDate[todayISO] ?? {};
    const totalStudents = activeEnrolledStudents.length;
    const monthlyCount = activeEnrolledStudents.filter(
      (s) => s.subscriptionType === 'شهري'
    ).length;
    const perSessionCount = activeEnrolledStudents.filter(
      (s) => s.subscriptionType === 'بالحصة'
    ).length;
    const specialCaseCount = activeEnrolledStudents.filter(
      (s) => s.subscriptionType === 'حالة خاصة'
    ).length;

    let todayPresentCount = 0;
    let todayAbsentCount = 0;
    activeEnrolledStudents.forEach((student) => {
      const rec = todayRecords[student.id];
      if (!rec) return;
      if (rec.attendanceStatus === 'حاضر') {
        todayPresentCount += 1;
      } else if (rec.attendanceStatus === 'غائب') {
        todayAbsentCount += 1;
      }
    });

    const attendanceRate =
      totalStudents > 0
        ? Math.round((todayPresentCount / totalStudents) * 1000) / 10
        : 0;

    const newRecitationsCount = recitationRequests.filter(
      (r) => r.status === 'جديد'
    ).length;

    const weeklyAttendance = [-5, -4, -3, -2, -1, 0].map((offset) => {
      const dateISO = addDaysISO(todayISO, offset);
      const dayRecords = dailyRecordsByDate[dateISO] ?? {};
      let present = 0;
      let absent = 0;
      activeEnrolledStudents.forEach((student) => {
        const rec = dayRecords[student.id];
        if (!rec) return;
        if (rec.attendanceStatus === 'حاضر') present += 1;
        else if (rec.attendanceStatus === 'غائب') absent += 1;
      });
      const [y, m, d] = dateISO.split('-').map(Number);
      let dayLabel = dateISO.slice(5);
      try {
        dayLabel = new Intl.DateTimeFormat('ar-EG', {
          weekday: 'long',
        }).format(new Date(y, m - 1, d));
      } catch {
        dayLabel = dateISO.slice(5);
      }
      return { day: dayLabel, present, absent };
    });

    return {
      totalStudents,
      monthlyCount,
      perSessionCount,
      specialCaseCount,
      todayPresentCount,
      todayAbsentCount,
      attendanceRate,
      newRecitationsCount,
      totalRecitationsCount: recitationRequests.length,
      todayDateLabel: formatArabicDate(todayISO),
      weeklyAttendance,
    };
  }, [activeEnrolledStudents, dailyRecordsByDate, recitationRequests]);

  const handleTriggerQuickAction = (action: QuickActionItem) => {
    if (!currentUser || currentUser.role !== 'admin') return;

    switch (action.id) {
      case 'add-student':
        setIsQuickAddStudentOpen(true);
        break;
      case 'mark-attendance':
        setAttendanceTodaySignal((n) => n + 1);
        setActiveNavId('attendance');
        break;
      case 'record-payment':
        setRecordPaymentSignal((n) => n + 1);
        setActiveNavId('payments');
        break;
      case 'create-competition':
        setIsQuickCreateCompOpen(true);
        break;
      case 'review-recitations':
        setActiveNavId('recitations');
        break;
      default:
        break;
    }
  };

  const handleQuickAddStudentSave = async (data: {
    name: string;
    subscriptionType: SubscriptionType;
  }) => {
    setIsQuickAddStudentOpen(false);
    await handleAddStudent(data);
  };

  if (!authReady) {
    return (
      <div
        className="min-h-screen bg-[#FAF2DF] text-[#16241B] flex flex-col items-center justify-center p-6"
        dir="rtl"
      >
        <div className="rounded-2xl border border-[#E5DEC9] bg-white px-8 py-7 shadow-sm flex flex-col items-center gap-3">
          <DarLogo />
          <p className="text-sm font-bold text-[#07552F]">
            جارٍ تحميل بوابة دار الأرقم...
          </p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    if (showStaffLogin) {
      return (
        <LoginPage
          initialTab="student"
          onLoginSuccess={handleFirebaseLoginSuccess}
          onStudentLoginSuccess={handleStudentLoginSuccess}
          onBackToPublic={() => setShowStaffLogin(false)}
        />
      );
    }

    return (
      <PublicPortalPage
        competitions={displayCompetitions}
        studentSession={studentSession}
        initialTab={initialPublicTab}
        onSubmitCompetitionRegistration={handlePublicCompetitionRegister}
        onSubmitRecitationRequest={handlePublicRecitationSubmit}
        onLookupRequestByCode={handleLookupRequestByCode}
        onOpenStaffLogin={() => setShowStaffLogin(true)}
        onStudentLoginSuccess={handleStudentLoginSuccess}
        onStudentLogout={handleStudentLogout}
      />
    );
  }

  const effectiveNavId: ActivePage = canAccessPage(currentUser.role, activeNavId)
    ? activeNavId
    : (ROLE_PERMISSIONS[currentUser.role].defaultPage as ActivePage);

  const canInspectStudentDetails =
    ROLE_PERMISSIONS[currentUser.role].canViewStudentDetails;

  return (
    <div className="min-h-screen bg-[#FAF2DF] text-[#16241B] flex">
      {/* Sidebar (RTL right side on desktop, drawer on mobile) */}
      <Sidebar
        activeId={effectiveNavId}
        userRole={currentUser.role}
        alertsCount={unpaidSessionAlerts.length}
        pendingStudentsCount={pendingStudentsCount}
        pendingUsersCount={pendingUsersCount}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectItem={handleSelectNavItem}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          currentUser={currentUser}
          pageTitle={PAGE_TITLES[effectiveNavId]}
          unpaidAlerts={unpaidSessionAlerts}
          newRecitationsCount={dashboardLiveMetrics.newRecitationsCount}
          onOpenStudentDetails={handleOpenStudentDetails}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onActionNotice={(msg) => showNotice(msg, 'info')}
          onLogout={handleLogout}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1360px] w-full mx-auto space-y-6">
          {currentUser.role === 'attendance_staff' ? (
            <>
              <StaffQuickNav
                activeSection={effectiveNavId as StaffSectionId}
                alertsCount={unpaidSessionAlerts.length}
                onSelectSection={(sec) => setActiveNavId(sec)}
              />

              {effectiveNavId === 'students' ? (
                <StaffStudentsSection
                  students={activeEnrolledStudents}
                  onAddStudent={handleAddStudent}
                  onOpenStudentDetails={handleOpenStudentDetails}
                />
              ) : effectiveNavId === 'payments' ? (
                <StaffSubscriptionsSection
                  students={activeEnrolledStudents}
                  monthlyPeriods={monthlyPeriods}
                  dailyRecordsByDate={dailyRecordsByDate}
                  monthlySubscriptionsByMonth={
                    effectiveMonthlySubscriptionsByMonth
                  }
                  unpaidAlerts={unpaidSessionAlerts}
                  onRenewSubscription={handleRenewMonthlySubscription}
                  onRecordSessionPayment={handleRecordSessionPayment}
                  onPayUnpaidSession={handlePayOldestUnpaidSession}
                  onOpenStudentDetails={handleOpenStudentDetails}
                />
              ) : effectiveNavId === 'alerts' ? (
                <StaffAlertsSection
                  unpaidAlerts={unpaidSessionAlerts}
                  onOpenStudentDetails={handleOpenStudentDetails}
                  onPayUnpaidSession={handlePayOldestUnpaidSession}
                />
              ) : (
                <StaffAttendanceSection
                  students={activeEnrolledStudents}
                  dailyRecordsByDate={dailyRecordsByDate}
                  monthlySubscriptionsByMonth={
                    effectiveMonthlySubscriptionsByMonth
                  }
                  onOpenStudentDetails={handleOpenStudentDetails}
                  onEnsureDateInitialized={handleEnsureDateInitialized}
                  onSetMonthlyAttendance={handleSetMonthlyAttendance}
                  onRecordMonthlyPayment={handleRecordMonthlyPayment}
                  onRecordSessionPayment={handleRecordSessionPayment}
                  onRecordUnpaidAttendance={handleRecordUnpaidAttendance}
                  onUndoSessionPayment={handleUndoSessionPayment}
                  onSetSessionAbsent={handleSetSessionAbsent}
                  onMarkUnrecordedAbsent={handleMarkRemainingUnrecordedAbsent}
                />
              )}
            </>
          ) : effectiveNavId === 'students' ? (
            <StudentsManagementPage
              students={students}
              onAddStudent={handleAddStudent}
              onUpdateStudent={handleUpdateStudent}
              onDeleteStudent={handleDeleteStudent}
              onApprovePendingStudent={handleApprovePendingStudent}
              onGenerateStudentCode={handleGenerateStudentCode}
              onOpenStudentDetails={handleOpenStudentDetails}
            />
          ) : effectiveNavId === 'attendance' ? (
            <AttendanceManagementPage
              students={activeEnrolledStudents}
              dailyRecordsByDate={dailyRecordsByDate}
              monthlySubscriptionsByMonth={effectiveMonthlySubscriptionsByMonth}
              resetToTodaySignal={attendanceTodaySignal}
              onOpenStudentDetails={handleOpenStudentDetails}
              onEnsureDateInitialized={handleEnsureDateInitialized}
              onSetMonthlyAttendance={handleSetMonthlyAttendance}
              onRecordMonthlyPayment={handleRecordMonthlyPayment}
              onRecordSessionPayment={handleRecordSessionPayment}
              onUndoSessionPayment={handleUndoSessionPayment}
              onSetSessionPresent={handleSetSessionPresent}
              onSetSessionAbsent={handleSetSessionAbsent}
              onMarkUnrecordedAbsent={handleMarkRemainingUnrecordedAbsent}
            />
          ) : effectiveNavId === 'payments' ? (
            <SubscriptionsManagementPage
              students={activeEnrolledStudents}
              monthlyPeriods={monthlyPeriods}
              dailyRecordsByDate={dailyRecordsByDate}
              monthlySubscriptionsByMonth={effectiveMonthlySubscriptionsByMonth}
              unpaidAlerts={unpaidSessionAlerts}
              openRecordPaymentSignal={recordPaymentSignal}
              onPayUnpaidSession={handlePayOldestUnpaidSession}
              onRecordSessionPayment={handleRecordSessionPayment}
              onOpenStudentDetails={handleOpenStudentDetails}
              onRenewSubscription={handleRenewMonthlySubscription}
              onUpdateSubscription={handleUpdateMonthlySubscription}
              onPauseSubscription={handlePauseMonthlySubscription}
            />
          ) : effectiveNavId === 'recitations' ? (
            <RecitationsPage
              students={activeEnrolledStudents}
              requests={recitationRequests}
              onCreateRequest={handleCreateRecitationRequest}
              onUpdateRequest={handleUpdateRecitationRequest}
              onOpenStudentDetails={handleOpenStudentDetails}
            />
          ) : effectiveNavId === 'competitions' ? (
            <CompetitionsPage
              students={activeEnrolledStudents}
              competitions={displayCompetitions}
              registrations={competitionRegistrations}
              onCreateCompetition={handleCreateCompetition}
              onUpdateCompetition={handleUpdateCompetition}
              onUpdateCompetitionLevels={handleUpdateCompetitionLevels}
              onToggleRegistrationOpen={handleToggleCompetitionRegistration}
              onDeleteCompetition={handleDeleteCompetition}
              onUpdateRegistration={handleUpdateCompetitionRegistration}
              onDeleteRegistration={handleDeleteCompetitionRegistration}
              onOpenStudentDetails={handleOpenStudentDetails}
            />
          ) : effectiveNavId === 'treasury' ? (
            <TreasuryPage
              students={students}
              paymentTransactions={paymentTransactions}
              treasuryEntries={treasuryEntries}
              dailyRecordsByDate={dailyRecordsByDate}
              onAddTreasuryEntry={handleAddTreasuryEntry}
              onDeleteTreasuryEntry={handleDeleteTreasuryEntry}
              onDeletePaymentTransaction={handleDeletePaymentTransaction}
              onResetTreasury={handleResetTreasury}
              onShowNotice={showNotice}
            />
          ) : effectiveNavId === 'users' ? (
            <UsersManagementPage
              users={users}
              currentUserId={currentUser.userId}
              onCreateUser={handleCreateUser}
              onUpdateUser={handleUpdateUser}
              onToggleUserStatus={handleToggleUserStatus}
              onApproveSupervisor={handleApproveSupervisor}
              onRejectSupervisor={handleRejectSupervisor}
              onDeleteUser={handleDeleteUser}
            />
          ) : effectiveNavId === 'settings' ? (
            <SettingsPage onShowNotice={showNotice} />
          ) : (
            <>
              {/* Top 4 KPI Stat Cards */}
              <StatCards
                totalStudents={dashboardLiveMetrics.totalStudents}
                monthlyCount={dashboardLiveMetrics.monthlyCount}
                perSessionCount={dashboardLiveMetrics.perSessionCount}
                specialCaseCount={dashboardLiveMetrics.specialCaseCount}
                todayPresentCount={dashboardLiveMetrics.todayPresentCount}
                todayAbsentCount={dashboardLiveMetrics.todayAbsentCount}
                attendanceRate={dashboardLiveMetrics.attendanceRate}
                newRecitationsCount={dashboardLiveMetrics.newRecitationsCount}
                totalRecitationsCount={
                  dashboardLiveMetrics.totalRecitationsCount
                }
              />

              {/* Quick Actions Bar */}
              <QuickActions
                newRecitationsCount={dashboardLiveMetrics.newRecitationsCount}
                onTriggerAction={handleTriggerQuickAction}
              />

              {/* Attendance Summary + Important Alerts Split */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 flex flex-col [&>section]:flex-1">
                  <AttendanceSummary
                    totalCount={dashboardLiveMetrics.totalStudents}
                    presentCount={dashboardLiveMetrics.todayPresentCount}
                    absentCount={dashboardLiveMetrics.todayAbsentCount}
                    rate={dashboardLiveMetrics.attendanceRate}
                    dateLabel={dashboardLiveMetrics.todayDateLabel}
                    weeklyAttendance={dashboardLiveMetrics.weeklyAttendance}
                  />
                </div>
                <div className="lg:col-span-5 flex flex-col [&>section]:flex-1">
                  <AlertsPanel
                    unpaidAlerts={unpaidSessionAlerts}
                    newRecitationsCount={
                      dashboardLiveMetrics.newRecitationsCount
                    }
                    onPayUnpaidSession={handlePayOldestUnpaidSession}
                    onOpenStudentDetails={handleOpenStudentDetails}
                    onOpenRecitations={() => setActiveNavId('recitations')}
                  />
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* Quick Action Modals (Admin only) */}
      {currentUser.role === 'admin' && (
        <>
          <StudentFormModal
            isOpen={isQuickAddStudentOpen}
            editingStudent={null}
            onClose={() => setIsQuickAddStudentOpen(false)}
            onSave={handleQuickAddStudentSave}
          />

          <CompetitionFormModal
            isOpen={isQuickCreateCompOpen}
            editingCompetition={null}
            onClose={() => setIsQuickCreateCompOpen(false)}
            onSave={(data: CompetitionFormPayload) => {
              void handleCreateCompetition(data);
              setIsQuickCreateCompOpen(false);
            }}
          />
        </>
      )}

      {/* Unified Student Details Modal (Admin only) */}
      {canInspectStudentDetails && (
        <StudentDetailsModal
          student={inspectedStudent}
          period={
            inspectedStudent
              ? monthlyPeriods[inspectedStudent.id] ?? null
              : null
          }
          dailyRecordsByDate={dailyRecordsByDate}
          monthlySubscriptionsByMonth={effectiveMonthlySubscriptionsByMonth}
          onClose={() => setInspectedStudentId(null)}
          onMarkSessionPaid={handleRecordSessionPayment}
          onRenewMonthly={handleRenewMonthlySubscription}
        />
      )}

      {/* Non-intrusive notification toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 flex items-center gap-3 rounded-xl bg-[#07552F] text-white px-4 py-3 shadow-lg border border-[#C69A42]/60 max-w-sm"
        >
          {toast.variant === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C69A42]" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-[#C69A42]" />
          )}
          <p className="text-xs sm:text-sm font-medium leading-snug">
            {toast.message}
          </p>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-1 rounded-lg hover:bg-white/10 transition-colors"
            aria-label="إغلاق التنبيه"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
