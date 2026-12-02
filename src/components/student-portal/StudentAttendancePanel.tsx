import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import { StudentAttendanceEntry } from '../../types/student';
import { formatArabicDate } from '../../types/attendance';
import { subscribeStudentAttendanceByCode } from '../../firebase/services';

interface StudentAttendancePanelProps {
  studentCode: string;
  studentName: string;
  onMissingAccount: () => void;
}

export function StudentAttendancePanel({
  studentCode,
  studentName: initialStudentName,
  onMissingAccount,
}: StudentAttendancePanelProps) {
  const [studentName, setStudentName] = useState<string>(initialStudentName);
  const [entries, setEntries] = useState<StudentAttendanceEntry[]>([]);
  const [totalPresent, setTotalPresent] = useState<number>(0);
  const [totalAbsent, setTotalAbsent] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setErrorMessage(null);
    setStudentName(initialStudentName);

    let unsubscribe: () => void = () => {};
    try {
      unsubscribe = subscribeStudentAttendanceByCode(
        studentCode,
        (data) => {
          if (data.studentName) {
            setStudentName(data.studentName);
          }
          setEntries(data.entries);
          setTotalPresent(data.totalPresent);
          setTotalAbsent(data.totalAbsent);
          setLoading(false);
          setErrorMessage(null);
        },
        onMissingAccount
      );
    } catch {
      setErrorMessage('تعذر تحميل سجل الحضور حاليًا. يرجى المحاولة لاحقًا.');
      setLoading(false);
    }

    return () => {
      unsubscribe();
    };
  }, [studentCode, initialStudentName, onMissingAccount]);

  return (
    <div className="space-y-5">
      {/* Student Identity Card (Name & Code ONLY) */}
      <section
        aria-label="بيانات الطالب"
        className="rounded-2xl border border-[#E5DEC9] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#07552F] text-white">
              <GraduationCap className="h-6 w-6 text-[#C69A42]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#647167]">اسم الطالب</p>
              <h2 className="mt-0.5 text-lg sm:text-2xl font-extrabold text-[#07552F] truncate">
                {studentName}
              </h2>
            </div>
          </div>

          <div className="inline-flex items-center justify-between sm:justify-start gap-3 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-4 py-2.5 self-stretch sm:self-auto">
            <span className="text-xs sm:text-sm font-bold text-[#55645A] whitespace-nowrap">
              كود الطالب
            </span>
            <span
              dir="ltr"
              className="font-mono text-base sm:text-lg font-extrabold tracking-wider text-[#07552F] tabular-nums"
            >
              {studentCode}
            </span>
          </div>
        </div>
      </section>

      {/* Attendance & Absence Totals (ONLY 2 KPI cards) */}
      <section aria-label="ملخص الحضور والغياب">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <article className="rounded-2xl border border-[#E5DEC9] bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#55645A]">
                  إجمالي أيام الحضور
                </h3>
                {loading ? (
                  <div className="mt-3 h-9 w-16 rounded-lg bg-[#FAF2DF] animate-pulse" />
                ) : (
                  <p className="mt-2 text-3xl font-extrabold text-[#07552F] tabular-nums tracking-tight">
                    {totalPresent}
                  </p>
                )}
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#07552F]/15 bg-[#07552F]/8 text-[#07552F]">
                <UserCheck className="h-5 w-5" />
              </div>
            </div>
          </article>

          <article className="rounded-2xl border border-[#E5DEC9] bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#55645A]">
                  إجمالي أيام الغياب
                </h3>
                {loading ? (
                  <div className="mt-3 h-9 w-16 rounded-lg bg-[#FAF2DF] animate-pulse" />
                ) : (
                  <p className="mt-2 text-3xl font-extrabold text-[#9B2C2C] tabular-nums tracking-tight">
                    {totalAbsent}
                  </p>
                )}
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#F1D5D5] bg-[#FDF2F2] text-[#9B2C2C]">
                <UserX className="h-5 w-5" />
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Attendance History Table (Date & Status ONLY) */}
      <section
        aria-label="سجل الحضور والغياب"
        className="rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="h-5 w-5 text-[#07552F] shrink-0" />
            <h3 className="text-base sm:text-lg font-extrabold text-[#07552F]">
              سجل الحضور والغياب
            </h3>
          </div>
          {!loading && (
            <span className="text-xs font-bold text-[#647167] tabular-nums whitespace-nowrap">
              {entries.length} يوم
            </span>
          )}
        </div>

        {errorMessage ? (
          <div className="p-6">
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-sm font-bold text-[#9B2C2C]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          </div>
        ) : loading ? (
          <div className="p-5 space-y-3" aria-busy="true">
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-11 w-full rounded-xl bg-[#FAF2DF]/70 animate-pulse"
              />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-1.5">
            <p className="text-sm sm:text-base font-extrabold text-[#16241B]">
              لا توجد سجلات حضور أو غياب مسجلة حتى الآن.
            </p>
            <p className="text-xs sm:text-sm text-[#647167]">
              سيظهر هنا سجل الأيام تلقائيًا فور تسجيل حضورك أو غيابك في الدار.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right text-sm">
              <thead>
                <tr className="border-b border-[#EFE8D5] bg-[#FCF8EE]/70 text-xs sm:text-sm font-extrabold text-[#55645A]">
                  <th scope="col" className="py-3.5 px-5 whitespace-nowrap">
                    التاريخ
                  </th>
                  <th scope="col" className="py-3.5 px-5 whitespace-nowrap">
                    الحالة
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#F2ECE0]">
                {entries.map((entry) => {
                  const isPresent = entry.status === 'حاضر';

                  return (
                    <tr
                      key={entry.date}
                      className="hover:bg-[#FAF2DF]/35 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-bold text-[#16241B]">
                            {formatArabicDate(entry.date)}
                          </span>
                          <span className="text-[#8A978E]" aria-hidden="true">
                            ·
                          </span>
                          <span
                            dir="ltr"
                            className="text-xs font-semibold text-[#647167] tabular-nums"
                          >
                            {entry.date}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 font-extrabold ${
                            isPresent ? 'text-[#07552F]' : 'text-[#9B2C2C]'
                          }`}
                        >
                          {isPresent ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0" />
                          )}
                          <span>{entry.status}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
