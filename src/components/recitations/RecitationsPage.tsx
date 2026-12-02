import { useState, useMemo } from 'react';
import {
  Mic,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  X,
  RotateCcw,
  Eye,
  MessageSquare,
  Plus,
} from 'lucide-react';
import { Student } from '../../types/student';
import {
  RecitationRequest,
  RecitationRequestStatus,
} from '../../types/recitation';
import { formatArabicDate } from '../../types/attendance';
import { RecitationRequestFormModal } from './RecitationRequestFormModal';
import { RecitationDetailsModal } from './RecitationDetailsModal';
import { StudentCodeBadge } from '../StudentCodeBadge';

type ViewMode = 'sheikh' | 'student';
type StatusFilterOption = 'الكل' | RecitationRequestStatus;

const STATUS_FILTERS: StatusFilterOption[] = [
  'الكل',
  'جديد',
  'مقبول',
  'مرفوض',
];

interface RecitationsPageProps {
  students: Student[];
  requests: RecitationRequest[];
  onCreateRequest: (student: Student, studentNote: string) => void;
  onUpdateRequest: (
    requestId: string,
    updates: {
      status?: RecitationRequestStatus;
      sheikhNote?: string;
    }
  ) => void | Promise<void>;
  onOpenStudentDetails: (student: Student) => void;
}

