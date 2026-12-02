import { useState, useMemo, useEffect } from 'react';
import {
  Trophy,
  Plus,
  Users,
  Calendar,
  MapPin,
  Search,
  X,
  RotateCcw,
  Pencil,
  Trash2,
  Lock,
  Unlock,
  Layers,
  ArrowRight,
  Eye,
  Info,
} from 'lucide-react';
import { Student } from '../../types/student';
import { RecitationRequestStatus } from '../../types/recitation';
import {
  CompetitionLevel,
  CompetitionRegistration,
  CompetitionStatus,
  QuranCompetition,
  getEffectiveCompetitionStatus,
  resolveCompetitionCover,
} from '../../types/competition';
import { formatArabicDate } from '../../types/attendance';
import {
  CompetitionFormModal,
  CompetitionFormPayload,
} from './CompetitionFormModal';
import { CompetitionLevelsModal } from './CompetitionLevelsModal';
import { CompetitionParticipantsModal } from './CompetitionParticipantsModal';
import { DeleteCompetitionModal } from './DeleteCompetitionModal';

type StatusFilterOption = 'الكل' | CompetitionStatus;

const STATUS_FILTERS: StatusFilterOption[] = [
  'الكل',
  'التسجيل مفتوح',
  'التسجيل مغلق',
  'انتهت المسابقة',
];

interface CoverVisualProps {
  src: string;
  month: string;
  title: string;
  aspectClass?: string;
}

function CompetitionCoverVisual({
  src,
  month,
  title,
  aspectClass = 'aspect-[4/3]',
}: CoverVisualProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#082E1B] ${aspectClass}`}
    >
      {!imgError ? (
        <img
          src={src}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#07552F] to-[#052917] p-6 text-center">
          <Trophy className="h-10 w-10 text-[#C69A42]" />
        </div>
      )}

      {/* Measured dark-green contrast scrim */}
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#052213]/92 via-[#052213]/35 to-transparent"
        aria-hidden="true"
      />

      {/* Month Name displayed prominently inside the cover image */}
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
        <p className="text-[11px] sm:text-xs font-bold text-[#E6C77B]">
          مسابقة شهر
        </p>
        <p className="mt-0.5 text-lg sm:text-xl font-extrabold text-white leading-tight drop-shadow-sm">
          {month}
        </p>
      </div>
    </div>
  );
}

interface CompetitionsPageProps {
  students: Student[];
  competitions: QuranCompetition[];
  registrations: CompetitionRegistration[];
  onCreateCompetition: (data: CompetitionFormPayload) => void;
  onUpdateCompetition: (
    competitionId: string,
    data: CompetitionFormPayload
  ) => void;
  onUpdateCompetitionLevels: (
    competitionId: string,
    levels: CompetitionLevel[]
  ) => void;
  onToggleRegistrationOpen: (competition: QuranCompetition) => void;
  onDeleteCompetition: (competitionId: string) => void;
  onUpdateRegistration: (
    registration: CompetitionRegistration,
    updates: { status?: RecitationRequestStatus; sheikhNote?: string }
  ) => void;
  onDeleteRegistration: (registration: CompetitionRegistration) => void;
  onOpenStudentDetails: (student: Student) => void;
}

