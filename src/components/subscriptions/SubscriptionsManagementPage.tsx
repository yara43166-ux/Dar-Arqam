import { useState, useMemo, useEffect } from 'react';
import {
  Users,
  CalendarCheck,
  Clock,
  AlertTriangle,
  RefreshCw,
  Eye,
  Pencil,
  PauseCircle,
  Search,
  X,
  RotateCcw,
  CheckCircle2,
  CreditCard,
} from 'lucide-react';
import { Student, SubscriptionType } from '../../types/student';
import {
  DailyRecordsByDateMap,
  MonthlySubscriptionsByMonthMap,
  UnpaidSessionsAlert,
  getStudentSessionHistory,
  getTodayLocalISO,
} from '../../types/attendance';
import {
  MonthlyPeriodsMap,
  MonthlySubscriptionPeriod,
  MonthlySubscriptionStatus,
  computeDaysRemaining,
} from '../../types/subscription';
import { EditSubscriptionModal } from './EditSubscriptionModal';
import { RecordPaymentModal } from './RecordPaymentModal';
import { StudentCodeBadge } from '../StudentCodeBadge';

type TypeFilterOption = 'الكل' | SubscriptionType;
type StatusFilterOption = 'الكل' | 'مدفوع' | 'لم يدفع' | 'منتهي';

const TYPE_FILTERS: TypeFilterOption[] = [
  'الكل',
  'شهري',
  'بالحصة',
  'حالة خاصة',
];
const STATUS_FILTERS: StatusFilterOption[] = [
  'الكل',
  'مدفوع',
  'لم يدفع',
  'منتهي',
];

interface SubscriptionsManagementPageProps {
  students: Student[];
  monthlyPeriods: MonthlyPeriodsMap;
  dailyRecordsByDate: DailyRecordsByDateMap;
  monthlySubscriptionsByMonth: MonthlySubscriptionsByMonthMap;
  unpaidAlerts: UnpaidSessionsAlert[];
  openRecordPaymentSignal?: number;
  onPayUnpaidSession: (alert: UnpaidSessionsAlert) => void;
  onRecordSessionPayment: (student: Student, date: string) => void;
  onOpenStudentDetails: (student: Student) => void;
  onRenewSubscription: (
    student: Student,
    date: string,
    customAmount?: number
  ) => void;
  onUpdateSubscription: (
    student: Student,
    data: {
      startDate: string | null;
      renewalDate: string | null;
      status: MonthlySubscriptionStatus;
    }
  ) => void;
  onPauseSubscription: (student: Student) => void;
}

