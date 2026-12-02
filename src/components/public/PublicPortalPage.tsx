import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  GraduationCap,
  Info,
  KeyRound,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import { DarLogo } from '../DarLogo';
import { useDarSettings } from '../../context/SettingsContext';
import {
  StudentPortalSession,
  normalizeStudentCode,
} from '../../types/student';
import { signInStudentPortalByCode } from '../../firebase/services';
import { StudentAttendancePanel } from '../student-portal/StudentAttendancePanel';
import {
  COMPETITION_COVER_OPTIONS,
  CompetitionLevel,
  QuranCompetition,
  getEffectiveCompetitionStatus,
  resolveCompetitionCover,
} from '../../types/competition';
import { formatArabicDate } from '../../types/attendance';
import {
  UnifiedStudentRequest,
  isValidTrackingCodeFormat,
  normalizeTrackingCode,
} from '../../types/tracking';
import { isValidGroupUrl } from '../../types/settings';
import { TrackingCodeBanner } from './TrackingCodeBanner';

export type PublicTab = 'competitions' | 'recitation' | 'attendance' | 'tracking';

interface PublicPortalPageProps {
  competitions: QuranCompetition[];
  studentSession: StudentPortalSession | null;
  onSubmitCompetitionRegistration: (payload: {
    competition: QuranCompetition;
    level: CompetitionLevel;
    studentName: string;
  }) => Promise<{ ok: boolean; trackingCode?: string; error?: string }>;
  onSubmitRecitationRequest: (studentName: string) => Promise<{
    ok: boolean;
    trackingCode?: string;
    error?: string;
  }>;
  onLookupRequestByCode: (
    normalizedCode: string
  ) => Promise<UnifiedStudentRequest | null>;
  onOpenStaffLogin: () => void;
  onStudentLoginSuccess: (session: StudentPortalSession) => void;
  onStudentLogout: () => void;
  initialTab?: PublicTab;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

export function PublicPortalPage({
  competitions,
  studentSession,
  onSubmitCompetitionRegistration,
  onSubmitRecitationRequest,
  onLookupRequestByCode,
  onOpenStaffLogin,
  onStudentLoginSuccess,
  onStudentLogout,
  initialTab = 'competitions',
}: PublicPortalPageProps) {
  const { settings } = useDarSettings();

  const [activeTab, setActiveTab] = useState<PublicTab>(initialTab);
  const [codeCopied, setCodeCopied] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Competitions state
  const [selectedCompetitionId, setSelectedCompetitionId] = useState<
    string | null
  >(null);
  const [selectedLevelId, setSelectedLevelId] = useState<string>('');
  const [compStudentName, setCompStudentName] = useState(
    studentSession?.studentName ?? ''
  );
  const [compError, setCompError] = useState<string | null>(null);
  const [compSubmitting, setCompSubmitting] = useState(false);
  const [compSuccessResult, setCompSuccessResult] = useState<{
    trackingCode: string;
    summary: string;
  } | null>(null);

  // Recitation request state
  const [recStudentName, setRecStudentName] = useState(
    studentSession?.studentName ?? ''
  );
  const [recError, setRecError] = useState<string | null>(null);
  const [recSubmitting, setRecSubmitting] = useState(false);
  const [recSuccessResult, setRecSuccessResult] = useState<{
    trackingCode: string;
    summary: string;
  } | null>(null);

  // Attendance tab login-by-code state (when not logged in yet)
  const [attCodeInput, setAttCodeInput] = useState('');
  const [attLoading, setAttLoading] = useState(false);
  const [attError, setAttError] = useState<string | null>(null);
  const [attFailedAttempts, setAttFailedAttempts] = useState(0);
  const [attLockUntil, setAttLockUntil] = useState<number | null>(null);
  const [attLockSecondsLeft, setAttLockSecondsLeft] = useState(0);

  // Tracking lookup state (with anti-guessing throttle)
  const [trackingInput, setTrackingInput] = useState('');
  const [trackedRequest, setTrackedRequest] =
    useState<UnifiedStudentRequest | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  const [lockoutSecondsLeft, setLockoutSecondsLeft] = useState(0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setCompStudentName(studentSession?.studentName ?? '');
    setRecStudentName(studentSession?.studentName ?? '');
  }, [studentSession]);

