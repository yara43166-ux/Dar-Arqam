import { useState, useMemo } from 'react';
import {
  Plus,
  Users,
  CalendarDays,
  Clock,
  Search,
  Pencil,
  Trash2,
  X,
  UserPlus,
  Eye,
  Check,
  Copy,
  KeyRound,
  UserCheck,
} from 'lucide-react';
import { Star } from 'lucide-react';
import { Student, SubscriptionType } from '../../types/student';
import { StudentFormModal } from './StudentFormModal';
import { DeleteStudentModal } from './DeleteStudentModal';

type FilterOption = 'الكل' | SubscriptionType;
type EnrollmentFilter = 'الكل' | 'active' | 'pending';

const FILTER_OPTIONS: FilterOption[] = ['الكل', 'شهري', 'بالحصة', 'حالة خاصة'];

interface StudentsManagementPageProps {
  students: Student[];
  onAddStudent: (data: {
    name: string;
    subscriptionType: SubscriptionType;
  }) => Promise<void> | void;
  onUpdateStudent: (
    studentId: string,
    data: { name: string; subscriptionType: SubscriptionType }
  ) => Promise<void> | void;
  onDeleteStudent: (studentId: string) => Promise<void> | void;
  onApprovePendingStudent: (
    student: Student,
    subscriptionType: SubscriptionType
  ) => Promise<void> | void;
  onGenerateStudentCode: (student: Student) => Promise<void> | void;
  onOpenStudentDetails: (student: Student) => void;
}

