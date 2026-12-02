import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  KeyRound,
  LogIn,
} from 'lucide-react';
import { DarLogo } from '../DarLogo';
import {
  StudentAttendanceSession,
  normalizeStudentCode,
} from '../../types/student';
import { signInStudentAttendanceByCode } from '../../firebase/services';

interface StudentLoginPageProps {
  onLoginSuccess: (session: StudentAttendanceSession) => void;
  onBackToPublic: () => void;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

export function StudentLoginPage({
  onLoginSuccess,
  onBackToPublic,
}: StudentLoginPageProps) {
  const [studentCode, setStudentCode] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState<number | null>(null);
  const [lockSecondsLeft, setLockSecondsLeft] = useState(0);

  useEffect(() => {
    if (!lockUntil) {
      setLockSecondsLeft(0);
      return;
    }
    const tick = () => {
      const remaining = Math.ceil((lockUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        setLockUntil(null);
        setLockSecondsLeft(0);
        setFailedAttempts(0);
      } else {
        setLockSecondsLeft(remaining);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [lockUntil]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (lockUntil && Date.now() < lockUntil) {
      setErrorMessage(
        `تم إيقاف المحاولات مؤقتًا لكثرة الأخطاء. يرجى الانتظار ${lockSecondsLeft} ثانية.`
      );
      return;
    }

    const cleaned = normalizeStudentCode(studentCode);
    if (!cleaned) {
      setErrorMessage('يرجى إدخال كود الطالب أولًا.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const res = await signInStudentAttendanceByCode(cleaned);
      if (!res.ok || !res.session) {
        const nextFails = failedAttempts + 1;
        setFailedAttempts(nextFails);
        if (nextFails >= MAX_FAILED_ATTEMPTS) {
          setLockUntil(Date.now() + LOCKOUT_SECONDS * 1000);
          setErrorMessage(
            `تم تجاوز الحد المسموح للمحاولات الخاطئة. يرجى الانتظار ${LOCKOUT_SECONDS} ثانية.`
          );
        } else {
          setErrorMessage(
            res.error ?? 'تعذر تسجيل الدخول. يرجى التأكد من كود الطالب.'
          );
        }
        return;
      }

      setFailedAttempts(0);
      setLockUntil(null);
      onLoginSuccess(res.session);
    } catch {
      setErrorMessage('حدث خطأ أثناء التحقق من كود الطالب. يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#FAF2DF] text-[#16241B] flex flex-col justify-center items-center px-4 py-8"
      dir="rtl"
    >
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-start">
          <button
            type="button"
            onClick={onBackToPublic}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E5DEC9] bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#07552F] hover:bg-[#FCF8EE] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
          >
            <ArrowRight className="h-4 w-4 shrink-0" />
            <span>العودة إلى الموقع العام</span>
          </button>
        </div>

        <main className="rounded-2xl border border-[#E5DEC9] bg-white shadow-sm overflow-hidden">
          <div className="px-6 pt-7 pb-5 border-b border-[#EFE8D5] bg-[#FCF8EE] flex flex-col items-center text-center">
            <DarLogo />
            <h1 className="mt-4 text-xl font-extrabold text-[#07552F]">
              بوابة حضور الطالب
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#5E6D63] leading-relaxed">
              أدخل كود الطالب الخاص بك لعرض سجل الحضور والغياب
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-3.5 py-3 text-xs sm:text-sm font-semibold text-[#9B2C2C]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="student-attendance-code-input"
                className="block text-sm font-extrabold text-[#16241B] mb-2"
              >
                كود الطالب
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#967023]" />
                <input
                  id="student-attendance-code-input"
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  autoFocus
                  value={studentCode}
                  onChange={(e) => {
                    setStudentCode(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="مثال: A1"
                  className="w-full rounded-xl border border-[#DDD3BA] bg-[#FCF8EE]/60 pr-10 pl-4 py-3 text-base font-mono font-extrabold tracking-widest text-center text-[#07552F] placeholder:text-[#8E9B92] placeholder:font-sans placeholder:tracking-normal focus:border-[#07552F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={
                isSubmitting || Boolean(lockUntil && lockSecondsLeft > 0)
              }
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-5 py-3 text-sm sm:text-base font-extrabold text-white hover:bg-[#053E22] disabled:opacity-60 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#07552F]"
            >
              <LogIn className="h-4 w-4 text-[#C69A42] shrink-0" />
              <span>
                {isSubmitting
                  ? 'جارٍ التحقق...'
                  : lockSecondsLeft > 0
                  ? `يرجى الانتظار (${lockSecondsLeft} ث)`
                  : 'تسجيل الدخول وعرض الحضور'}
              </span>
            </button>

            <div className="pt-3 border-t border-[#F2ECE0] flex items-start gap-2.5 text-xs text-[#647167]">
              <CalendarCheck className="h-4 w-4 shrink-0 text-[#07552F] mt-0.5" />
              <p className="leading-relaxed">
                يمكن لكل طالب الدخول باستخدام الكود الخاص به للاطلاع على إجمالي أيام
                الحضور والغياب وسجل التواريخ الخاص به فقط.
              </p>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