export function CompetitionsPage({
  students,
  competitions,
  registrations,
  onCreateCompetition,
  onUpdateCompetition,
  onUpdateCompetitionLevels,
  onToggleRegistrationOpen,
  onDeleteCompetition,
  onUpdateRegistration,
  onDeleteRegistration,
  onOpenStudentDetails,
}: CompetitionsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('الكل');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCompetition, setEditingCompetition] =
    useState<QuranCompetition | null>(null);
  const [deletingCompetition, setDeletingCompetition] =
    useState<QuranCompetition | null>(null);
  const [participantsCompetitionId, setParticipantsCompetitionId] = useState<
    string | null
  >(null);
  const [levelsCompetitionId, setLevelsCompetitionId] = useState<string | null>(
    null
  );
  const [openedCompetitionId, setOpenedCompetitionId] = useState<string | null>(
    null
  );

  const participantsCompetition = useMemo(
    () =>
      competitions.find((c) => c.id === participantsCompetitionId) ?? null,
    [competitions, participantsCompetitionId]
  );

  const levelsCompetition = useMemo(
    () => competitions.find((c) => c.id === levelsCompetitionId) ?? null,
    [competitions, levelsCompetitionId]
  );

  const openedCompetition = useMemo(
    () => competitions.find((c) => c.id === openedCompetitionId) ?? null,
    [competitions, openedCompetitionId]
  );

  // Participant count map by competitionId
  const participantCountByComp = useMemo(() => {
    const counts: Record<string, number | undefined> = {};
    registrations.forEach((reg) => {
      counts[reg.competitionId] = (counts[reg.competitionId] ?? 0) + 1;
    });
    return counts;
  }, [registrations]);

  // Statistics for Sheikh Dashboard
  const stats = useMemo(() => {
    let openCount = 0;
    let closedOrEndedCount = 0;

    competitions.forEach((comp) => {
      if (getEffectiveCompetitionStatus(comp) === 'التسجيل مفتوح') {
        openCount += 1;
      } else {
        closedOrEndedCount += 1;
      }
    });

    return {
      totalCompetitions: competitions.length,
      openCount,
      closedOrEndedCount,
      totalRegistrations: registrations.length,
    };
  }, [competitions, registrations]);

  // Filtered competitions for Sheikh view
  const filteredCompetitions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return competitions.filter((comp) => {
      const effectiveStatus = getEffectiveCompetitionStatus(comp);
      const matchesSearch =
        query === '' ||
        comp.title.toLowerCase().includes(query) ||
        comp.month.toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === 'الكل' || effectiveStatus === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [competitions, searchQuery, statusFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'الكل';

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('الكل');
  };

  const handleOpenCreate = () => {
    setEditingCompetition(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (competition: QuranCompetition) => {
    setEditingCompetition(competition);
    setIsFormOpen(true);
  };

  const handleSaveCompetition = (data: CompetitionFormPayload) => {
    if (editingCompetition) {
      onUpdateCompetition(editingCompetition.id, data);
    } else {
      onCreateCompetition(data);
    }
    setIsFormOpen(false);
    setEditingCompetition(null);
  };

  const renderCompetitionStatusText = (status: CompetitionStatus) => {
    if (status === 'التسجيل مفتوح') {
      return <span className="font-extrabold text-[#07552F]">{status}</span>;
    }
    if (status === 'التسجيل مغلق') {
      return <span className="font-extrabold text-[#967023]">{status}</span>;
    }
    return <span className="font-extrabold text-[#647167]">{status}</span>;
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
            المسابقات الشهرية القرآنية
          </h2>
          <p className="mt-1 text-sm text-[#5E6D63]">
            إدارة المسابقات الشهرية ومستويات الحفظ والمشاركين.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07552F]"
        >
          <Plus className="h-4 w-4 text-[#C69A42]" />
          <span>إنشاء مسابقة</span>
        </button>
      </div>

      {openedCompetition ? (
        /* Competition Details View */
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setOpenedCompetitionId(null)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DDD3BA] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowRight className="h-4 w-4" />
              <span>العودة إلى المسابقات</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setParticipantsCompetitionId(openedCompetition.id)
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
              >
                <Users className="h-4 w-4 text-[#C69A42]" />
                <span>
                  عرض المشاركين (
                  {participantCountByComp[openedCompetition.id] ?? 0})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setLevelsCompetitionId(openedCompetition.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#07552F]/25 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
              >
                <Layers className="h-4 w-4 text-[#C69A42]" />
                <span>إدارة المستويات</span>
              </button>
            </div>
          </div>

          <section className="overflow-hidden rounded-2xl bg-white border border-[#E5DEC9]">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-5">
                <CompetitionCoverVisual
                  src={resolveCompetitionCover(openedCompetition)}
                  month={openedCompetition.month}
                  title={openedCompetition.title}
                  aspectClass="aspect-[4/3] lg:aspect-auto lg:h-full"
                />
              </div>

              <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFE8D5]">
                    <span className="text-xs font-bold text-[#967023]">
                      شهر: {openedCompetition.month}
                    </span>
                    <span className="text-xs sm:text-sm">
                      {renderCompetitionStatusText(
                        getEffectiveCompetitionStatus(openedCompetition)
                      )}
                    </span>
                  </div>

                  <h3 className="text-lg sm:text-xl font-extrabold text-[#07552F]">
                    {openedCompetition.title}
                  </h3>

                  <p className="text-sm leading-relaxed text-[#4B5B50]">
                    {openedCompetition.description}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-3 border-t border-[#EFE8D5] text-xs">
                  <div>
                    <span className="text-[#647167] font-medium block">
                      مكان المسابقة
                    </span>
                    <span className="mt-0.5 font-bold text-[#16241B] inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#C69A42] shrink-0" />
                      {openedCompetition.location}
                    </span>
                  </div>

                  <div>
                    <span className="text-[#647167] font-medium block">
                      آخر موعد للتسجيل
                    </span>
                    <span className="mt-0.5 font-bold text-[#16241B] inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-[#C69A42] shrink-0" />
                      {formatArabicDate(openedCompetition.registrationDeadline)} (
                      {openedCompetition.registrationDeadline})
                    </span>
                  </div>

                  {openedCompetition.boysContact &&
                    openedCompetition.boysContact.trim() !== '' && (
                      <div>
                        <span className="text-[#647167] font-medium block">
                          تواصل البنين
                        </span>
                        <span
                          dir="ltr"
                          className="mt-0.5 font-bold text-[#07552F] inline-block text-right break-all"
                        >
                          {openedCompetition.boysContact}
                        </span>
                      </div>
                    )}

                  {openedCompetition.girlsContact &&
                    openedCompetition.girlsContact.trim() !== '' && (
                      <div>
                        <span className="text-[#647167] font-medium block">
                          تواصل البنات
                        </span>
                        <span
                          dir="ltr"
                          className="mt-0.5 font-bold text-[#07552F] inline-block text-right break-all"
                        >
                          {openedCompetition.girlsContact}
                        </span>
                      </div>
                    )}
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h4 className="text-base sm:text-lg font-extrabold text-[#07552F]">
              مستويات المسابقة ({openedCompetition.levels.length})
            </h4>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {openedCompetition.levels.map((level) => (
                <article
                  key={level.id}
                  className="rounded-2xl bg-white border border-[#E5DEC9] p-5 space-y-3"
                >
                  <h5 className="text-base font-extrabold text-[#07552F] pb-2.5 border-b border-[#EFE8D5]">
                    المستوى {level.name}
                  </h5>
                  <div>
                    <p className="text-xs font-bold text-[#647167]">
                      نطاق الحفظ المطلوب
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-[#16241B]">
                      {level.memorizationScope}
                    </p>
                  </div>
                  {level.conditions && level.conditions.trim() !== '' && (
                    <div className="pt-2 border-t border-[#F2ECE0]">
                      <p className="text-xs font-bold text-[#967023]">
                        الشروط
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#4B5B50]">
                        {level.conditions}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>

          {openedCompetition.note && openedCompetition.note.trim() !== '' && (
            <section
              aria-label="ملحوظة المسابقة"
              className="rounded-2xl bg-[#FCF8EE] border border-[#C69A42]/45 p-5"
            >
              <div className="flex items-start gap-3">
                <Info className="h-5 w-5 text-[#967023] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="text-sm font-extrabold text-[#07552F]">
                    ملحوظة عامة للمسابقة
                  </h4>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#34463A]">
                    {openedCompetition.note}
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>
      ) : (
          <>
            {/* Sheikh KPI Stat Cards */}
            <section aria-label="إحصائيات المسابقات">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#55645A]">
                        إجمالي المسابقات
                      </h3>
                      <p className="mt-2 text-3xl font-extrabold text-[#16241B] tabular-nums">
                        {stats.totalCompetitions}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
                      <Trophy className="h-5 w-5" />
                    </div>
                  </div>
                </article>

                <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#55645A]">
                        التسجيل مفتوح
                      </h3>
                      <p className="mt-2 text-3xl font-extrabold text-[#07552F] tabular-nums">
                        {stats.openCount}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
                      <Unlock className="h-5 w-5" />
                    </div>
                  </div>
                </article>

                <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#55645A]">
                        مغلقة أو منتهية
                      </h3>
                      <p className="mt-2 text-3xl font-extrabold text-[#967023] tabular-nums">
                        {stats.closedOrEndedCount}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF2DF] border border-[#C69A42]/45 text-[#967023]">
                      <Lock className="h-5 w-5" />
                    </div>
                  </div>
                </article>

                <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#55645A]">
                        إجمالي المسجلين
                      </h3>
                      <p className="mt-2 text-3xl font-extrabold text-[#07552F] tabular-nums">
                        {stats.totalRegistrations}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
                      <Users className="h-5 w-5" />
                    </div>
                  </div>
                </article>
              </div>
            </section>

            {/* Search & Status Filters */}
            <section className="rounded-2xl bg-white border border-[#E5DEC9] p-4 sm:p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
                      placeholder="ابحث باسم المسابقة أو الشهر..."
                      aria-label="ابحث باسم المسابقة أو الشهر"
                      className="w-full rounded-xl border border-[#DDD3BA] bg-[#FCF8EE]/60 pe-10 ps-9 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] transition-colors focus:border-[#07552F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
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

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#55645A]">
                    الحالة:
                  </span>
                  <div
                    className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] p-1"
                    role="group"
                    aria-label="تصفية المسابقات حسب الحالة"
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
                              : 'text-[#4B5B50] hover:bg-white hover:text-[#07552F]'
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Monthly Competitions Product-Style Square Cards (Sheikh View) */}
            {filteredCompetitions.length === 0 ? (
              <section className="rounded-2xl bg-white border border-[#E5DEC9] px-6 py-16 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FAF2DF] border border-[#C69A42]/45 text-[#07552F]">
                  <Trophy className="h-6 w-6" />
                </div>
                <p className="mt-4 text-base font-bold text-[#16241B]">
                  {competitions.length === 0
                    ? 'لا توجد مسابقات شهرية مضافة حتى الآن.'
                    : 'لا توجد مسابقات مطابقة لبحثك.'}
                </p>
                {competitions.length === 0 && (
                  <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-4 w-4 text-[#C69A42]" />
                    <span>إنشاء مسابقة</span>
                  </button>
                )}
              </section>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filteredCompetitions.map((comp, idx) => {
                  const count = participantCountByComp[comp.id] ?? 0;
                  const effectiveStatus = getEffectiveCompetitionStatus(comp);
                  const isOpen = effectiveStatus === 'التسجيل مفتوح';

                  return (
                    <article
                      key={comp.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl bg-white border border-[#E5DEC9] transition-colors hover:border-[#C69A42]"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => setOpenedCompetitionId(comp.id)}
                          className="block w-full text-right focus-visible:outline-2 focus-visible:outline-[#07552F]"
                        >
                          <CompetitionCoverVisual
                            src={resolveCompetitionCover(comp, idx)}
                            month={comp.month}
                            title={comp.title}
                            aspectClass="aspect-[4/3]"
                          />
                        </button>

                        <div className="p-5 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#55645A] tabular-nums">
                            {renderCompetitionStatusText(effectiveStatus)}
                            <span aria-hidden="true">·</span>
                            <span>{comp.levels.length} مستويات</span>
                            <span aria-hidden="true">·</span>
                            <span>{count} مشاركين</span>
                          </div>

                          <h3 className="text-base font-extrabold text-[#16241B] leading-snug">
                            {comp.title}
                          </h3>

                          <p className="text-xs leading-relaxed text-[#55645A] line-clamp-2">
                            {comp.description}
                          </p>

                          <div className="pt-1 space-y-1 text-xs text-[#647167]">
                            <p className="truncate">
                              <span className="font-bold text-[#34463A]">
                                المكان:
                              </span>{' '}
                              {comp.location}
                            </p>
                            <p className="tabular-nums">
                              <span className="font-bold text-[#34463A]">
                                آخر موعد للتسجيل:
                              </span>{' '}
                              {comp.registrationDeadline}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="px-5 pb-5 pt-3 border-t border-[#EFE8D5] space-y-2.5">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setOpenedCompetitionId(comp.id)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#07552F] px-3 py-2 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#C69A42]" />
                            <span>عرض التفاصيل</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setParticipantsCompetitionId(comp.id)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#07552F]/25 bg-[#FCF8EE] px-3 py-2 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
                          >
                            <Users className="h-3.5 w-3.5 text-[#C69A42]" />
                            <span>المشاركون ({count})</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => setLevelsCompetitionId(comp.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
                          >
                            <Layers className="h-3.5 w-3.5 text-[#C69A42]" />
                            <span>المستويات</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleRegistrationOpen(comp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-[#FCF8EE] px-2.5 py-1.5 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
                          >
                            {isOpen ? (
                              <>
                                <Lock className="h-3.5 w-3.5 text-[#967023]" />
                                <span>إغلاق</span>
                              </>
                            ) : (
                              <>
                                <Unlock className="h-3.5 w-3.5 text-[#07552F]" />
                                <span>فتح</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEdit(comp)}
                            aria-label={`تعديل ${comp.title}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] hover:border-[#C69A42] transition-colors whitespace-nowrap shrink-0"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>تعديل</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingCompetition(comp)}
                            aria-label={`حذف ${comp.title}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#F1D5D5] bg-white px-2.5 py-1.5 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            </>
      )}

      {/* Create / Edit Competition Modal */}
      <CompetitionFormModal
        isOpen={isFormOpen}
        editingCompetition={editingCompetition}
        onClose={() => {
          setIsFormOpen(false);
          setEditingCompetition(null);
        }}
        onSave={handleSaveCompetition}
      />

      {/* Manage Levels Modal */}
      <CompetitionLevelsModal
        competition={levelsCompetition}
        onClose={() => setLevelsCompetitionId(null)}
        onSaveLevels={onUpdateCompetitionLevels}
      />

      {/* Participants Management Modal (Grouped by Level) */}
      <CompetitionParticipantsModal
        competition={participantsCompetition}
        registrations={registrations}
        students={students}
        onClose={() => setParticipantsCompetitionId(null)}
        onUpdateRegistration={onUpdateRegistration}
        onDeleteRegistration={onDeleteRegistration}
        onOpenStudentDetails={onOpenStudentDetails}
      />

      {/* Delete Confirmation Modal */}
      <DeleteCompetitionModal
        competition={deletingCompetition}
        onCancel={() => setDeletingCompetition(null)}
        onConfirm={() => {
          if (!deletingCompetition) return;
          if (openedCompetitionId === deletingCompetition.id) {
            setOpenedCompetitionId(null);
          }
          onDeleteCompetition(deletingCompetition.id);
          setDeletingCompetition(null);
        }}
      />
    </div>
  );
}
