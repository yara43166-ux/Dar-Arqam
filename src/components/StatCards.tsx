import { Users, UserCheck, UserX, BookOpen } from 'lucide-react';
import { StatMetric } from '../types/dashboard';

const ICON_MAP = {
  users: Users,
  userCheck: UserCheck,
  userX: UserX,
  bookOpen: BookOpen,
};

function StatCard({ stat }: { stat: StatMetric }) {
  const Icon = ICON_MAP[stat.iconName];
  const isGold = stat.tone === 'gold';

  return (
    <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#55645A]">{stat.title}</h2>
          <p className="mt-2 text-3xl font-extrabold text-[#16241B] tabular-nums tracking-tight">
            {stat.value}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
            isGold
              ? 'bg-[#FAF2DF] border-[#C69A42]/45 text-[#967023]'
              : 'bg-[#07552F]/8 border-[#07552F]/15 text-[#07552F]'
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <p className="mt-3 pt-3 border-t border-[#F2ECE0] text-xs font-medium text-[#647167]">
        {stat.context}
      </p>
    </article>
  );
}

interface StatCardsProps {
  totalStudents: number;
  monthlyCount: number;
  perSessionCount: number;
  specialCaseCount?: number;
  todayPresentCount: number;
  todayAbsentCount: number;
  attendanceRate: number;
  newRecitationsCount: number;
  totalRecitationsCount: number;
}

export function StatCards({
  totalStudents,
  monthlyCount,
  perSessionCount,
  specialCaseCount = 0,
  todayPresentCount,
  todayAbsentCount,
  attendanceRate,
  newRecitationsCount,
  totalRecitationsCount,
}: StatCardsProps) {
  const unrecordedCount = Math.max(
    0,
    totalStudents - todayPresentCount - todayAbsentCount
  );

  const liveStats: StatMetric[] = [
    {
      id: 'total-students',
      title: 'إجمالي الطلاب',
      value: String(totalStudents),
      context:
        specialCaseCount > 0
          ? `${monthlyCount} شهري · ${perSessionCount} بالحصة · ${specialCaseCount} حالة خاصة`
          : `${monthlyCount} شهري · ${perSessionCount} بالحصة`,
      iconName: 'users',
      tone: 'green',
    },
    {
      id: 'today-present',
      title: 'حضور اليوم',
      value: String(todayPresentCount),
      context: `بنسبة التزام ${attendanceRate}% من الإجمالي`,
      iconName: 'userCheck',
      tone: 'green',
    },
    {
      id: 'today-absent',
      title: 'غياب اليوم',
      value: String(todayAbsentCount),
      context:
        unrecordedCount > 0
          ? `${unrecordedCount} طالبًا لم يُسجّل اليوم بعد`
          : 'تم استكمال تحضير جميع الطلاب اليوم',
      iconName: 'userX',
      tone: 'gold',
    },
    {
      id: 'due-lessons',
      title: 'طلبات التسميع الجديدة',
      value: String(newRecitationsCount),
      context: `من إجمالي ${totalRecitationsCount} طلبات تسميع`,
      iconName: 'bookOpen',
      tone: 'gold',
    },
  ];

  return (
    <section aria-label="الإحصائيات الرئيسية">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {liveStats.map((stat) => (
          <StatCard key={stat.id} stat={stat} />
        ))}
      </div>
    </section>
  );
}
