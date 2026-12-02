import { useState, useMemo, useEffect } from 'react';
import { CheckCircle2, Search, Trash2, Users, X, XCircle } from 'lucide-react';
import { Student } from '../../types/student';
import { RecitationRequestStatus } from '../../types/recitation';
import {
  CompetitionRegistration,
  QuranCompetition,
} from '../../types/competition';
import { formatArabicDate } from '../../types/attendance';
import { StudentCodeBadge } from '../StudentCodeBadge';

type RegStatusFilter = 'الكل' | RecitationRequestStatus;

interface CompetitionParticipantsModalProps {
  competition: QuranCompetition | null;
  registrations: CompetitionRegistration[];
  students: Student[];
  onClose: () => void;
  onUpdateRegistration: (
    registration: CompetitionRegistration,
    updates: { status?: RecitationRequestStatus; sheikhNote?: string }
  ) => void;
  onDeleteRegistration: (registration: CompetitionRegistration) => void;
  onOpenStudentDetails: (student: Student) => void;
}

export function CompetitionParticipantsModal({
  competition,
  registrations,
  students,
  onClose,
  onUpdateRegistration,
  onDeleteRegistration,
  onOpenStudentDetails,
}: CompetitionParticipantsModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RegStatusFilter>('الكل');

  useEffect(() => {
    if (!competition) return;
    setSearchQuery('');
    setStatusFilter('الكل');
  }, [competition]);

  useEffect(() => {
    if (!competition) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [competition, onClose]);

  const totalParticipantsCount = useMemo(() => {
    if (!competition) return 0;
    return registrations.filter((r) => r.competitionId === competition.id)
      .length;
  }, [competition, registrations]);

  // Group registered students by competition level
  const groupedByLevel = useMemo(() => {
    if (!competition) return [];
    const compRegs = registrations.filter(
      (r) => r.competitionId === competition.id
    );
    const query = searchQuery.trim().toLowerCase();

    const mapped = compRegs
      .map((reg) => {
        const matchedStudent =
          students.find((s) => s.id === reg.studentId) ?? null;
        return {
          reg,
          displayName: matchedStudent ? matchedStudent.name : reg.studentName,
          matchedStudent,
        };
      })
      .filter((item) => {
        const matchesStatus =
          statusFilter === 'الكل' || item.reg.status === statusFilter;
        const matchesQuery =
          query === '' ||
          item.displayName.toLowerCase().includes(query) ||
          (item.matchedStudent?.studentCode ?? '').toLowerCase().includes(query) ||
          (item.reg.trackingCode ?? '').toLowerCase().includes(query);
        return matchesStatus && matchesQuery;
      });

    const groups = competition.levels.map((level) => ({
      levelId: level.id,
      levelLabel: `المستوى ${level.name}`,
      memorizationScope: level.memorizationScope,
      items: mapped.filter(
        (m) => m.reg.levelId === level.id || m.reg.levelName === level.name
      ),
    }));

    // Any registrations whose level was later removed
    const knownLevelIds = new Set(competition.levels.map((l) => l.id));
    const knownLevelNames = new Set(competition.levels.map((l) => l.name));
    const orphanItems = mapped.filter(
      (m) =>
        !knownLevelIds.has(m.reg.levelId) &&
        !knownLevelNames.has(m.reg.levelName)
    );

    if (orphanItems.length > 0) {
      groups.push({
        levelId: 'other',
        levelLabel: 'مستويات أخرى',
        memorizationScope: '',
        items: orphanItems,
      });
    }

    return groups.filter((g) => g.items.length > 0);
  }, [competition, registrations, students, searchQuery, statusFilter]);

  if (!competition) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="competition-participants-title"
    >
      <div
        className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
        onClick={onClose}
      />

      <div className="relative z-10 flex w-full max-w-2xl max-h-[90vh] flex-col rounded-2xl bg-white border border-[#E5DEC9] shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/10 text-[#07552F]">
              <Users className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="competition-participants-title"
                className="text-base sm:text-lg font-extrabold text-[#07552F] truncate"
              >
                المشاركون في المسابقة حسب المستوى
              </h2>
              <p className="text-xs text-[#5E6D63] truncate">
                {competition.title} <span aria-hidden="true">·</span>{' '}
                <span className="font-bold text-[#967023] tabular-nums">
                  إجمالي المسجلين: {totalParticipantsCount}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#5E6D63] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors focus-visible:outline-2 focus-visible:outline-[#07552F]"
            aria-label="إغلاق النافذة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search & Status Filter Bar */}
        <div className="px-6 py-3.5 border-b border-[#EFE8D5] bg-white shrink-0 space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647167]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم الطالب أو كود المتابعة..."
              aria-label="ابحث باسم الطالب أو كود المتابعة"
              className="w-full rounded-xl border border-[#DDD3BA] bg-[#FCF8EE]/60 pe-10 ps-9 py-2 text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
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

          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] p-1">
            {(['الكل', 'جديد', 'مقبول', 'مرفوض'] as RegStatusFilter[]).map(
              (st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#07552F] text-white'
                        : 'text-[#4B5B50] hover:bg-white hover:text-[#07552F]'
                    }`}
                  >
                    {st}
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* Grouped Participants List by Level */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {totalParticipantsCount === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCF8EE] border border-[#E5DEC9] text-[#647167]">
                <Users className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-bold text-[#34463A]">
                لا يوجد طلاب مسجلون في هذه المسابقة حتى الآن.
              </p>
            </div>
          ) : groupedByLevel.length === 0 ? (
            <p className="py-8 text-center text-sm font-bold text-[#5E6D63]">
              لا توجد نتائج مطابقة لبحثك.
            </p>
          ) : (
            groupedByLevel.map((group) => (
              <section key={group.levelId} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EFE8D5]">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#07552F]">
                      {group.levelLabel}
                    </h3>
                    {group.memorizationScope && (
                      <p className="text-xs text-[#647167]">
                        {group.memorizationScope}
                      </p>
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#967023] tabular-nums">
                    {group.items.length} مسجلين
                  </span>
                </div>

                <div className="divide-y divide-[#F2ECE0]">
                  {group.items.map(({ reg, displayName, matchedStudent }) => (
                    <div
                      key={reg.id}
                      className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          {matchedStudent ? (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenStudentDetails(matchedStudent)
                              }
                              className="font-extrabold text-[#16241B] hover:text-[#07552F] hover:underline underline-offset-4 transition-colors"
                            >
                              {displayName}
                            </button>
                          ) : (
                            <span className="font-extrabold text-[#16241B]">
                              {displayName}
                            </span>
                          )}

                          <StudentCodeBadge code={matchedStudent?.studentCode} />

                          <span className="text-[#8A978E]" aria-hidden="true">
                            ·
                          </span>

                          <span
                            className={`text-xs font-extrabold ${
                              reg.status === 'مقبول'
                                ? 'text-[#07552F]'
                                : reg.status === 'مرفوض'
                                ? 'text-[#9B2C2C]'
                                : 'text-[#967023]'
                            }`}
                          >
                            {reg.status}
                          </span>

                          {reg.trackingCode && (
                            <>
                              <span className="text-[#8A978E]" aria-hidden="true">
                                ·
                              </span>
                              <span
                                dir="ltr"
                                className="font-mono text-xs font-bold text-[#647167]"
                              >
                                {reg.trackingCode}
                              </span>
                            </>
                          )}
                        </div>

                        <p className="mt-0.5 text-xs text-[#647167] tabular-nums">
                          تاريخ التسجيل: {formatArabicDate(reg.registeredAt)} (
                          {reg.registeredAt})
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end sm:self-auto">
                        {reg.status !== 'مقبول' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateRegistration(reg, { status: 'مقبول' })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#07552F] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                            <span>قبول</span>
                          </button>
                        )}

                        {reg.status !== 'مرفوض' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateRegistration(reg, { status: 'مرفوض' })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#F1D5D5] bg-white px-2.5 py-1.5 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors whitespace-nowrap shrink-0"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>رفض</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onDeleteRegistration(reg)}
                          aria-label={`حذف تسجيل ${displayName}`}
                          title="حذف التسجيل"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#5E6D63] hover:bg-[#FDF2F2] hover:border-[#F1D5D5] hover:text-[#9B2C2C] transition-colors whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-[#EFE8D5] bg-[#FCF8EE] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-sm font-bold text-[#34463A] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
