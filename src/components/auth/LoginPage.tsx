import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import { DarLogo } from '../DarLogo';
import { StudentPortalSession } from '../../types/student';
import { AuthSession } from '../../types/user';
import {
  checkBootstrapInitialized,
  claimInitialAdminWithCredentials,
  signInAdminWithGoogle,
  signInWithStaffCredentials,
  submitSupervisorRegistrationRequest,
} from '../../firebase/auth';
import {
  registerFirstTimeStudentInPortal,
  signInStudentPortalByCode,
} from '../../firebase/services';

interface LoginPageProps {
  initialTab?: 'student' | 'staff';
  onLoginSuccess?: (session: AuthSession) => void;
  onStudentLoginSuccess?: (session: StudentPortalSession) => void;
  onBackToPublic?: () => void;
}

type MainLoginTab = 'student' | 'staff';
type StudentSubMode = 'first_time' | 'returning';
type StaffSubMode = 'login' | 'register_supervisor' | 'bootstrap';

const MAX_STUDENT_FAILS = 5;
const STUDENT_LOCKOUT_SECONDS = 30;

export function LoginPage({
  initialTab = 'student',
  onLoginSuccess,
  onStudentLoginSuccess,
  onBackToPublic,
}: LoginPageProps) {
  const [mainTab, setMainTab] = useState<MainLoginTab>(initialTab);
  const [studentMode, setStudentMode] = useState<StudentSubMode>('first_time');
  const [staffMode, setStaffMode] = useState<StaffSubMode>('login');

  const [bootstrapChecked, setBootstrapChecked] = useState(false);
  const [isBootstrapped, setIsBootstrapped] = useState(true);

  // Student form states
  const [studentName, setStudentName] = useState('');
  const [studentCodeInput, setStudentCodeInput] = useState('');
  const [studentError, setStudentError] = useState<string | null>(null);
  const [studentSubmitting, setStudentSubmitting] = useState(false);
  const [studentFails, setStudentFails] = useState(0);
  const [studentLockUntil, setStudentLockUntil] = useState<number | null>(null);
  const [studentLockSeconds, setStudentLockSeconds] = useState(0);

  // Staff / Admin form states
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    checkBootstrapInitialized()
      .then((initialized) => {
        if (!active) return;
        setIsBootstrapped(initialized);
        setBootstrapChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setIsBootstrapped(true);
        setBootstrapChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!studentLockUntil) {
      setStudentLockSeconds(0);
      return;
    }
    const tick = () => {
      const left = Math.ceil((studentLockUntil - Date.now()) / 1000);
      if (left <= 0) {
        setStudentLockUntil(null);
        setStudentLockSeconds(0);
        setStudentFails(0);
      } else {
        setStudentLockSeconds(left);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [studentLockUntil]);

  const handleStudentSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (studentSubmitting) return;

    if (
      studentMode === 'returning' &&
      studentLockUntil &&
      Date.now() < studentLockUntil
    ) {
      setStudentError(
        `تم إيقاف المحاولات مؤقتًا لكثرة الأخطاء. يرجى الانتظار ${studentLockSeconds} ثانية.`
      );
      return;
    }

    setStudentError(null);
    setStudentSubmitting(true);

    try {
      if (studentMode === 'first_time') {
        const res = await registerFirstTimeStudentInPortal(studentName);
        if (!res.ok || !res.session) {
          setStudentError(res.error ?? 'تعذر تسجيل الدخول.');
          return;
        }
        onStudentLoginSuccess?.(res.session);
        return;
      }

      const res = await signInStudentPortalByCode(studentCodeInput);
      if (!res.ok || !res.session) {
        const nextFails = studentFails + 1;
        setStudentFails(nextFails);
        if (nextFails >= MAX_STUDENT_FAILS) {
          setStudentLockUntil(Date.now() + STUDENT_LOCKOUT_SECONDS * 1000);
          setStudentError(
            `تم تجاوز الحد المسموح للمحاولات الخاطئة. يرجى الانتظار ${STUDENT_LOCKOUT_SECONDS} ثانية.`
          );
        } else {
          setStudentError(res.error ?? 'كود الطالب غير صحيح.');
        }
        return;
      }

      setStudentFails(0);
      setStudentLockUntil(null);
      onStudentLoginSuccess?.(res.session);
    } finally {
      setStudentSubmitting(false);
    }
  };

  const handleStaffSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      if (staffMode === 'bootstrap') {
        const res = await claimInitialAdminWithCredentials(
          fullName || 'الشيخ محمد فتحي',
          username,
          password
        );
        if (!res.ok || !res.session) {
          setErrorMessage(res.error ?? 'تعذر تفعيل حساب المدير الرئيسي.');
          return;
        }
        onLoginSuccess?.(res.session);
        return;
      }

      if (staffMode === 'register_supervisor') {
        const res = await submitSupervisorRegistrationRequest({
          fullName,
          username,
          password,
        });
        if (!res.ok) {
          setErrorMessage(res.error ?? 'تعذر إرسال طلب إنشاء الحساب.');
          return;
        }
        setFullName('');
        setUsername('');
        setPassword('');
        setSuccessMessage(
          'تم إرسال طلب إنشاء حساب المشرف بنجاح! حسابك الآن بانتظار موافقة وتفعيل المدير الرئيسي، ولن تتمكن من الدخول إلا بعد اعتماده.'
        );
        return;
      }

      const res = await signInWithStaffCredentials(username, password);
      if (!res.ok || !res.session) {
        setErrorMessage(res.error ?? 'تعذر تسجيل الدخول.');
        return;
      }
      onLoginSuccess?.(res.session);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleAdminLogin = async () => {
    if (isSubmitting) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    try {
      const res = await signInAdminWithGoogle();
      if (!res.ok || !res.session) {
        setErrorMessage(res.error ?? 'تعذر تسجيل الدخول عبر Google.');
        return;
      }
      onLoginSuccess?.(res.session);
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
        {onBackToPublic && (
          <div className="flex justify-start">
            <button
              type="button"
              onClick={onBackToPublic}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#07552F] hover:bg-[#FCF8EE] transition-colors"
            >
              <ArrowRight className="h-4 w-4" />
              <span>العودة إلى الموقع العام</span>
            </button>
          </div>
        )}

        {/* Main Card */}
        <div className="rounded-2xl border border-[#E5DEC9] bg-white shadow-sm overflow-hidden">
          <div className="px-6 pt-7 pb-5 border-b border-[#EFE8D5] bg-[#FCF8EE] flex flex-col items-center text-center">
            <DarLogo />
            <h1 className="mt-4 text-xl font-extrabold text-[#07552F]">
              تسجيل الدخول إلى المنصة
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#5E6D63]">
              اختر صفة الدخول المناسبة (طالب أو مشرف / إدارة)
            </p>
          </div>

          {/* Main 2-Tab Switcher: Student vs Staff/Admin */}
          <div className="px-6 pt-5">
            <div
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] p-1"
              role="tablist"
              aria-label="نوع تسجيل الدخول"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mainTab === 'student'}
                onClick={() => {
                  setMainTab('student');
                  setStudentError(null);
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs sm:text-sm font-extrabold transition-colors ${
                  mainTab === 'student'
                    ? 'bg-[#07552F] text-white shadow-xs'
                    : 'text-[#4B5B50] hover:text-[#07552F]'
                }`}
              >
                <GraduationCap className="h-4 w-4 shrink-0" />
                <span>دخول الطالب</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mainTab === 'staff'}
                onClick={() => {
                  setMainTab('staff');
                  setStudentError(null);
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs sm:text-sm font-extrabold transition-colors ${
                  mainTab === 'staff'
                    ? 'bg-[#07552F] text-white shadow-xs'
                    : 'text-[#4B5B50] hover:text-[#07552F]'
                }`}
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>دخول المشرف والإدارة</span>
              </button>
            </div>
          </div>

          {/* TAB 1: STUDENT LOGIN */}
          {mainTab === 'student' ? (
            <div className="p-6 space-y-4">
              {/* Sub-mode switcher: First time vs Returning */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#EFE8D5] bg-[#FAF2DF]/50 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setStudentMode('first_time');
                    setStudentError(null);
                  }}
                  className={`rounded-lg py-2 px-2 text-xs font-bold transition-colors ${
                    studentMode === 'first_time'
                      ? 'bg-white text-[#07552F] border border-[#E5DEC9] shadow-2xs'
                      : 'text-[#5E6D63] hover:text-[#07552F]'
                  }`}
                >
                  دخول لأول مرة
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudentMode('returning');
                    setStudentError(null);
                  }}
                  className={`rounded-lg py-2 px-2 text-xs font-bold transition-colors ${
                    studentMode === 'returning'
                      ? 'bg-white text-[#07552F] border border-[#E5DEC9] shadow-2xs'
                      : 'text-[#5E6D63] hover:text-[#07552F]'
                  }`}
                >
                  لديّ كود بالفعل
                </button>
              </div>

              <form onSubmit={handleStudentSubmit} className="space-y-4" noValidate>
                {studentError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-3.5 py-3 text-xs sm:text-sm font-semibold text-[#9B2C2C]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{studentError}</span>
                  </div>
                )}

                {studentMode === 'first_time' && (
                  <div>
                    <label
                      htmlFor="student-portal-name"
                      className="block text-xs font-bold text-[#34463A] mb-1.5"
                    >
                      الاسم الكامل للطالب
                    </label>
                    <div className="relative">
                      <UserIcon className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A877E]" />
                      <input
                        id="student-portal-name"
                        type="text"
                        value={studentName}
                        onChange={(e) => {
                          setStudentName(e.target.value);
                          if (studentError) setStudentError(null);
                        }}
                        placeholder="مثال: عبد الرحمن أحمد محمد"
                        className="w-full rounded-xl border border-[#E5DEC9] bg-[#FCF8EE]/60 pr-10 pl-3.5 py-2.5 text-sm font-medium text-[#16241B] placeholder:text-[#8E9B92] focus:border-[#07552F] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {studentMode === 'returning' && (
                  <div>
                    <label
                      htmlFor="student-portal-code"
                      className="block text-xs font-bold text-[#34463A] mb-1.5"
                    >
                      كود الطالب الخاص بك
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#967023]" />
                      <input
                        id="student-portal-code"
                        type="text"
                        dir="ltr"
                        autoComplete="off"
                        value={studentCodeInput}
                        onChange={(e) => {
                          setStudentCodeInput(e.target.value);
                          if (studentError) setStudentError(null);
                        }}
                        placeholder="مثال: A1"
                        className="w-full rounded-xl border border-[#E5DEC9] bg-[#FCF8EE]/60 pr-10 pl-3.5 py-2.5 text-sm font-mono font-bold text-[#07552F] text-center tracking-wider placeholder:text-[#8E9B92] focus:border-[#07552F] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    studentSubmitting ||
                    (studentMode === 'returning' &&
                      Boolean(studentLockUntil && studentLockSeconds > 0))
                  }
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-4 py-3 text-sm font-bold text-white hover:bg-[#064526] disabled:opacity-60 transition-colors"
                >
                  {studentMode === 'first_time' ? (
                    <Sparkles className="h-4 w-4 text-[#C69A42]" />
                  ) : (
                    <LogIn className="h-4 w-4 text-[#C69A42]" />
                  )}
                  <span>
                    {studentSubmitting
                      ? 'جارٍ المعالجة...'
                      : studentMode === 'returning' && studentLockSeconds > 0
                      ? `يرجى الانتظار (${studentLockSeconds} ث)`
                      : studentMode === 'first_time'
                      ? 'تسجيل الدخول وتوليد الكود الخاص بي'
                      : 'دخول الطالب'}
                  </span>
                </button>

                <div className="pt-2 border-t border-[#F2ECE0] flex items-start gap-2 text-xs text-[#647167]">
                  <GraduationCap className="h-4 w-4 shrink-0 text-[#07552F] mt-0.5" />
                  <p className="leading-relaxed">
                    {studentMode === 'first_time'
                      ? 'عند التسجيل لأول مرة سيُنشئ النظام كودًا خاصًا بك (احتفظ به للدخول لاحقًا)، وسيتم عرض اسمك في لوحة الإدارة لاعتماد التحاقك بالدار.'
                      : 'أدخل كود الطالب الخاص بك للدخول إلى الصفحة ومتابعة حضورك وطلباتك.'}
                  </p>
                </div>
              </form>
            </div>
          ) : (
            /* TAB 2: STAFF & ADMIN LOGIN / SUPERVISOR REQUEST */
            <div className="p-6 space-y-4">
              <div
                className={`grid gap-1.5 rounded-xl border border-[#EFE8D5] bg-[#FAF2DF]/50 p-1 ${
                  bootstrapChecked && !isBootstrapped
                    ? 'grid-cols-3'
                    : 'grid-cols-2'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setStaffMode('login');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className={`rounded-lg py-2 px-2 text-xs font-bold transition-colors ${
                    staffMode === 'login'
                      ? 'bg-white text-[#07552F] border border-[#E5DEC9] shadow-2xs'
                      : 'text-[#5E6D63] hover:text-[#07552F]'
                  }`}
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStaffMode('register_supervisor');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className={`rounded-lg py-2 px-2 text-xs font-bold transition-colors ${
                    staffMode === 'register_supervisor'
                      ? 'bg-white text-[#07552F] border border-[#E5DEC9] shadow-2xs'
                      : 'text-[#5E6D63] hover:text-[#07552F]'
                  }`}
                >
                  إنشاء حساب مشرف
                </button>

                {bootstrapChecked && !isBootstrapped && (
                  <button
                    type="button"
                    onClick={() => {
                      setStaffMode('bootstrap');
                      setFullName('الشيخ محمد فتحي');
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className={`rounded-lg py-2 px-2 text-xs font-bold transition-colors ${
                      staffMode === 'bootstrap'
                        ? 'bg-white text-[#07552F] border border-[#E5DEC9] shadow-2xs'
                        : 'text-[#5E6D63] hover:text-[#07552F]'
                    }`}
                  >
                    المدير الأول
                  </button>
                )}
              </div>

              <form onSubmit={handleStaffSubmit} className="space-y-4" noValidate>
                {successMessage && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-xl border border-[#B8DEC9] bg-[#EAF4EE] px-3.5 py-3 text-xs sm:text-sm font-semibold text-[#07552F]"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#07552F]" />
                    <span className="leading-relaxed">{successMessage}</span>
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-3.5 py-3 text-xs sm:text-sm font-semibold text-[#9B2C2C]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {(staffMode === 'register_supervisor' ||
                  staffMode === 'bootstrap') && (
                  <div>
                    <label
                      htmlFor="staff-fullname"
                      className="block text-xs font-bold text-[#34463A] mb-1.5"
                    >
                      {staffMode === 'bootstrap'
                        ? 'اسم المدير الكامل'
                        : 'الاسم الكامل للمشرف'}
                    </label>
                    <input
                      id="staff-fullname"
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                        if (successMessage) setSuccessMessage(null);
                      }}
                      placeholder={
                        staffMode === 'bootstrap'
                          ? 'الشيخ محمد فتحي'
                          : 'مثال: أ. محمود حسن'
                      }
                      className="w-full rounded-xl border border-[#E5DEC9] bg-[#FCF8EE]/60 px-3.5 py-2.5 text-sm font-medium text-[#16241B] placeholder:text-[#8E9B92] focus:border-[#07552F] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-bold text-[#34463A] mb-1.5"
                  >
                    اسم الدخول (Username)
                  </label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A877E]" />
                    <input
                      id="login-username"
                      type="text"
                      dir="ltr"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                        if (successMessage) setSuccessMessage(null);
                      }}
                      placeholder={
                        staffMode === 'bootstrap'
                          ? 'admin'
                          : staffMode === 'register_supervisor'
                          ? 'supervisor_name'
                          : 'أدخل اسم الدخول'
                      }
                      className="w-full rounded-xl border border-[#E5DEC9] bg-[#FCF8EE]/60 pr-10 pl-3.5 py-2.5 text-sm font-medium text-[#16241B] text-right placeholder:text-[#8E9B92] focus:border-[#07552F] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-bold text-[#34463A] mb-1.5"
                  >
                    كلمة المرور
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A877E]" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete={
                        staffMode === 'login' ? 'current-password' : 'new-password'
                      }
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                        if (successMessage) setSuccessMessage(null);
                      }}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-[#E5DEC9] bg-[#FCF8EE]/60 pr-10 pl-10 py-2.5 text-sm font-medium text-[#16241B] text-right placeholder:text-[#8E9B92] focus:border-[#07552F] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#647167] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors"
                      aria-label={
                        showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-4 py-3 text-sm font-bold text-white hover:bg-[#064526] disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-[#07552F]"
                >
                  {staffMode === 'login' ? (
                    <LogIn className="h-4 w-4 text-[#C69A42]" />
                  ) : (
                    <UserPlus className="h-4 w-4 text-[#C69A42]" />
                  )}
                  <span>
                    {isSubmitting
                      ? 'جارٍ التحقق...'
                      : staffMode === 'bootstrap'
                      ? 'إنشاء حساب المدير الرئيسي وتفعيله'
                      : staffMode === 'register_supervisor'
                      ? 'إرسال طلب إنشاء حساب مشرف'
                      : 'تسجيل الدخول'}
                  </span>
                </button>

                {staffMode === 'login' && (
                  <>
                    <div className="relative py-1">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t border-[#EFE8D5]" />
                      </div>
                      <div className="relative flex justify-center text-[11px]">
                        <span className="bg-white px-2.5 font-semibold text-[#7A877E]">
                          أو
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleGoogleAdminLogin}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#DDD3BA] bg-[#FCF8EE] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#07552F] hover:bg-[#FAF2DF] disabled:opacity-60 transition-colors"
                    >
                      <KeyRound className="h-4 w-4 text-[#C69A42]" />
                      <span>تسجيل الدخول بحساب Google للمدير</span>
                    </button>
                  </>
                )}

                <div className="pt-2 border-t border-[#F2ECE0] flex items-start gap-2 text-xs text-[#647167]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#07552F] mt-0.5" />
                  <p className="leading-relaxed">
                    {staffMode === 'register_supervisor'
                      ? 'تصل طلبات إنشاء حسابات المشرفين إلى لوحة المدير الرئيسي للمراجعة والموافقة أو الرفض قبل السماح بتسجيل الدخول.'
                      : 'بوابة المشرفين والمدير الرئيسي (Admin) لإدارة الدار والحضور والطلاب.'}
                  </p>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
