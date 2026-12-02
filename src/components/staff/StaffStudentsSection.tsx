import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  Clock,
  Copy,
  Eye,
  Plus,
  Search,
  Star,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Student, SubscriptionType } from '../../types/student';
import { StudentFormModal } from '../students/StudentFormModal';

type FilterOption = 'الكل' | SubscriptionType;

const FILTER_OPTIONS: FilterOption[] = ['الكل', 'شهري', 'بالحصة', 'حالة خاصة'];

interface StaffStudentsSectionProps {
  students: Student[];
  onAddStudent: (data: {
    name: string;
    subscriptionType: SubscriptionType;
  }) => void;
  onOpenStudentDetails: (student: Student) => void;
}

export function StaffStudentsSection({
  students,
  onAddStudent,
  onOpenStudentDetails,
}: StaffStudentsSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [subscriptionFilter, setSubscriptionFilter] =
    useState<FilterOption>('الكل');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = students.length;
    const monthly = students.filter((s) => s.subscriptionType === 'شهري').length;
    const perSession = students.filter(
      (s) => s.subscriptionType === 'بالحصة'
    ).length;
    const specialCase = students.filter(
      (s) => s.subscriptionType === 'حالة خاصة'
    ).length;
    return { total, monthly, perSession, specialCase };
  }, [students]);

  const filteredStudents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return students.filter((student) => {
      const matchesFilter =
        subscriptionFilter === 'الكل' ||
        student.subscriptionType === subscriptionFilter;
      const matchesSearch =
        query === '' ||
        student.name.toLowerCase().includes(query) ||
        (student.studentCode ?? '').toLowerCase().includes(query);
      return matchesFilter && matchesSearch;
    });
  }, [students, searchQuery, subscriptionFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
            إدارة الطلاب
          </h2>
          <p className="mt-1 text-sm text-[#5E6D63]">
            عرض قائمة الطلاب وإضافة طلاب جدد ومتابعة بياناتهم المرتبطة بجميع
            أقسام الدار
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-2 focus-visible:outline-[#07552F]"
        >
          <Plus className="h-4 w-4 text-[#C69A42]" />
          <span>إضافة طالب جديد</span>
        </button>
      </div>

      {/* 4 Compact Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#55645A]">
              إجمالي الطلاب
            </h3>
            <p className="mt-2 text-3xl font-extrabold text-[#16241B] tabular-nums">
              {stats.total}
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
            <Users className="h-5 w-5" />
          </div>
        </article>

        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 flex items-start justify-between gap-3">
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
        </article>

        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 flex items-start justify-between gap-3">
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
        </article>

        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 flex items-start justify-between gap-3">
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
        </article>
      </section>

      {/* Search, Filter & Students Table */}
      <section className="rounded-2xl bg-white border border-[#E5DEC9] overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:p-5 border-b border-[#EFE8D5] bg-[#FCF8EE] md:flex-row md:items-center md:justify-between">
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
              className="w-full rounded-xl border border-[#DDD3BA] bg-white pe-10 ps-9 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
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

          <div
            className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1 self-start md:self-auto"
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
                  className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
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
              onClick={() => setIsAddModalOpen(true)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors"
            >
              <Plus className="h-4 w-4 text-[#C69A42]" />
              <span>إضافة طالب جديد</span>
            </button>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm font-bold text-[#647167]">
            لا توجد نتائج مطابقة للبحث الحالي.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right">
              <thead>
                <tr className="border-b border-[#EFE8D5] bg-[#FCF8EE]/60 text-xs font-bold text-[#55645A]">
                  <th className="py-3.5 px-5 sm:px-6 whitespace-nowrap">
                    اسم الطالب
                  </th>
                  <th className="py-3.5 px-4 whitespace-nowrap">
                    كود الطالب
                  </th>
                  <th className="py-3.5 px-4 whitespace-nowrap">
                    نوع الاشتراك
                  </th>
                  <th className="py-3.5 px-5 sm:px-6 whitespace-nowrap text-left">
                    بيانات الطالب
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE0] text-sm">
                {filteredStudents.map((student) => (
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
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(
                                  student.studentCode!
                                );
                                setCopiedId(student.id);
                                window.setTimeout(
                                  () => setCopiedId(null),
                                  1800
                                );
                              } catch {
                                setCopiedId(null);
                              }
                            }}
                            className="text-[#647167] hover:text-[#07552F]"
                            aria-label={`نسخ كود ${student.name}`}
                          >
                            {copiedId === student.id ? (
                              <Check className="h-3.5 w-3.5 text-[#07552F]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-[#8A978E]">—</span>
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
                    <td className="py-3.5 px-5 sm:px-6 whitespace-nowrap text-left">
                      <button
                        type="button"
                        onClick={() => onOpenStudentDetails(student)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DEC9] bg-[#FCF8EE] px-3 py-1.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>عرض بيانات الطالب</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <StudentFormModal
        isOpen={isAddModalOpen}
        editingStudent={null}
        onClose={() => setIsAddModalOpen(false)}
        onSave={(data) => {
          onAddStudent(data);
          setIsAddModalOpen(false);
        }}
      />
    </div>
  );
}