export function SubscriptionsManagementPage({
  students,
  monthlyPeriods,
  dailyRecordsByDate,
  monthlySubscriptionsByMonth,
  unpaidAlerts,
  openRecordPaymentSignal,
  onPayUnpaidSession,
  onRecordSessionPayment,
  onOpenStudentDetails,
  onRenewSubscription,
  onUpdateSubscription,
  onPauseSubscription,
}: SubscriptionsManagementPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilterOption>('الكل');
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('الكل');

  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [pausingStudent, setPausingStudent] = useState<Student | null>(null);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [recordPaymentStudentId, setRecordPaymentStudentId] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (openRecordPaymentSignal && openRecordPaymentSignal > 0) {
      setRecordPaymentStudentId(null);
      setIsRecordPaymentOpen(true);
    }
  }, [openRecordPaymentSignal]);

  const openRecordPaymentForStudent = (studentId: string | null) => {
    setRecordPaymentStudentId(studentId);
    setIsRecordPaymentOpen(true);
  };

  const todayISO = getTodayLocalISO();

  // Build unified view rows from Students Management list
  const subscriptionRows = useMemo(() => {
    return students.map((student) => {
      if (
        student.subscriptionType === 'شهري' ||
        student.subscriptionType === 'حالة خاصة'
      ) {
        const period: MonthlySubscriptionPeriod | null =
          monthlyPeriods[student.id] ?? null;
        return {
          student,
          period,
          statusLabel: period
            ? period.status
            : student.monthlyStatus ?? ('لم يدفع' as MonthlySubscriptionStatus),
          unpaidSessionDates: [] as string[],
        };
      }

      const history = getStudentSessionHistory(
        student,
        dailyRecordsByDate,
        monthlySubscriptionsByMonth
      );
      return {
        student,
        period: null as MonthlySubscriptionPeriod | null,
        statusLabel: 'حسب الحصة' as const,
        unpaidSessionDates: history.unpaidAttendedSessions.map((s) => s.date),
      };
    });
  }, [students, monthlyPeriods, dailyRecordsByDate, monthlySubscriptionsByMonth]);

  // Four Statistics Cards
  const stats = useMemo(() => {
    const totalStudents = subscriptionRows.length;
    let monthlyCount = 0;
    let perSessionCount = 0;
    let specialCaseCount = 0;
    let needsRenewalCount = 0;

    subscriptionRows.forEach((row) => {
      if (row.student.subscriptionType === 'شهري') {
        monthlyCount += 1;
        if (row.statusLabel === 'منتهي' || row.statusLabel === 'لم يدفع') {
          needsRenewalCount += 1;
        }
      } else if (row.student.subscriptionType === 'حالة خاصة') {
        specialCaseCount += 1;
        if (row.statusLabel === 'منتهي' || row.statusLabel === 'لم يدفع') {
          needsRenewalCount += 1;
        }
      } else {
        perSessionCount += 1;
      }
    });

    return {
      totalStudents,
      monthlyCount,
      perSessionCount,
      specialCaseCount,
      needsRenewalCount,
    };
  }, [subscriptionRows]);

  // Alerts categorization (unpaid/expired/paused monthly & special-case subscriptions)
  const alertsData = useMemo(() => {
    const isPeriodRow = (type: SubscriptionType) =>
      type === 'شهري' || type === 'حالة خاصة';

    const expired = subscriptionRows.filter(
      (r) =>
        isPeriodRow(r.student.subscriptionType) && r.statusLabel === 'منتهي'
    );
    const unpaidMonthly = subscriptionRows.filter(
      (r) =>
        isPeriodRow(r.student.subscriptionType) && r.statusLabel === 'لم يدفع'
    );
    const followUp = subscriptionRows.filter(
      (r) =>
        isPeriodRow(r.student.subscriptionType) &&
        (r.statusLabel === 'منتهي' ||
          r.statusLabel === 'لم يدفع' ||
          r.statusLabel === 'موقوف')
    );

    return { expired, unpaidMonthly, followUp };
  }, [subscriptionRows]);

  // Combined Search + Filters
  const filteredRows = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return subscriptionRows.filter((row) => {
      const matchesSearch =
        normalizedQuery === '' ||
        row.student.name.toLowerCase().includes(normalizedQuery) ||
        (row.student.studentCode ?? '').toLowerCase().includes(normalizedQuery);

      const matchesType =
        typeFilter === 'الكل' || row.student.subscriptionType === typeFilter;

      const matchesStatus =
        statusFilter === 'الكل' ||
        ((row.student.subscriptionType === 'شهري' ||
          row.student.subscriptionType === 'حالة خاصة') &&
          row.statusLabel === statusFilter);

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [subscriptionRows, searchQuery, typeFilter, statusFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    typeFilter !== 'الكل' ||
    statusFilter !== 'الكل';

  const handleResetFilters = () => {
    setSearchQuery('');
    setTypeFilter('الكل');
    setStatusFilter('الكل');
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
            الاشتراكات والمدفوعات
          </h2>
          <p className="mt-1 text-sm text-[#5E6D63]">
            متابعة الاشتراكات الشهرية وحالة تجديد الطلاب وتسجيل المدفوعات.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openRecordPaymentForStudent(null)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07552F]"
        >
          <CreditCard className="h-4 w-4 text-[#C69A42]" />
          <span>تسجيل دفعة</span>
        </button>
      </div>

      {/* Four Statistics Cards */}
      <section aria-label="إحصائيات الاشتراكات">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#55645A]">
                  إجمالي الطلاب
                </h3>
                <p className="mt-2 text-3xl font-extrabold text-[#16241B] tabular-nums">
                  {stats.totalStudents}
                </p>
                {stats.specialCaseCount > 0 && (
                  <p className="mt-1 text-xs font-semibold text-[#647167]">
                    منهم {stats.specialCaseCount} حالة خاصة
                  </p>
                )}
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
                <Users className="h-5 w-5" />
              </div>
            </div>
          </article>

          <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#55645A]">
                  الطلاب باشتراك شهري
                </h3>
                <p className="mt-2 text-3xl font-extrabold text-[#07552F] tabular-nums">
                  {stats.monthlyCount}
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
                <CalendarCheck className="h-5 w-5" />
              </div>
            </div>
          </article>

          <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#55645A]">
                  الطلاب بالحصة
                </h3>
                <p className="mt-2 text-3xl font-extrabold text-[#967023] tabular-nums">
                  {stats.perSessionCount}
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF2DF] border border-[#C69A42]/45 text-[#967023]">
                <Clock className="h-5 w-5" />
              </div>
            </div>
          </article>

          <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#55645A]">
                  اشتراكات تحتاج سداد / تجديد
                </h3>
                <p className="mt-2 text-3xl font-extrabold text-[#9B2C2C] tabular-nums">
                  {stats.needsRenewalCount}
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F2] border border-[#F1D5D5] text-[#9B2C2C]">
                <AlertTriangle className="h-5 w-5" />
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Alerts Section */}
      <section
        className="rounded-2xl bg-white border border-[#E5DEC9] p-5 sm:p-6"
        aria-label="تنبيهات الاشتراكات"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFE8D5]">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#07552F]">
              التنبيهات والمتابعة
            </h3>
            <p className="mt-0.5 text-xs text-[#647167]">
              إنذارات الحصص غير المدفوعة (3 حصص فأكثر){' '}
              <span aria-hidden="true">·</span> اشتراكات لم تدفع أو انتهت
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-bold tabular-nums">
            <span className="text-[#9B2C2C]">
              حصص غير مدفوعة (3+): {unpaidAlerts.length}
            </span>
            <span className="text-[#9B2C2C]">
              لم يدفع (اشتراكات): {alertsData.unpaidMonthly.length}
            </span>
            <span className="text-[#967023]">
              اشتراكات منتهية: {alertsData.expired.length}
            </span>
          </div>
        </div>

        {unpaidAlerts.length === 0 && alertsData.followUp.length === 0 ? (
          <div className="flex items-center gap-3 pt-4 text-sm font-semibold text-[#07552F]">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#07552F]" />
            <span>
              لا توجد تنبيهات حاليًا؛ جميع الاشتراكات والمدفوعات منتظمة.
            </span>
          </div>
        ) : (
          <div className="divide-y divide-[#EFE8D5]">
            {unpaidAlerts.map((alert) => (
              <div
                key={`sub-unpaid-${alert.student.id}`}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border bg-[#FDF2F2] border-[#F1D5D5] text-[#9B2C2C]">
                    <AlertTriangle className="h-4 w-4" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#16241B]">
                      <button
                        type="button"
                        onClick={() => onOpenStudentDetails(alert.student)}
                        className="font-bold text-[#16241B] hover:text-[#07552F] hover:underline underline-offset-4 transition-colors"
                      >
                        {alert.student.name}
                      </button>
                      <StudentCodeBadge code={alert.student.studentCode} />
                      <span className="text-[#8A978E]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-bold text-[#967023]">
                        بالحصة
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs sm:text-sm font-extrabold text-[#9B2C2C]">
                      {alert.message}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => onOpenStudentDetails(alert.student)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3 py-1.5 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>عرض تفاصيل الطالب</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onPayUnpaidSession(alert)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                    <span>دفع حصة</span>
                  </button>
                </div>
              </div>
            ))}

            {alertsData.followUp.map(({ student, period, statusLabel }) => {
              const days = period ? computeDaysRemaining(period.renewalDate) : 0;
              const isExpired = statusLabel === 'منتهي';
              const isUnpaid = statusLabel === 'لم يدفع';

              return (
                <div
                  key={student.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                        isExpired || isUnpaid
                          ? 'bg-[#FDF2F2] border-[#F1D5D5] text-[#9B2C2C]'
                          : 'bg-[#FAF2DF] border-[#C69A42]/45 text-[#967023]'
                      }`}
                    >
                      <AlertTriangle className="h-4 w-4" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#16241B]">
                        <button
                          type="button"
                          onClick={() => onOpenStudentDetails(student)}
                          className="font-bold text-[#16241B] hover:text-[#07552F] hover:underline underline-offset-4 transition-colors"
                        >
                          {student.name}
                        </button>
                        <StudentCodeBadge code={student.studentCode} />
                        <span className="text-[#8A978E]" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`text-xs font-extrabold ${
                            isExpired || isUnpaid
                              ? 'text-[#9B2C2C]'
                              : 'text-[#647167]'
                          }`}
                        >
                          {isUnpaid
                            ? 'لم يدفع'
                            : isExpired
                            ? 'اشتراك منتهي'
                            : 'اشتراك موقوف'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#5E6D63] tabular-nums">
                        {isUnpaid
                          ? `لم يتم تسجيل دفع اشتراك (${student.subscriptionType}) بعد`
                          : period && isExpired
                          ? `انتهى في ${period.renewalDate} (منذ ${Math.abs(
                              days
                            )} يوم)`
                          : 'الاشتراك موقوف مؤقتًا'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => onOpenStudentDetails(student)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3 py-1.5 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>عرض تفاصيل الطالب</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openRecordPaymentForStudent(student.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#C69A42]" />
                      <span>
                        {isUnpaid ? 'تسجيل الدفع' : 'تجديد الاشتراك'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Search, Filter & Subscriptions Table Card */}
      <section
        className="rounded-2xl bg-white border border-[#E5DEC9] overflow-hidden"
        aria-label="جدول الاشتراكات"
      >
        {students.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FAF2DF] border border-[#C69A42]/45 text-[#07552F]">
              <Users className="h-6 w-6" />
            </div>
            <p className="mt-4 text-base font-bold text-[#16241B]">
              لا يوجد طلاب مسجلون. أضف الطلاب أولًا من صفحة إدارة الطلاب.
            </p>
          </div>
        ) : (
          <>
            {/* Search & Filters Toolbar */}
            <div className="p-4 sm:p-5 border-b border-[#EFE8D5] bg-[#FCF8EE] space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647167]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث باسم الطالب أو الكود (مثال: A1)..."
                    aria-label="ابحث باسم الطالب أو الكود"
                    className="w-full rounded-xl border border-[#DDD3BA] bg-white pe-10 ps-9 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] transition-colors focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-md text-[#647167] hover:bg-[#FAF2DF] hover:text-[#07552F]"
                      aria-label="مسح البحث"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD3BA] bg-white px-3.5 py-2 text-xs font-bold text-[#4B5B50] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>إعادة ضبط الفلاتر</span>
                  </button>
                )}
              </div>

              {/* Subscription Type & Status Filters */}
              <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-[#EFE8D5]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#55645A]">
                    نوع الاشتراك:
                  </span>
                  <div
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1"
                    role="group"
                    aria-label="تصفية حسب نوع الاشتراك"
                  >
                    {TYPE_FILTERS.map((option) => {
                      const active = typeFilter === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setTypeFilter(option)}
                          aria-pressed={active}
                          className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#07552F] text-white'
                              : 'text-[#4B5B50] hover:bg-[#FAF2DF]/70 hover:text-[#07552F]'
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#55645A]">
                    حالة الاشتراك:
                  </span>
                  <div
                    className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1"
                    role="group"
                    aria-label="تصفية حسب حالة الاشتراك"
                  >
                    {STATUS_FILTERS.map((option) => {
                      const active = statusFilter === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setStatusFilter(option)}
                          aria-pressed={active}
                          className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#07552F] text-white'
                              : 'text-[#4B5B50] hover:bg-[#FAF2DF]/70 hover:text-[#07552F]'
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Table or Empty Filter Results */}
            {filteredRows.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCF8EE] border border-[#E5DEC9] text-[#647167]">
                  <Search className="h-5 w-5" />
                </div>
                <p className="mt-4 text-sm sm:text-base font-bold text-[#34463A]">
                  لا توجد نتائج مطابقة لبحثك.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] border-collapse text-right">
                  <thead>
                    <tr className="border-b border-[#EFE8D5] bg-[#FCF8EE]/60 text-xs font-bold text-[#55645A]">
                      <th
                        scope="col"
                        className="py-3.5 px-5 sm:px-6 whitespace-nowrap"
                      >
                        اسم الطالب
                      </th>
                      <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                        نوع الاشتراك
                      </th>
                      <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                        حالة الاشتراك
                      </th>
                      <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                        تاريخ الدفع / البداية
                      </th>
                      <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                        تاريخ التجديد / الانتهاء
                      </th>
                      <th
                        scope="col"
                        className="py-3.5 px-5 sm:px-6 whitespace-nowrap text-left"
                      >
                        الإجراءات
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#F2ECE0] text-sm">
                    {filteredRows.map(
                      ({ student, period, statusLabel, unpaidSessionDates }) => {
                        const isMonthly = student.subscriptionType === 'شهري';
                        const isSpecialCase =
                          student.subscriptionType === 'حالة خاصة';
                        const isPeriodTracked = isMonthly || isSpecialCase;
                        const matchingAlert = unpaidAlerts.find(
                          (a) => a.student.id === student.id
                        );

                        return (
                          <tr
                            key={student.id}
                            className="hover:bg-[#FAF2DF]/35 transition-colors"
                          >
                            {/* 1. اسم الطالب */}
                            <td className="py-3.5 px-5 sm:px-6 font-bold text-[#16241B] whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onOpenStudentDetails(student)}
                                  className="font-bold text-[#16241B] hover:text-[#07552F] hover:underline underline-offset-4 transition-colors text-right"
                                >
                                  {student.name}
                                </button>
                                <StudentCodeBadge code={student.studentCode} />
                              </div>
                            </td>

                            {/* 2. نوع الاشتراك */}
                            <td
                              className={`py-3.5 px-4 font-bold whitespace-nowrap ${
                                isMonthly
                                  ? 'text-[#07552F]'
                                  : isSpecialCase
                                  ? 'text-[#34463A]'
                                  : 'text-[#967023]'
                              }`}
                            >
                              {student.subscriptionType}
                            </td>

                            {/* 3. حالة الاشتراك */}
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {isPeriodTracked ? (
                                <span
                                  className={`font-bold ${
                                    statusLabel === 'مدفوع'
                                      ? 'text-[#07552F]'
                                      : statusLabel === 'منتهي' ||
                                        statusLabel === 'لم يدفع'
                                      ? 'text-[#9B2C2C]'
                                      : statusLabel === 'موقوف'
                                      ? 'text-[#647167]'
                                      : 'text-[#967023]'
                                  }`}
                                >
                                  {statusLabel}
                                </span>
                              ) : unpaidSessionDates.length >= 3 ? (
                                <span className="font-extrabold text-[#9B2C2C] tabular-nums">
                                  عليه {unpaidSessionDates.length} حصص غير مدفوعة
                                </span>
                              ) : unpaidSessionDates.length > 0 ? (
                                <span className="font-bold text-[#967023] tabular-nums">
                                  {unpaidSessionDates.length}{' '}
                                  {unpaidSessionDates.length === 1
                                    ? 'حصة غير مدفوعة'
                                    : 'حصتان غير مدفوعتين'}
                                </span>
                              ) : (
                                <span className="font-bold text-[#07552F]">
                                  منتظم (حسب الحصة)
                                </span>
                              )}
                            </td>

                            {/* 4. تاريخ الدفع / البداية */}
                            <td className="py-3.5 px-4 font-medium text-[#34463A] whitespace-nowrap tabular-nums">
                              {isPeriodTracked && period ? period.startDate : '—'}
                            </td>

                            {/* 5. تاريخ التجديد / الانتهاء */}
                            <td className="py-3.5 px-4 font-medium text-[#34463A] whitespace-nowrap tabular-nums">
                              {isPeriodTracked && period
                                ? period.renewalDate
                                : !isPeriodTracked && unpaidSessionDates.length > 0
                                ? unpaidSessionDates.join(' · ')
                                : '—'}
                            </td>

                            {/* 6. الإجراءات */}
                            <td className="py-3.5 px-5 sm:px-6 whitespace-nowrap text-left">
                              {isPeriodTracked ? (
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openRecordPaymentForStudent(student.id)
                                    }
                                    className="inline-flex items-center gap-1 rounded-xl bg-[#07552F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
                                  >
                                    {statusLabel === 'لم يدفع' ? (
                                      <>
                                        <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                                        <span>تسجيل الدفع</span>
                                      </>
                                    ) : (
                                      <>
                                        <RefreshCw className="h-3.5 w-3.5 text-[#C69A42]" />
                                        <span>تجديد الاشتراك</span>
                                      </>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => onOpenStudentDetails(student)}
                                    aria-label={`عرض تفاصيل الطالب ${student.name}`}
                                    title="عرض تفاصيل الطالب"
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>عرض تفاصيل الطالب</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setEditingStudent(student)}
                                    aria-label={`تعديل بيانات الاشتراك ${student.name}`}
                                    title="تعديل بيانات الاشتراك"
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] hover:border-[#C69A42] transition-colors whitespace-nowrap shrink-0"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    <span>تعديل</span>
                                  </button>

                                  {statusLabel !== 'موقوف' && (
                                    <button
                                      type="button"
                                      onClick={() => setPausingStudent(student)}
                                      aria-label={`إيقاف اشتراك ${student.name}`}
                                      title="إيقاف الاشتراك"
                                      className="inline-flex items-center gap-1 rounded-lg border border-[#F1D5D5] bg-white px-2.5 py-1.5 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors whitespace-nowrap shrink-0"
                                    >
                                      <PauseCircle className="h-3.5 w-3.5" />
                                      <span>إيقاف الاشتراك</span>
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (matchingAlert) {
                                        onPayUnpaidSession(matchingAlert);
                                      } else if (unpaidSessionDates.length > 0) {
                                        onRecordSessionPayment(
                                          student,
                                          unpaidSessionDates[0]
                                        );
                                      } else {
                                        onRecordSessionPayment(student, todayISO);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 rounded-xl bg-[#07552F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                                    <span>
                                      {unpaidSessionDates.length > 0
                                        ? 'دفع حصة غير مدفوعة'
                                        : 'دفع حصة اليوم'}
                                    </span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => onOpenStudentDetails(student)}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3 py-1.5 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>عرض تفاصيل الطالب</span>
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {/* Record Payment Modal (choose any student and record payment by subscription type) */}
      <RecordPaymentModal
        isOpen={isRecordPaymentOpen}
        students={students}
        monthlyPeriods={monthlyPeriods}
        dailyRecordsByDate={dailyRecordsByDate}
        monthlySubscriptionsByMonth={monthlySubscriptionsByMonth}
        preselectedStudentId={recordPaymentStudentId}
        onClose={() => {
          setIsRecordPaymentOpen(false);
          setRecordPaymentStudentId(null);
        }}
        onRenewMonthly={onRenewSubscription}
        onRecordSessionPayment={onRecordSessionPayment}
      />

      {/* Edit Monthly Subscription Modal */}
      <EditSubscriptionModal
        student={editingStudent}
        period={editingStudent ? monthlyPeriods[editingStudent.id] ?? null : null}
        onClose={() => setEditingStudent(null)}
        onSave={(student, data) => {
          onUpdateSubscription(student, data);
          setEditingStudent(null);
        }}
      />

      {/* Pause Subscription Confirmation Dialog */}
      {pausingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-subscription-title"
        >
          <div
            className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
            onClick={() => setPausingStudent(null)}
          />
          <div className="relative z-10 w-full max-w-sm rounded-2xl bg-white border border-[#E5DEC9] shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
              <div className="flex items-center gap-2">
                <PauseCircle className="h-5 w-5 text-[#9B2C2C] shrink-0" />
                <h2
                  id="pause-subscription-title"
                  className="text-base font-extrabold text-[#16241B]"
                >
                  إيقاف الاشتراك
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPausingStudent(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5E6D63] hover:bg-[#FAF2DF] hover:text-[#07552F]"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm font-bold text-[#16241B] leading-relaxed">
                هل أنت متأكد من إيقاف الاشتراك الشهري لهذا الطالب؟
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[#5E6D63]">
                <span>الطالب:</span>
                <span className="font-bold text-[#07552F]">
                  {pausingStudent.name}
                </span>
                <StudentCodeBadge code={pausingStudent.studentCode} />
              </p>
              <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-[#EFE8D5]">
                <button
                  type="button"
                  onClick={() => setPausingStudent(null)}
                  className="rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-4 py-2 text-sm font-bold text-[#34463A] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPauseSubscription(pausingStudent);
                    setPausingStudent(null);
                  }}
                  className="rounded-xl bg-[#9B2C2C] px-5 py-2 text-sm font-bold text-white hover:bg-[#7F1D1D] transition-colors whitespace-nowrap shrink-0"
                >
                  إيقاف الاشتراك
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