export function RecitationsPage({
  students,
  requests,
  onCreateRequest,
  onUpdateRequest,
  onOpenStudentDetails,
}: RecitationsPageProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('sheikh');

  // Sheikh dashboard filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('الكل');
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(
    null
  );

  // Student view state (auto-tracks the active student without asking in the form)
  const [activeStudentId, setActiveStudentId] = useState<string>(
    () => students[0]?.id ?? ''
  );
  const [isRequestFormOpen, setIsRequestFormOpen] = useState(false);
  const [submittedConfirmation, setSubmittedConfirmation] = useState(false);

  const activeStudent = useMemo(
    () => students.find((s) => s.id === activeStudentId) ?? students[0] ?? null,
    [students, activeStudentId]
  );

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) ?? null,
    [requests, selectedRequestId]
  );

  // Statistics for Sheikh Dashboard
  const stats = useMemo(() => {
    let newCount = 0;
    let acceptedCount = 0;
    let rejectedCount = 0;

    requests.forEach((req) => {
      if (req.status === 'جديد') newCount += 1;
      else if (req.status === 'مقبول') acceptedCount += 1;
      else if (req.status === 'مرفوض') rejectedCount += 1;
    });

    return {
      total: requests.length,
      newCount,
      acceptedCount,
      rejectedCount,
    };
  }, [requests]);

  // Filtered requests for Sheikh table
  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      const matched = students.find((s) => s.id === req.studentId);
      const matchesSearch =
        query === '' ||
        req.studentName.toLowerCase().includes(query) ||
        (matched?.studentCode ?? '').toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === 'الكل' || req.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [requests, students, searchQuery, statusFilter]);

  // Requests belonging to active student in Student View
  const studentRequests = useMemo(() => {
    if (!activeStudent) return [];
    return requests.filter((req) => req.studentId === activeStudent.id);
  }, [requests, activeStudent]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'الكل';

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('الكل');
  };

  const handleStudentSubmit = (studentNote: string) => {
    if (!activeStudent) return;
    onCreateRequest(activeStudent, studentNote);
    setIsRequestFormOpen(false);
    setSubmittedConfirmation(true);
  };

  const findStudentById = (studentId: string): Student | undefined =>
    students.find((s) => s.id === studentId);

  return (
    <div className="space-y-6">
      {/* Page Header & Interface Switcher (Sheikh Dashboard / Student View) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
            طلبات التسميع
          </h2>
          <p className="mt-1 text-sm text-[#5E6D63]">
            {viewMode === 'sheikh'
              ? 'متابعة طلبات التسميع المقدمة من الطلاب وإدارتها بالقبول أو الرفض وإضافة الملاحظات.'
              : 'إرسال طلب تسميع ومتابعة حالة الطلب وملاحظة الشيخ.'}
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1 self-start sm:self-auto"
          role="tablist"
          aria-label="التبديل بين لوحة تحكم الشيخ وواجهة الطالب"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'sheikh'}
            onClick={() => setViewMode('sheikh')}
            className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'sheikh'
                ? 'bg-[#07552F] text-white'
                : 'text-[#4B5B50] hover:bg-[#FAF2DF]/70 hover:text-[#07552F]'
            }`}
          >
            لوحة تحكم الشيخ
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'student'}
            onClick={() => setViewMode('student')}
            className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'student'
                ? 'bg-[#07552F] text-white'
                : 'text-[#4B5B50] hover:bg-[#FAF2DF]/70 hover:text-[#07552F]'
            }`}
          >
            واجهة الطالب
          </button>
        </div>
      </div>

      {viewMode === 'sheikh' ? (
        <>

          {/* Sheikh Dashboard: 4 KPI Cards */}
          <section aria-label="إحصائيات طلبات التسميع">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#55645A]">
                      إجمالي الطلبات
                    </h3>
                    <p className="mt-2 text-3xl font-extrabold text-[#16241B] tabular-nums">
                      {stats.total}
                    </p>
                  </div>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
                    <Mic className="h-5 w-5" />
                  </div>
                </div>
              </article>

              <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#55645A]">
                      طلبات جديدة
                    </h3>
                    <p className="mt-2 text-3xl font-extrabold text-[#967023] tabular-nums">
                      {stats.newCount}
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
                      مقبولة
                    </h3>
                    <p className="mt-2 text-3xl font-extrabold text-[#07552F] tabular-nums">
                      {stats.acceptedCount}
                    </p>
                  </div>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                </div>
              </article>

              <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#55645A]">
                      مرفوضة
                    </h3>
                    <p className="mt-2 text-3xl font-extrabold text-[#9B2C2C] tabular-nums">
                      {stats.rejectedCount}
                    </p>
                  </div>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F2] border border-[#F1D5D5] text-[#9B2C2C]">
                    <XCircle className="h-5 w-5" />
                  </div>
                </div>
              </article>
            </div>
          </section>

          {/* Sheikh Dashboard: Search, Status Filter & Requests Table */}
          <section
            className="rounded-2xl bg-white border border-[#E5DEC9] overflow-hidden"
            aria-label="جدول طلبات التسميع"
          >
            {/* Toolbar */}
            <div className="flex flex-col gap-3 p-4 sm:p-5 border-b border-[#EFE8D5] bg-[#FCF8EE] lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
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
                    <span>إعادة ضبط</span>
                  </button>
                )}
              </div>

              {/* Status Filter */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#55645A]">
                  الحالة:
                </span>
                <div
                  className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1"
                  role="group"
                  aria-label="تصفية حسب حالة الطلب"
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

            {filteredRequests.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCF8EE] border border-[#E5DEC9] text-[#647167]">
                  <Mic className="h-5 w-5" />
                </div>
                <p className="mt-4 text-sm sm:text-base font-bold text-[#34463A]">
                  {requests.length === 0
                    ? 'لا توجد طلبات تسميع مقدمة حتى الآن.'
                    : 'لا توجد طلبات مطابقة لبحثك.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-right">
                  <thead>
                    <tr className="border-b border-[#EFE8D5] bg-[#FCF8EE]/60 text-xs font-bold text-[#55645A]">
                      <th
                        scope="col"
                        className="py-3.5 px-5 sm:px-6 whitespace-nowrap"
                      >
                        اسم الطالب
                      </th>
                      <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                        تاريخ الطلب
                      </th>
                      <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                        الحالة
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
                    {filteredRequests.map((req) => {
                      const matchedStudent = findStudentById(req.studentId);

                      return (
                        <tr
                          key={req.id}
                          className="hover:bg-[#FAF2DF]/35 transition-colors"
                        >
                          {/* 1. اسم الطالب */}
                          <td className="py-3.5 px-5 sm:px-6 font-bold text-[#16241B] whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              {matchedStudent ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenStudentDetails(matchedStudent)
                                  }
                                  className="font-bold text-[#16241B] hover:text-[#07552F] hover:underline underline-offset-4 transition-colors text-right"
                                >
                                  {req.studentName}
                                </button>
                              ) : (
                                <span>{req.studentName}</span>
                              )}
                              <StudentCodeBadge code={matchedStudent?.studentCode} />
                            </div>
                          </td>

                          {/* 2. تاريخ الطلب */}
                          <td className="py-3.5 px-4 whitespace-nowrap tabular-nums text-[#34463A] font-medium">
                            <span>{req.requestDate}</span>
                            <span
                              className="mx-1.5 text-[#8A978E]"
                              aria-hidden="true"
                            >
                              ·
                            </span>
                            <span className="text-xs text-[#647167]">
                              {formatArabicDate(req.requestDate)}
                            </span>
                          </td>

                          {/* 3. الحالة */}
                          <td className="py-3.5 px-4 whitespace-nowrap font-extrabold">
                            <span
                              className={
                                req.status === 'مقبول'
                                  ? 'text-[#07552F]'
                                  : req.status === 'مرفوض'
                                  ? 'text-[#9B2C2C]'
                                  : 'text-[#967023]'
                              }
                            >
                              {req.status}
                            </span>
                          </td>

                          {/* 4. الإجراءات */}
                          <td className="py-3.5 px-5 sm:px-6 whitespace-nowrap text-left">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedRequestId(req.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-[#FCF8EE] px-2.5 py-1.5 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>عرض التفاصيل</span>
                              </button>

                              {req.status !== 'مقبول' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateRequest(req.id, { status: 'مقبول' })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#07552F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                                  <span>قبول</span>
                                </button>
                              )}

                              {req.status !== 'مرفوض' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateRequest(req.id, { status: 'مرفوض' })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#F1D5D5] bg-white px-3 py-1.5 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors whitespace-nowrap shrink-0"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  <span>رفض</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : (
        /* Student Interface */
        <div className="space-y-6">
          {/* Student Action Bar */}
          <section className="rounded-2xl bg-white border border-[#E5DEC9] p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <h3 className="text-base sm:text-lg font-extrabold text-[#07552F]">
                  صفحة طلبات الطالب
                </h3>
                {activeStudent ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#5E6D63]">
                    <span>الطالب المسجل:</span>
                    <select
                      aria-label="اختر حساب الطالب للمعاينة"
                      value={activeStudent.id}
                      onChange={(e) => {
                        setActiveStudentId(e.target.value);
                        setSubmittedConfirmation(false);
                      }}
                      className="rounded-lg border border-[#DDD3BA] bg-[#FCF8EE] px-2.5 py-1 text-xs sm:text-sm font-bold text-[#16241B] focus:border-[#07552F] focus:outline-none"
                    >
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                          {s.studentCode ? ` (${s.studentCode})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <p className="text-xs text-[#9B2C2C]">
                    لا يوجد طلاب مسجلون حاليًا.
                  </p>
                )}
              </div>

              {activeStudent && (
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedConfirmation(false);
                    setIsRequestFormOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-2 focus-visible:outline-[#07552F]"
                >
                  <Plus className="h-4 w-4 text-[#C69A42]" />
                  <span>طلب تسميع</span>
                </button>
              )}
            </div>

            {/* Confirmation message right after submission */}
            {submittedConfirmation && (
              <div
                role="status"
                className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#07552F]/25 bg-[#07552F]/8 px-4 py-3 text-sm font-bold text-[#07552F]"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#07552F]" />
                  <span>
                    تم إرسال طلب التسميع بنجاح، ويمكنك متابعة حالة الطلب وملاحظة
                    الشيخ أدناه.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmittedConfirmation(false)}
                  className="p-1 rounded-lg hover:bg-[#07552F]/10"
                  aria-label="إغلاق التأكيد"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </section>

          {/* Student Requests Tracking List */}
          <section
            className="rounded-2xl bg-white border border-[#E5DEC9] overflow-hidden"
            aria-label="سجل طلبات التسميع للطالب"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
              <h3 className="text-base font-extrabold text-[#07552F]">
                طلباتي السابقة والحالية
              </h3>
              <span className="text-xs font-bold text-[#55645A] tabular-nums">
                {studentRequests.length} طلبات
              </span>
            </div>

            {studentRequests.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF2DF] border border-[#C69A42]/45 text-[#07552F]">
                  <Mic className="h-5 w-5" />
                </div>
                <p className="mt-4 text-sm sm:text-base font-bold text-[#34463A]">
                  لم تقم بإرسال أي طلب تسميع بعد.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EFE8D5]">
                {studentRequests.map((req) => (
                  <div key={req.id} className="p-5 sm:px-6 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                        <span className="font-bold text-[#16241B] tabular-nums">
                          {formatArabicDate(req.requestDate)} ({req.requestDate})
                        </span>
                        <span className="text-[#8A978E]" aria-hidden="true">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#647167]">
                          <span>{req.studentName}</span>
                          <StudentCodeBadge code={activeStudent?.studentCode} />
                        </span>
                      </div>

                      <span
                        className={`text-sm font-extrabold ${
                          req.status === 'مقبول'
                            ? 'text-[#07552F]'
                            : req.status === 'مرفوض'
                            ? 'text-[#9B2C2C]'
                            : 'text-[#967023]'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    {req.studentNote && (
                      <p className="text-xs sm:text-sm text-[#4B5B50]">
                        <span className="font-bold text-[#16241B]">
                          ملاحظتك:{' '}
                        </span>
                        {req.studentNote}
                      </p>
                    )}

                    <div className="flex items-start gap-2 pt-1 text-xs sm:text-sm">
                      <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#C69A42]" />
                      <p className="text-[#34463A]">
                        <span className="font-bold text-[#07552F]">
                          ملاحظة الشيخ:{' '}
                        </span>
                        {req.sheikhNote ? (
                          req.sheikhNote
                        ) : (
                          <span className="text-[#7A877E]">
                            لا توجد ملاحظة من الشيخ حتى الآن.
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Simple Student Request Modal (only optional notes field) */}
      <RecitationRequestFormModal
        isOpen={isRequestFormOpen}
        student={activeStudent}
        onClose={() => setIsRequestFormOpen(false)}
        onSubmit={handleStudentSubmit}
      />

      {/* Sheikh Request Details & Review Modal */}
      <RecitationDetailsModal
        request={selectedRequest}
        studentCode={
          selectedRequest
            ? findStudentById(selectedRequest.studentId)?.studentCode
            : undefined
        }
        onClose={() => setSelectedRequestId(null)}
        onUpdateRequest={onUpdateRequest}
      />
    </div>
  );
}