export function StudentsManagementPage({
  students,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onApprovePendingStudent,
  onGenerateStudentCode,
  onOpenStudentDetails,
}: StudentsManagementPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [subscriptionFilter, setSubscriptionFilter] =
    useState<FilterOption>('الكل');
  const [enrollmentFilter, setEnrollmentFilter] =
    useState<EnrollmentFilter>('الكل');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);

  const pendingStudents = useMemo(
    () => students.filter((s) => s.enrollmentStatus === 'pending'),
    [students]
  );

  const activeStudents = useMemo(
    () => students.filter((s) => s.enrollmentStatus !== 'pending'),
    [students]
  );

  const stats = useMemo(() => {
    const total = activeStudents.length;
    const monthly = activeStudents.filter(
      (s) => s.subscriptionType === 'شهري'
    ).length;
    const perSession = activeStudents.filter(
      (s) => s.subscriptionType === 'بالحصة'
    ).length;
    const specialCase = activeStudents.filter(
      (s) => s.subscriptionType === 'حالة خاصة'
    ).length;

    return {
      total,
      monthly,
      perSession,
      specialCase,
      pending: pendingStudents.length,
    };
  }, [activeStudents, pendingStudents]);

  const filteredStudents = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return students.filter((student) => {
      const matchesSub =
        subscriptionFilter === 'الكل' ||
        student.subscriptionType === subscriptionFilter;

      const isPending = student.enrollmentStatus === 'pending';
      const matchesEnrollment =
        enrollmentFilter === 'الكل' ||
        (enrollmentFilter === 'pending' ? isPending : !isPending);

      const matchesSearch =
        normalizedQuery === '' ||
        student.name.toLowerCase().includes(normalizedQuery) ||
        (student.studentCode ?? '').toLowerCase().includes(normalizedQuery);

      return matchesSub && matchesEnrollment && matchesSearch;
    });
  }, [students, searchQuery, subscriptionFilter, enrollmentFilter]);

  const handleCopyCode = async (student: Student) => {
    if (!student.studentCode) return;
    try {
      await navigator.clipboard.writeText(student.studentCode);
      setCopiedId(student.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const handleApprove = async (
    student: Student,
    subscriptionType: SubscriptionType
  ) => {
    if (busyStudentId) return;
    setBusyStudentId(student.id);
    try {
      await onApprovePendingStudent(student, subscriptionType);
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleGenerateCode = async (student: Student) => {
    if (busyStudentId) return;
    setBusyStudentId(student.id);
    try {
      await onGenerateStudentCode(student);
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleOpenAddModal = () => {
    setEditingStudent(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (student: Student) => {
    setEditingStudent(student);
    setIsFormModalOpen(true);
  };

  const handleCloseFormModal = () => {
    setIsFormModalOpen(false);
    setEditingStudent(null);
  };

  const handleSaveStudent = async (data: {
    name: string;
    subscriptionType: SubscriptionType;
  }) => {
    if (editingStudent) {
      await onUpdateStudent(editingStudent.id, data);
    } else {
      await onAddStudent(data);
    }

    handleCloseFormModal();
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    const targetId = deletingStudent.id;
    setDeletingStudent(null);
    await onDeleteStudent(targetId);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
            إدارة الطلاب
          </h2>
          <p className="mt-1 text-sm text-[#5E6D63]">
            إدارة أسماء الطلاب والأكواد الخاصة بهم واعتماد طلبات التسجيل الجديدة.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07552F]"
        >
          <Plus className="h-4 w-4 text-[#C69A42]" />
          <span>إضافة طالب</span>
        </button>
      </div>

      {/* Four Statistics Cards (Approved Students) */}
      <section aria-label="إحصائيات الطلاب">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#55645A]">
                  الطلاب المعتمدون
                </h3>
                <p className="mt-2 text-3xl font-extrabold text-[#16241B] tabular-nums">
                  {stats.total}
                </p>
                {stats.pending > 0 && (
                  <p className="mt-1 text-xs font-bold text-[#967023]">
                    + {stats.pending} بانتظار الاعتماد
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
                  الاشتراك الشهري
                </h3>
                <p className="mt-2 text-3xl font-extrabold text-[#07552F] tabular-nums">
                  {stats.monthly}
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
                <CalendarDays className="h-5 w-5" />
              </div>
            </div>
          </article>

          <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#55645A]">
                  الاشتراك بالحصة
                </h3>
                <p className="mt-2 text-3xl font-extrabold text-[#967023] tabular-nums">
                  {stats.perSession}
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
                  حالة خاصة
                </h3>
                <p className="mt-2 text-3xl font-extrabold text-[#34463A] tabular-nums">
                  {stats.specialCase}
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FCF8EE] border border-[#E5DEC9] text-[#34463A]">
                <Star className="h-5 w-5" />
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Pending Self-Registered Student Requests */}
      {pendingStudents.length > 0 && (
        <section
          aria-label="طلبات تسجيل الطلاب الجدد"
          className="rounded-2xl border border-[#C69A42]/70 bg-white overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[#EFE8D5] bg-[#FAF2DF]/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#07552F] text-white">
                <UserCheck className="h-4 w-4 text-[#C69A42]" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#07552F]">
                  طلبات تسجيل الطلاب الجدد (بانتظار الاعتماد)
                </h3>
                <p className="text-xs text-[#5E6D63]">
                  لا يظهر هؤلاء الطلاب في الحضور أو المدفوعات أو الإنذارات إلا بعد اعتمادهم وتحديد نوع الاشتراك.
                </p>
              </div>
            </div>
            <span className="rounded-lg bg-[#07552F] px-2.5 py-1 text-xs font-extrabold text-white tabular-nums">
              {pendingStudents.length} طلب
            </span>
          </div>

          <ul className="divide-y divide-[#F2ECE0]">
            {pendingStudents.map((student) => {
              const isBusy = busyStudentId === student.id;
              return (
                <li
                  key={student.id}
                  className="p-4 sm:px-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between hover:bg-[#FCF8EE]/60 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm sm:text-base font-extrabold text-[#16241B]">
                        {student.name}
                      </span>
                      {student.studentCode && (
                        <span
                          dir="ltr"
                          className="rounded-md border border-[#E5DEC9] bg-[#FCF8EE] px-2 py-0.5 font-mono text-xs font-bold text-[#07552F]"
                        >
                          {student.studentCode}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#647167]">
                      سجّل بنفسه عبر البوابة العامة · بانتظار اعتماد الإدارة
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApprove(student, 'شهري')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#053E22] disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      <Check className="h-3.5 w-3.5 text-[#C69A42]" />
                      <span>اعتماد (شهري)</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApprove(student, 'بالحصة')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C69A42] bg-[#FAF2DF] px-3.5 py-2 text-xs font-bold text-[#07552F] hover:bg-[#F3E6C3] disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      <Check className="h-3.5 w-3.5 text-[#967023]" />
                      <span>اعتماد (بالحصة)</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApprove(student, 'حالة خاصة')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3.5 py-2 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      <Check className="h-3.5 w-3.5 text-[#34463A]" />
                      <span>اعتماد (حالة خاصة)</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleOpenEditModal(student)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white px-3 py-2 text-xs font-bold text-[#34463A] hover:bg-[#FCF8EE] transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>تعديل</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeletingStudent(student)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#F1D5D5] bg-white px-3 py-2 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Search, Filter & Students Table Card */}
      <section
        className="rounded-2xl bg-white border border-[#E5DEC9] overflow-hidden"
        aria-label="قائمة الطلاب"
      >
        <div className="flex flex-col gap-3 p-4 sm:p-5 border-b border-[#EFE8D5] bg-[#FCF8EE] lg:flex-row lg:items-center lg:justify-between">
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

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1"
              role="group"
              aria-label="تصفية حسب نوع الاشتراك"
            >
              {FILTER_OPTIONS.map((option) => {
                const isSelected = subscriptionFilter === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSubscriptionFilter(option)}
                    aria-pressed={isSelected}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F] ${
                      isSelected
                        ? 'bg-[#07552F] text-white'
                        : 'text-[#4B5B50] hover:bg-[#FAF2DF]/70 hover:text-[#07552F]'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            {pendingStudents.length > 0 && (
              <div
                className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1"
                role="group"
                aria-label="تصفية حسب حالة القيد"
              >
                {(
                  [
                    { id: 'الكل', label: 'كل الحالات' },
                    { id: 'active', label: 'معتمد' },
                    { id: 'pending', label: 'بانتظار الاعتماد' },
                  ] as const
                ).map((item) => {
                  const isSelected = enrollmentFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setEnrollmentFilter(item.id)}
                      aria-pressed={isSelected}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-[#967023] text-white'
                          : 'text-[#4B5B50] hover:bg-[#FAF2DF]/70 hover:text-[#07552F]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {students.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FAF2DF] border border-[#C69A42]/45 text-[#07552F]">
              <UserPlus className="h-6 w-6" />
            </div>
            <p className="mt-4 text-base font-bold text-[#16241B]">
              لا يوجد طلاب مسجلون حتى الآن.
            </p>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07552F]"
            >
              <Plus className="h-4 w-4 text-[#C69A42]" />
              <span>إضافة طالب جديد</span>
            </button>
          </div>
        ) : filteredStudents.length === 0 ? (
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
            <table className="w-full border-collapse text-right">
              <thead>
                <tr className="border-b border-[#EFE8D5] bg-[#FCF8EE]/60 text-xs font-bold text-[#55645A]">
                  <th scope="col" className="py-3.5 px-5 sm:px-6 whitespace-nowrap">
                    اسم الطالب
                  </th>
                  <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                    كود الطالب
                  </th>
                  <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                    نوع الاشتراك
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
                {filteredStudents.map((student) => {
                  const isPending = student.enrollmentStatus === 'pending';
                  const isCopied = copiedId === student.id;
                  const isBusy = busyStudentId === student.id;

                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-[#FAF2DF]/35 transition-colors"
                    >
                      <td className="py-3.5 px-5 sm:px-6 font-bold text-[#16241B]">
                        <button
                          type="button"
                          onClick={() => onOpenStudentDetails(student)}
                          className="font-bold text-[#16241B] hover:text-[#07552F] hover:underline underline-offset-4 transition-colors text-right"
                        >
                          {student.name}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {student.studentCode ? (
                          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DEC9] bg-[#FCF8EE] px-2.5 py-1">
                            <span
                              dir="ltr"
                              className="font-mono text-xs font-extrabold text-[#07552F]"
                            >
                              {student.studentCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(student)}
                              className="text-[#647167] hover:text-[#07552F] transition-colors"
                              aria-label={`نسخ كود ${student.name}`}
                              title="نسخ الكود"
                            >
                              {isCopied ? (
                                <Check className="h-3.5 w-3.5 text-[#07552F]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleGenerateCode(student)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DDD3BA] bg-white px-2.5 py-1 text-xs font-bold text-[#967023] hover:bg-[#FAF2DF] disabled:opacity-60 transition-colors"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>توليد كود</span>
                          </button>
                        )}
                      </td>

                      <td
                        className={`py-3.5 px-4 font-bold whitespace-nowrap ${
                          student.subscriptionType === 'شهري'
                            ? 'text-[#07552F]'
                            : student.subscriptionType === 'حالة خاصة'
                            ? 'text-[#34463A]'
                            : 'text-[#967023]'
                        }`}
                      >
                        {student.subscriptionType}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isPending ? (
                          <span className="inline-flex items-center rounded-lg bg-[#FAF2DF] px-2.5 py-1 text-xs font-bold text-[#967023]">
                            بانتظار الاعتماد
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-lg bg-[#EAF4EE] px-2.5 py-1 text-xs font-bold text-[#07552F]">
                            معتمد
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 sm:px-6 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenStudentDetails(student)}
                            aria-label={`عرض تفاصيل الطالب ${student.name}`}
                            title="عرض تفاصيل الطالب"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DEC9] bg-[#FCF8EE] px-2.5 py-1.5 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>التفاصيل</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(student)}
                            aria-label={`تعديل ${student.name}`}
                            title="تعديل"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] hover:border-[#C69A42] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>تعديل</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingStudent(student)}
                            aria-label={`حذف ${student.name}`}
                            title="حذف"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#F1D5D5] bg-white px-2.5 py-1.5 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] hover:border-[#9B2C2C]/40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#9B2C2C]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>حذف</span>
                          </button>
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

      <StudentFormModal
        isOpen={isFormModalOpen}
        editingStudent={editingStudent}
        onClose={handleCloseFormModal}
        onSave={handleSaveStudent}
      />

      <DeleteStudentModal
        student={deletingStudent}
        onCancel={() => setDeletingStudent(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