  useEffect(() => {
    if (!attLockUntil) {
      setAttLockSecondsLeft(0);
      return;
    }
    const tick = () => {
      const remaining = Math.ceil((attLockUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        setAttLockUntil(null);
        setAttLockSecondsLeft(0);
        setAttFailedAttempts(0);
      } else {
        setAttLockSecondsLeft(remaining);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [attLockUntil]);

  useEffect(() => {
    if (!lockoutUntil) {
      setLockoutSecondsLeft(0);
      return;
    }
    const updateCountdown = () => {
      const remaining = Math.ceil((lockoutUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        setLockoutUntil(null);
        setLockoutSecondsLeft(0);
        setFailedAttempts(0);
      } else {
        setLockoutSecondsLeft(remaining);
      }
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutUntil]);

  const selectedCompetition = useMemo(
    () => competitions.find((c) => c.id === selectedCompetitionId) ?? null,
    [competitions, selectedCompetitionId]
  );

  const handleCopyStudentCode = async () => {
    if (!studentSession?.studentCode) return;
    try {
      await navigator.clipboard.writeText(studentSession.studentCode);
      setCodeCopied(true);
      window.setTimeout(() => setCodeCopied(false), 2000);
    } catch {
      setCodeCopied(false);
    }
  };

  const handleOpenCompetition = (comp: QuranCompetition) => {
    setSelectedCompetitionId(comp.id);
    setSelectedLevelId(comp.levels[0]?.id ?? '');
    setCompStudentName(studentSession?.studentName ?? '');
    setCompError(null);
    setCompSuccessResult(null);
  };

  const handleCompetitionSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedCompetition || compSubmitting) return;

    const cleanName = (studentSession?.studentName ?? compStudentName).trim();
    if (!cleanName) {
      setCompError('من فضلك اكتب اسمك أولًا.');
      return;
    }
    const chosenLevel = selectedCompetition.levels.find(
      (l) => l.id === selectedLevelId
    );
    if (!chosenLevel) {
      setCompError('من فضلك اختر المستوى المناسب لك.');
      return;
    }

    setCompSubmitting(true);
    setCompError(null);
    try {
      const result = await onSubmitCompetitionRegistration({
        competition: selectedCompetition,
        level: chosenLevel,
        studentName: cleanName,
      });

      if (!result.ok || !result.trackingCode) {
        setCompError(result.error ?? 'تعذر إرسال طلب التسجيل.');
        return;
      }

      setCompSuccessResult({
        trackingCode: result.trackingCode,
        summary: `تم تسجيل وقبول الطالب «${cleanName}» في ${selectedCompetition.title} — المستوى ${chosenLevel.name} بنجاح.`,
      });
      setCompStudentName(studentSession?.studentName ?? '');
    } finally {
      setCompSubmitting(false);
    }
  };

  const handleRecitationSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (recSubmitting) return;

    const cleanName = (studentSession?.studentName ?? recStudentName).trim();
    if (!cleanName) {
      setRecError('من فضلك اكتب اسمك أولًا.');
      return;
    }

    setRecSubmitting(true);
    setRecError(null);
    try {
      const result = await onSubmitRecitationRequest(cleanName);
      if (!result.ok || !result.trackingCode) {
        setRecError(result.error ?? 'تعذر إرسال طلب التسميع.');
        return;
      }

      setRecSuccessResult({
        trackingCode: result.trackingCode,
        summary: `تم استلام طلب التسميع للطالب «${cleanName}» وإرساله للشيخ.`,
      });
      setRecStudentName(studentSession?.studentName ?? '');
    } finally {
      setRecSubmitting(false);
    }
  };

  const handleAttendanceTabCodeLogin = async (event: FormEvent) => {
    event.preventDefault();
    if (attLoading) return;

    if (attLockUntil && Date.now() < attLockUntil) {
      setAttError(
        `تم إيقاف المحاولات مؤقتًا لكثرة الأخطاء. يرجى الانتظار ${attLockSecondsLeft} ثانية.`
      );
      return;
    }

    const cleaned = normalizeStudentCode(attCodeInput);
    if (!cleaned) {
      setAttError('يرجى إدخال كود الطالب أولًا.');
      return;
    }

    setAttLoading(true);
    setAttError(null);
    try {
      const res = await signInStudentPortalByCode(cleaned);
      if (!res.ok || !res.session) {
        const nextFails = attFailedAttempts + 1;
        setAttFailedAttempts(nextFails);
        if (nextFails >= MAX_FAILED_ATTEMPTS) {
          setAttLockUntil(Date.now() + LOCKOUT_SECONDS * 1000);
          setAttError(
            `تم تجاوز الحد المسموح للمحاولات الخاطئة. يرجى الانتظار ${LOCKOUT_SECONDS} ثانية.`
          );
        } else {
          setAttError(res.error ?? 'كود الطالب غير صحيح.');
        }
        return;
      }

      setAttFailedAttempts(0);
      setAttLockUntil(null);
      setAttCodeInput('');
      setAttError(null);
      onStudentLoginSuccess(res.session);
    } catch {
      setAttError('تعذر التحقق من كود الطالب حاليًا. يرجى المحاولة مرة أخرى.');
    } finally {
      setAttLoading(false);
    }
  };

  const performTrackingLookup = async (rawCode: string) => {
    if (lockoutUntil && Date.now() < lockoutUntil) {
      setTrackingError(
        `تم إيقاف البحث مؤقتًا لكثرة المحاولات الخاطئة. يرجى الانتظار ${lockoutSecondsLeft} ثانية.`
      );
      return;
    }

    const normalized = normalizeTrackingCode(rawCode);
    if (!normalized) {
      setTrackingError('يرجى إدخال كود المتابعة الخاص بك.');
      setTrackedRequest(null);
      return;
    }

    if (!isValidTrackingCodeFormat(normalized)) {
      const nextFails = failedAttempts + 1;
      setFailedAttempts(nextFails);
      setTrackedRequest(null);
      if (nextFails >= MAX_FAILED_ATTEMPTS) {
        setLockoutUntil(Date.now() + LOCKOUT_SECONDS * 1000);
        setTrackingError(
          `تم تجاوز الحد المسموح للمحاولات الخاطئة. يرجى الانتظار ${LOCKOUT_SECONDS} ثانية.`
        );
      } else {
        setTrackingError(
          'لم يتم العثور على طلب بهذا الكود. تأكد من كتابة كود المتابعة الصحيح.'
        );
      }
      return;
    }

    setTrackingLoading(true);
    setTrackingError(null);
    try {
      const found = await onLookupRequestByCode(normalized);
      if (!found) {
        const nextFails = failedAttempts + 1;
        setFailedAttempts(nextFails);
        setTrackedRequest(null);
        if (nextFails >= MAX_FAILED_ATTEMPTS) {
          setLockoutUntil(Date.now() + LOCKOUT_SECONDS * 1000);
          setTrackingError(
            `تم تجاوز الحد المسموح للمحاولات الخاطئة. يرجى الانتظار ${LOCKOUT_SECONDS} ثانية.`
          );
        } else {
          setTrackingError(
            'لم يتم العثور على طلب بهذا الكود. تأكد من كتابة كود المتابعة الصحيح.'
          );
        }
        return;
      }

      setFailedAttempts(0);
      setLockoutUntil(null);
      setTrackingError(null);
      setTrackedRequest(found);
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleTrackingLookup = async (event: FormEvent) => {
    event.preventDefault();
    if (trackingLoading) return;
    await performTrackingLookup(trackingInput);
  };

  const handleGoToTrackingWithCode = async (code: string) => {
    const normalized = normalizeTrackingCode(code);
    setActiveTab('tracking');
    setTrackingInput(normalized);
    setTrackingError(null);
    await performTrackingLookup(normalized);
  };

  const cleanWhatsappDigits = settings.whatsappNumber.replace(/[^0-9]/g, '');
  const phoneNumbers = [
    settings.phoneNumber1,
    settings.phoneNumber2,
    settings.phoneNumber3,
  ]
    .map((num) => {
      const display = num.trim();
      const telHref = display.replace(/[^0-9+]/g, '');
      const digitCount = telHref.replace(/[^0-9]/g, '').length;
      return digitCount >= 5 ? { display, telHref } : null;
    })
    .filter((item): item is { display: string; telHref: string } =>
      Boolean(item)
    );
  const hasBoysGroup =
    Boolean(settings.boysGroupUrl.trim()) &&
    isValidGroupUrl(settings.boysGroupUrl);
  const hasGirlsGroup =
    Boolean(settings.girlsGroupUrl.trim()) &&
    isValidGroupUrl(settings.girlsGroupUrl);

  return (
    <div className="min-h-screen bg-[#FAF2DF] text-[#16241B] flex flex-col" dir="rtl">
      {/* Top Public Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#E5DEC9] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <DarLogo />

          {studentSession ? (
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3 py-1.5 text-xs">
                <GraduationCap className="h-4 w-4 text-[#07552F]" />
                <span className="font-extrabold text-[#16241B]">
                  {studentSession.studentName}
                </span>
                <span
                  dir="ltr"
                  className="font-mono font-bold text-[#967023] border-r border-[#E5DEC9] pr-2"
                >
                  {studentSession.studentCode}
                </span>
              </div>
              <button
                type="button"
                onClick={onStudentLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F1D5D5] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="h-4 w-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenStaffLogin}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="h-4 w-4 text-[#C69A42]" />
              <span>دخول</span>
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        {/* Logged-in Student Profile Banner */}
        {studentSession && (
          <section
            aria-label="بيانات الطالب المسجل"
            className="rounded-2xl border border-[#C69A42]/60 bg-white p-4 sm:p-5 shadow-xs"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F] text-white">
                  <GraduationCap className="h-5 w-5 text-[#C69A42]" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold text-[#07552F]">
                      أهلًا بك، {studentSession.studentName}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                        studentSession.enrollmentStatus === 'active'
                          ? 'bg-[#EAF4EE] text-[#07552F]'
                          : 'bg-[#FAF2DF] text-[#967023]'
                      }`}
                    >
                      {studentSession.enrollmentStatus === 'active'
                        ? 'طالب معتمد بالدار'
                        : 'بانتظار اعتماد الإدارة'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#5E6D63]">
                    احتفظ بكود الطالب الخاص بك لاستخدامه عند تسجيل الدخول ومتابعة
                    حضورك في أي وقت.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <div className="flex items-center gap-2 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3.5 py-2">
                  <span className="text-xs font-bold text-[#647167]">
                    كود الطالب:
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono text-sm sm:text-base font-extrabold tracking-wider text-[#07552F]"
                  >
                    {studentSession.studentCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyStudentCode}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors"
                    aria-label="نسخ كود الطالب"
                  >
                    {codeCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#07552F]" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#967023]" />
                        <span>نسخ</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Welcome Hero + Big Kid-Friendly 3-Tab Switcher */}
        <section className="rounded-2xl border border-[#E5DEC9] bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#967023]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>بوابة طلاب {settings.darName}</span>
              </div>
              <h1 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#07552F]">
                أهلًا بكم في موقع {settings.darName}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#5E6D63]">
                سجّل بالاسم فقط في المسابقات القرآنية، أو أرسل طلب تسميع وتابع
                حضورك وحالة طلبك بكودك الخاص.
              </p>
            </div>
          </div>

          {/* Child-friendly Big Mobile-First Navigation Buttons */}
          <div
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
            role="tablist"
            aria-label="خدمات الطلاب"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'competitions'}
              onClick={() => {
                setActiveTab('competitions');
                setSelectedCompetitionId(null);
                setCompSuccessResult(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-2xl px-3.5 py-3.5 text-xs sm:text-base font-extrabold transition-colors whitespace-nowrap ${
                activeTab === 'competitions'
                  ? 'bg-[#07552F] text-white shadow-sm'
                  : 'border border-[#E5DEC9] bg-[#FCF8EE] text-[#16241B] hover:bg-[#FAF2DF]'
              }`}
            >
              <Trophy
                className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${
                  activeTab === 'competitions'
                    ? 'text-[#C69A42]'
                    : 'text-[#07552F]'
                }`}
              />
              <span>المسابقات القرآنية</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'recitation'}
              onClick={() => {
                setActiveTab('recitation');
                setRecError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-2xl px-3.5 py-3.5 text-xs sm:text-base font-extrabold transition-colors whitespace-nowrap ${
                activeTab === 'recitation'
                  ? 'bg-[#07552F] text-white shadow-sm'
                  : 'border border-[#E5DEC9] bg-[#FCF8EE] text-[#16241B] hover:bg-[#FAF2DF]'
              }`}
            >
              <Mic
                className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${
                  activeTab === 'recitation'
                    ? 'text-[#C69A42]'
                    : 'text-[#07552F]'
                }`}
              />
              <span>طلب تسميع</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'attendance'}
              onClick={() => {
                setActiveTab('attendance');
                setAttError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-2xl px-3.5 py-3.5 text-xs sm:text-base font-extrabold transition-colors whitespace-nowrap ${
                activeTab === 'attendance'
                  ? 'bg-[#07552F] text-white shadow-sm'
                  : 'border border-[#E5DEC9] bg-[#FCF8EE] text-[#16241B] hover:bg-[#FAF2DF]'
              }`}
            >
              <CalendarCheck
                className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${
                  activeTab === 'attendance'
                    ? 'text-[#C69A42]'
                    : 'text-[#07552F]'
                }`}
              />
              <span>متابعة الحضور</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tracking'}
              onClick={() => setActiveTab('tracking')}
              className={`flex items-center justify-center gap-2 rounded-2xl px-3.5 py-3.5 text-xs sm:text-base font-extrabold transition-colors whitespace-nowrap ${
                activeTab === 'tracking'
                  ? 'bg-[#07552F] text-white shadow-sm'
                  : 'border border-[#E5DEC9] bg-[#FCF8EE] text-[#16241B] hover:bg-[#FAF2DF]'
              }`}
            >
              <Search
                className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${
                  activeTab === 'tracking'
                    ? 'text-[#C69A42]'
                    : 'text-[#07552F]'
                }`}
              />
              <span>متابعة الطلب</span>
            </button>
          </div>
        </section>

        {/* SECTION 1: COMPETITIONS */}
        {activeTab === 'competitions' && (
          <section aria-label="المسابقات القرآنية">
            {selectedCompetition ? (
              <div className="space-y-5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCompetitionId(null);
                    setCompSuccessResult(null);
                    setCompError(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#07552F] hover:bg-[#FCF8EE] transition-colors"
                >
                  <ArrowRight className="h-4 w-4" />
                  <span>العودة إلى قائمة المسابقات</span>
                </button>

                {compSuccessResult ? (
                  <TrackingCodeBanner
                    trackingCode={compSuccessResult.trackingCode}
                    requestSummary={compSuccessResult.summary}
                    title="تم تسجيلك وقبولك في المسابقة بنجاح!"
                    onTrackNow={handleGoToTrackingWithCode}
                    onResetForm={() => {
                      setCompSuccessResult(null);
                      setSelectedCompetitionId(null);
                    }}
                    resetLabel="العودة إلى المسابقات"
                  />
                ) : (
                  <div className="rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden">
                    <div className="relative h-48 sm:h-56 w-full bg-[#082E1B] overflow-hidden">
                      <img
                        src={
                          resolveCompetitionCover(selectedCompetition) ||
                          COMPETITION_COVER_OPTIONS[0].url
                        }
                        alt={selectedCompetition.title}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#052213]/95 via-[#052213]/45 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                        <p className="text-xs font-bold text-[#E6C77B]">
                          مسابقة شهر {selectedCompetition.month}
                        </p>
                        <h2 className="mt-1 text-lg sm:text-2xl font-extrabold text-white">
                          {selectedCompetition.title}
                        </h2>
                      </div>
                    </div>

                    <div className="p-5 sm:p-6 space-y-6">
                      <p className="text-sm text-[#34463A] leading-relaxed">
                        {selectedCompetition.description}
                      </p>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-2xl border border-[#EFE8D5] bg-[#FCF8EE] p-4 text-xs sm:text-sm">
                        <div className="flex items-center gap-2 text-[#34463A]">
                          <MapPin className="h-4 w-4 shrink-0 text-[#07552F]" />
                          <span>
                            <strong className="text-[#07552F]">المكان:</strong>{' '}
                            {selectedCompetition.location}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[#34463A] tabular-nums">
                          <Calendar className="h-4 w-4 shrink-0 text-[#967023]" />
                          <span>
                            <strong className="text-[#07552F]">
                              آخر موعد للتسجيل:
                            </strong>{' '}
                            {formatArabicDate(
                              selectedCompetition.registrationDeadline
                            )}
                          </span>
                        </div>

                        {selectedCompetition.boysContact &&
                          selectedCompetition.boysContact.trim() !== '' && (
                            <div className="flex items-center gap-2 text-[#34463A]">
                              <MessageCircle className="h-4 w-4 shrink-0 text-[#07552F]" />
                              <span>
                                <strong className="text-[#07552F]">
                                  تواصل البنين:
                                </strong>{' '}
                                <span dir="ltr" className="inline-block">
                                  {selectedCompetition.boysContact}
                                </span>
                              </span>
                            </div>
                          )}

                        {selectedCompetition.girlsContact &&
                          selectedCompetition.girlsContact.trim() !== '' && (
                            <div className="flex items-center gap-2 text-[#34463A]">
                              <MessageCircle className="h-4 w-4 shrink-0 text-[#967023]" />
                              <span>
                                <strong className="text-[#07552F]">
                                  تواصل البنات:
                                </strong>{' '}
                                <span dir="ltr" className="inline-block">
                                  {selectedCompetition.girlsContact}
                                </span>
                              </span>
                            </div>
                          )}
                      </div>

                      {getEffectiveCompetitionStatus(selectedCompetition) !==
                      'التسجيل مفتوح' ? (
                        <div className="rounded-2xl border border-[#EFE8D5] bg-[#FCF8EE] p-5 text-center space-y-1">
                          <p className="text-base font-extrabold text-[#967023]">
                            {getEffectiveCompetitionStatus(selectedCompetition)}
                          </p>
                          <p className="text-xs sm:text-sm text-[#5E6D63]">
                            عذرًا، لم يعد التسجيل متاحًا لهذه المسابقة حاليًا.
                          </p>
                        </div>
                      ) : (
                        <form
                          onSubmit={handleCompetitionSubmit}
                          className="space-y-5"
                          noValidate
                        >
                          {/* Step 1: Choose 1 Level */}
                          <div className="space-y-3">
                            <h3 className="text-sm sm:text-base font-extrabold text-[#07552F]">
                              1. اختر المستوى المناسب لك (مستوى واحد فقط):
                            </h3>

                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              {selectedCompetition.levels.map((level) => {
                                const isChosen = selectedLevelId === level.id;
                                return (
                                  <button
                                    key={level.id}
                                    type="button"
                                    onClick={() => setSelectedLevelId(level.id)}
                                    aria-pressed={isChosen}
                                    className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-right transition-colors ${
                                      isChosen
                                        ? 'border-[#07552F] bg-[#EAF4EE]/60 ring-2 ring-[#07552F]/15'
                                        : 'border-[#E5DEC9] bg-[#FCF8EE]/60 hover:bg-[#FAF2DF]/60'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <p className="text-sm font-extrabold text-[#07552F]">
                                        المستوى {level.name}
                                      </p>
                                      <p className="mt-1 text-xs sm:text-sm text-[#34463A]">
                                        {level.memorizationScope}
                                      </p>
                                      {level.conditions &&
                                        level.conditions.trim() !== '' && (
                                          <p className="mt-1.5 text-[11px] font-semibold text-[#967023]">
                                            الشروط: {level.conditions}
                                          </p>
                                        )}
                                    </div>
                                    <div
                                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                        isChosen
                                          ? 'border-[#07552F] bg-[#07552F] text-white'
                                          : 'border-[#C9BFA5] bg-white'
                                      }`}
                                    >
                                      {isChosen && (
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Step 2: Student Name */}
                          <div>
                            <label
                              htmlFor="public-comp-student-name"
                              className="block text-sm sm:text-base font-extrabold text-[#07552F] mb-2"
                            >
                              2. {studentSession ? 'اسم الطالب المسجل:' : 'اكتب اسمك الكامل:'}
                            </label>
                            <input
                              id="public-comp-student-name"
                              type="text"
                              readOnly={Boolean(studentSession)}
                              value={studentSession ? studentSession.studentName : compStudentName}
                              onChange={(e) => {
                                setCompStudentName(e.target.value);
                                if (compError) setCompError(null);
                              }}
                              placeholder="مثال: عبد الرحمن أحمد محمد"
                              className={`w-full rounded-xl border px-4 py-3 text-sm sm:text-base font-semibold focus:outline-none ${
                                studentSession
                                  ? 'border-[#E5DEC9] bg-[#FCF8EE] text-[#07552F]'
                                  : 'border-[#DDD3BA] bg-white text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:ring-2 focus:ring-[#07552F]/15'
                              }`}
                            />
                            {studentSession && (
                              <p className="mt-1.5 text-xs font-medium text-[#5E6D63]">
                                سيتم إرسال التسجيل باسمك وربطه تلقائيًا بحسابك ({studentSession.studentCode}).
                              </p>
                            )}
                          </div>

                          {selectedCompetition.note && (
                            <div className="flex items-start gap-2.5 rounded-xl border border-[#EFE8D5] bg-[#FCF8EE] p-3.5 text-xs sm:text-sm text-[#4B5B50]">
                              <Info className="h-4 w-4 shrink-0 text-[#967023] mt-0.5" />
                              <p className="leading-relaxed">
                                <strong className="text-[#07552F]">
                                  ملحوظة:
                                </strong>{' '}
                                {selectedCompetition.note}
                              </p>
                            </div>
                          )}

                          {compError && (
                            <div
                              role="alert"
                              className="flex items-start gap-2 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-xs sm:text-sm font-bold text-[#9B2C2C]"
                            >
                              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                              <span>{compError}</span>
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={compSubmitting}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-6 py-3.5 text-sm sm:text-base font-extrabold text-white hover:bg-[#053E22] disabled:opacity-60 transition-colors"
                          >
                            <Send className="h-4 w-4 text-[#C69A42]" />
                            <span>
                              {compSubmitting
                                ? 'جارٍ إرسال الطلب...'
                                : 'إرسال طلب التسجيل في المسابقة'}
                            </span>
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : competitions.length === 0 ? (
              <div className="rounded-2xl border border-[#E5DEC9] bg-white p-10 text-center text-sm font-bold text-[#647167]">
                لا توجد مسابقات متاحة حاليًا.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {competitions.map((comp, index) => {
                  const status = getEffectiveCompetitionStatus(comp);
                  const isOpen = status === 'التسجيل مفتوح';

                  return (
                    <article
                      key={comp.id}
                      className="group rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden flex flex-col hover:border-[#C69A42] transition-colors"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#082E1B]">
                        <img
                          src={resolveCompetitionCover(comp, index)}
                          alt={comp.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#052213]/92 via-[#052213]/35 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 p-4">
                          <p className="text-xs font-bold text-[#E6C77B]">
                            مسابقة شهر
                          </p>
                          <p className="mt-0.5 text-lg font-extrabold text-white">
                            {comp.month}
                          </p>
                        </div>
                      </div>

                      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <h2 className="text-base font-extrabold text-[#07552F] leading-snug">
                            {comp.title}
                          </h2>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span
                              className={`font-extrabold ${
                                isOpen ? 'text-[#07552F]' : 'text-[#967023]'
                              }`}
                            >
                              {status}
                            </span>
                            <span className="text-[#647167] font-semibold tabular-nums">
                              {comp.levels.length} مستويات
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenCompetition(comp)}
                          className="w-full rounded-xl bg-[#07552F] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors"
                        >
                          {isOpen ? 'عرض التفاصيل والتسجيل' : 'عرض التفاصيل'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* SECTION 2: RECITATION REQUEST */}
        {activeTab === 'recitation' && (
          <section aria-label="طلب تسميع">
            {recSuccessResult ? (
              <TrackingCodeBanner
                trackingCode={recSuccessResult.trackingCode}
                requestSummary={recSuccessResult.summary}
                onTrackNow={handleGoToTrackingWithCode}
                onResetForm={() => {
                  setRecSuccessResult(null);
                  setRecError(null);
                }}
                resetLabel="إرسال طلب تسميع آخر"
              />
            ) : (
              <div className="mx-auto max-w-xl rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden">
                <div className="px-5 py-5 sm:px-6 border-b border-[#EFE8D5] bg-[#FCF8EE] flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F] text-white">
                    <Mic className="h-5 w-5 text-[#C69A42]" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-[#07552F]">
                      طلب تسميع جديد
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5E6D63]">
                      اكتب اسمك فقط وأرسل الطلب ليظهر مباشرة عند الشيخ
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleRecitationSubmit}
                  className="p-5 sm:p-6 space-y-5"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="public-recitation-student-name"
                      className="block text-sm sm:text-base font-extrabold text-[#16241B] mb-2"
                    >
                      اسم الطالب
                    </label>
                    <input
                      id="public-recitation-student-name"
                      type="text"
                      readOnly={Boolean(studentSession)}
                      value={studentSession ? studentSession.studentName : recStudentName}
                      onChange={(e) => {
                        setRecStudentName(e.target.value);
                        if (recError) setRecError(null);
                      }}
                      placeholder="اكتب اسمك الكامل هنا..."
                      className={`w-full rounded-xl border px-4 py-3 text-sm sm:text-base font-semibold focus:outline-none ${
                        studentSession
                          ? 'border-[#E5DEC9] bg-[#FCF8EE] text-[#07552F]'
                          : 'border-[#DDD3BA] bg-white text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:ring-2 focus:ring-[#07552F]/15'
                      }`}
                    />
                    {studentSession && (
                      <p className="mt-1.5 text-xs font-medium text-[#5E6D63]">
                        مرتبط تلقائيًا بحساب الطالب ({studentSession.studentCode}).
                      </p>
                    )}
                  </div>

                  {recError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-xs sm:text-sm font-bold text-[#9B2C2C]"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{recError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={recSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-6 py-3.5 text-sm sm:text-base font-extrabold text-white hover:bg-[#053E22] disabled:opacity-60 transition-colors"
                  >
                    <Send className="h-4 w-4 text-[#C69A42]" />
                    <span>
                      {recSubmitting ? 'جارٍ الإرسال...' : 'إرسال طلب التسميع'}
                    </span>
                  </button>
                </form>
              </div>
            )}
          </section>
        )}

        {/* SECTION 3: STUDENT ATTENDANCE */}
        {activeTab === 'attendance' && (
          <section aria-label="متابعة الحضور">
            {studentSession ? (
              <StudentAttendancePanel
                studentCode={studentSession.studentCode}
                studentName={studentSession.studentName}
                onMissingAccount={onStudentLogout}
              />
            ) : (
              <div className="mx-auto max-w-xl rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden">
                <div className="px-5 py-5 sm:px-6 border-b border-[#EFE8D5] bg-[#FCF8EE] flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F] text-white">
                    <CalendarCheck className="h-5 w-5 text-[#C69A42]" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-[#07552F]">
                      متابعة الحضور والغياب
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5E6D63]">
                      أدخل كود الطالب الخاص بك لعرض بياناتك وسجل حضورك وغيابك
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleAttendanceTabCodeLogin}
                  className="p-5 sm:p-6 space-y-4"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="public-attendance-student-code"
                      className="block text-sm font-extrabold text-[#16241B] mb-2"
                    >
                      كود الطالب
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#967023]" />
                      <input
                        id="public-attendance-student-code"
                        type="text"
                        dir="ltr"
                        autoComplete="off"
                        value={attCodeInput}
                        onChange={(e) => {
                          setAttCodeInput(e.target.value);
                          if (attError) setAttError(null);
                        }}
                        placeholder="مثال: A1"
                        className="w-full rounded-xl border border-[#DDD3BA] bg-[#FCF8EE]/60 pr-10 pl-4 py-3 text-center text-base sm:text-lg font-mono font-extrabold tracking-widest text-[#07552F] placeholder:text-[#98A39B] placeholder:font-sans placeholder:tracking-normal focus:border-[#07552F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                      />
                    </div>
                  </div>

                  {attError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-xs sm:text-sm font-bold text-[#9B2C2C]"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{attError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={
                      attLoading ||
                      Boolean(attLockUntil && attLockSecondsLeft > 0)
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-6 py-3.5 text-sm sm:text-base font-extrabold text-white hover:bg-[#053E22] disabled:opacity-60 transition-colors"
                  >
                    <LogIn className="h-4 w-4 text-[#C69A42]" />
                    <span>
                      {attLoading
                        ? 'جارٍ التحقق...'
                        : attLockSecondsLeft > 0
                        ? `يرجى الانتظار (${attLockSecondsLeft} ث)`
                        : 'عرض سجل الحضور'}
                    </span>
                  </button>
                </form>
              </div>
            )}
          </section>
        )}

        {/* SECTION 4: TRACKING REQUESTS */}
        {activeTab === 'tracking' && (
          <section aria-label="متابعة الطلبات" className="space-y-5">
            <div className="mx-auto max-w-xl rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden">
              <div className="px-5 py-5 sm:px-6 border-b border-[#EFE8D5] bg-[#FCF8EE] flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F] text-white">
                  <Search className="h-5 w-5 text-[#C69A42]" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#07552F]">
                    متابعة حالة الطلب
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5E6D63]">
                    أدخل كود المتابعة الذي حصلت عليه بعد تقديم طلب التسميع أو
                    التسجيل في المسابقة
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleTrackingLookup}
                className="p-5 sm:p-6 space-y-4"
                noValidate
              >
                <div>
                  <label
                    htmlFor="public-tracking-code-input"
                    className="block text-sm font-extrabold text-[#16241B] mb-2"
                  >
                    كود المتابعة
                  </label>
                  <input
                    id="public-tracking-code-input"
                    type="text"
                    dir="ltr"
                    autoComplete="off"
                    value={trackingInput}
                    onChange={(e) => {
                      setTrackingInput(e.target.value);
                      if (trackingError) setTrackingError(null);
                    }}
                    placeholder="DAR-XXXX-XXXX"
                    className="w-full rounded-xl border border-[#DDD3BA] bg-[#FCF8EE]/60 px-4 py-3 text-center text-base sm:text-lg font-mono font-extrabold tracking-wider text-[#07552F] placeholder:text-[#98A39B] focus:border-[#07552F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                  />
                </div>

                {trackingError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-xs sm:text-sm font-bold text-[#9B2C2C]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{trackingError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    trackingLoading ||
                    Boolean(lockoutUntil && lockoutSecondsLeft > 0)
                  }
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-6 py-3.5 text-sm sm:text-base font-extrabold text-white hover:bg-[#053E22] disabled:opacity-60 transition-colors"
                >
                  <Search className="h-4 w-4 text-[#C69A42]" />
                  <span>
                    {trackingLoading
                      ? 'جارٍ البحث...'
                      : lockoutSecondsLeft > 0
                      ? `يرجى الانتظار (${lockoutSecondsLeft} ث)`
                      : 'عرض حالة الطلب'}
                  </span>
                </button>
              </form>
            </div>

            {trackedRequest && (
              <div className="mx-auto max-w-xl rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#07552F]">
                    تفاصيل الطلب
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      dir="ltr"
                      className="font-mono text-xs font-extrabold text-[#967023]"
                    >
                      {trackedRequest.trackingCode}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        performTrackingLookup(trackedRequest.trackingCode)
                      }
                      disabled={trackingLoading}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2 py-1 text-[11px] font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>تحديث</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-4 text-sm">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#EFE8D5] bg-[#FCF8EE]/60 p-3.5">
                      <p className="text-xs font-bold text-[#647167]">
                        نوع الطلب
                      </p>
                      <p className="mt-1 font-extrabold text-[#07552F]">
                        {trackedRequest.typeLabel}
                      </p>
                      {trackedRequest.detailLabel && (
                        <p className="mt-0.5 text-xs text-[#4B5B50]">
                          {trackedRequest.detailLabel}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl border border-[#EFE8D5] bg-[#FCF8EE]/60 p-3.5">
                      <p className="text-xs font-bold text-[#647167]">
                        تاريخ الطلب
                      </p>
                      <p className="mt-1 font-bold text-[#16241B] tabular-nums">
                        {formatArabicDate(trackedRequest.requestDate)}
                      </p>
                      <p className="mt-0.5 text-xs text-[#647167] tabular-nums">
                        {trackedRequest.requestDate}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#EFE8D5] bg-[#FCF8EE]/60 p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-[#647167]">
                        حالة الطلب الحالية
                      </p>
                      <p
                        className={`mt-1 text-base font-extrabold flex items-center gap-1.5 ${
                          trackedRequest.status === 'مقبول'
                            ? 'text-[#07552F]'
                            : trackedRequest.status === 'مرفوض'
                            ? 'text-[#9B2C2C]'
                            : 'text-[#967023]'
                        }`}
                      >
                        {trackedRequest.status === 'مقبول' ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : trackedRequest.status === 'مرفوض' ? (
                          <XCircle className="h-5 w-5" />
                        ) : (
                          <Clock className="h-5 w-5" />
                        )}
                        <span>
                          {trackedRequest.status === 'جديد'
                            ? 'قيد المراجعة (جديد)'
                            : trackedRequest.status}
                        </span>
                      </p>
                    </div>

                    <span className="text-xs font-bold text-[#5E6D63]">
                      الطالب: {trackedRequest.studentName}
                    </span>
                  </div>

                  <div className="rounded-xl border border-[#E5DEC9] bg-white p-4">
                    <p className="text-xs font-bold text-[#07552F]">
                      ملاحظة الشيخ
                    </p>
                    <p className="mt-1.5 text-sm text-[#16241B] leading-relaxed">
                      {trackedRequest.sheikhNote.trim()
                        ? trackedRequest.sheikhNote
                        : 'لا توجد ملاحظة من الشيخ حتى الآن.'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Helpful Dar Links Footer Card (synced from Settings) */}
        {(cleanWhatsappDigits ||
          phoneNumbers.length > 0 ||
          hasBoysGroup ||
          hasGirlsGroup) && (
          <section className="rounded-2xl border border-[#E5DEC9] bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-extrabold text-[#07552F]">
                  روابط {settings.darName}
                </p>
                <p className="text-xs text-[#647167]">
                  للتواصل المباشر أو الانضمام إلى جروبات الكتّاب
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {phoneNumbers.map((phone, idx) => (
                  <a
                    key={`${phone.telHref}-${idx}`}
                    href={`tel:${phone.telHref}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3.5 py-2 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap tabular-nums"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#C69A42]" />
                    <span dir="ltr">{phone.display}</span>
                  </a>
                ))}

                {hasBoysGroup && (
                  <a
                    href={settings.boysGroupUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3.5 py-2 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap"
                  >
                    <Users className="h-3.5 w-3.5 text-[#C69A42]" />
                    <span>جروب البنين</span>
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </a>
                )}

                {hasGirlsGroup && (
                  <a
                    href={settings.girlsGroupUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3.5 py-2 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap"
                  >
                    <Users className="h-3.5 w-3.5 text-[#C69A42]" />
                    <span>جروب البنات</span>
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </a>
                )}

                {cleanWhatsappDigits && (
                  <a
                    href={`https://wa.me/${cleanWhatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-[#C69A42]" />
                    <span>واتساب الدار</span>
                  </a>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
