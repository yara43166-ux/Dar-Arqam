import { getTodayLocalISO } from './attendance';

export type CompetitionStatus =
  | 'التسجيل مفتوح'
  | 'التسجيل مغلق'
  | 'انتهت المسابقة';

export type LevelNumberLabel =
  | 'الأول'
  | 'الثاني'
  | 'الثالث'
  | 'الرابع'
  | 'الخامس';

export const LEVEL_NAME_OPTIONS: LevelNumberLabel[] = [
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
];

export interface CompetitionLevel {
  id: string;
  name: LevelNumberLabel;
  memorizationScope: string; // نطاق الحفظ المطلوب
  conditions?: string; // شروط المستوى
}

export interface CompetitionCoverOption {
  id: string;
  label: string;
  url: string;
}

export const COMPETITION_COVER_OPTIONS: CompetitionCoverOption[] = [
  {
    id: 'emerald',
    label: 'المصحف والرحل — الأخضر الملكي',
    url: '/src/assets/images/quran_comp_emerald_1795443277343.jpg',
  },
  {
    id: 'arch',
    label: 'قاعة المسجد والأقواس القرآنية',
    url: '/src/assets/images/quran_comp_arch_1795443278294.jpg',
  },
  {
    id: 'lantern',
    label: 'المصحف والفانوس الذهبي',
    url: '/src/assets/images/quran_comp_lantern_1795443278543.jpg',
  },
];

export interface QuranCompetition {
  id: string;
  title: string; // اسم المسابقة
  month: string; // الشهر
  description: string; // وصف المسابقة
  location: string; // مكان المسابقة
  registrationDeadline: string; // آخر موعد للتسجيل YYYY-MM-DD
  status: CompetitionStatus; // التسجيل مفتوح | التسجيل مغلق | انتهت المسابقة
  coverImage?: string; // صورة الغلاف للمسابقة
  note?: string; // ملحوظة عامة للمسابقة كلها
  boysContact?: string; // رابط أو رقم تواصل البنين
  girlsContact?: string; // رابط أو رقم تواصل البنات
  levels: CompetitionLevel[]; // مستويات المسابقة
  createdAt: string;
  updatedAt: string;
}

export function isCompetitionDeadlineReached(
  registrationDeadline: string,
  todayISO: string = getTodayLocalISO()
): boolean {
  if (!registrationDeadline) return false;
  return todayISO >= registrationDeadline;
}

export function getEffectiveCompetitionStatus(
  competition: Pick<QuranCompetition, 'status' | 'registrationDeadline'>,
  todayISO: string = getTodayLocalISO()
): CompetitionStatus {
  if (competition.status === 'انتهت المسابقة') {
    return 'انتهت المسابقة';
  }
  if (
    competition.status === 'التسجيل مفتوح' &&
    isCompetitionDeadlineReached(competition.registrationDeadline, todayISO)
  ) {
    return 'التسجيل مغلق';
  }
  return competition.status;
}

export function normalizeCompetitionDeadlines(
  competitions: QuranCompetition[],
  todayISO: string = getTodayLocalISO()
): { list: QuranCompetition[]; changed: boolean } {
  let changed = false;
  const list = competitions.map((comp) => {
    const effective = getEffectiveCompetitionStatus(comp, todayISO);
    if (effective !== comp.status) {
      changed = true;
      return {
        ...comp,
        status: effective,
        updatedAt: new Date().toISOString(),
      };
    }
    return comp;
  });
  return { list, changed };
}

export function resolveCompetitionCover(
  competition: Pick<QuranCompetition, 'id' | 'coverImage'>,
  fallbackIndex = 0
): string {
  if (competition.coverImage && competition.coverImage.trim() !== '') {
    return competition.coverImage;
  }
  const idx =
    Math.abs(
      competition.id
        .split('')
        .reduce((acc, ch) => acc + ch.charCodeAt(0), fallbackIndex)
    ) % COMPETITION_COVER_OPTIONS.length;
  return (
    COMPETITION_COVER_OPTIONS[idx]?.url ?? COMPETITION_COVER_OPTIONS[0].url
  );
}

export interface CompetitionRegistration {
  id: string;
  competitionId: string;
  competitionTitle?: string;
  levelId: string;
  levelName: LevelNumberLabel;
  studentId: string;
  studentName: string;
  registeredAt: string; // YYYY-MM-DD
  status: 'جديد' | 'مقبول' | 'مرفوض';
  sheikhNote?: string;
  trackingCode?: string;
  updatedAt?: string;
}
