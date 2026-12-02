import { useState } from 'react';
import { DailyAttendancePoint } from '../types/dashboard';

interface AttendanceSummaryProps {
  totalCount: number;
  presentCount: number;
  absentCount: number;
  rate: number;
  dateLabel: string;
  weeklyAttendance?: DailyAttendancePoint[];
}

export function AttendanceSummary({
  totalCount,
  presentCount,
  absentCount,
  rate,
  dateLabel,
  weeklyAttendance = [],
}: AttendanceSummaryProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const chartPoints = weeklyAttendance;

  const rawMax = Math.max(
    totalCount,
    ...chartPoints.map((w) => Math.max(w.present, w.absent)),
    4
  );
  const topTick = Math.ceil(rawMax / 4) * 4;
  const yTicks = [
    topTick,
    Math.round(topTick * 0.75),
    Math.round(topTick * 0.5),
    Math.round(topTick * 0.25),
    0,
  ];

  return (
    <section
      className="rounded-2xl bg-white border border-[#E5DEC9] p-5 sm:p-6 flex flex-col justify-between"
      aria-label="ملخص الحضور"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFE8D5]">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#07552F]">
            ملخص الحضور والغياب
          </h2>
          <p className="mt-0.5 text-xs text-[#647167]">
            {dateLabel} · إجمالي المقيدين{' '}
            <span className="tabular-nums font-semibold">{totalCount}</span>{' '}
            طالبًا
          </p>
        </div>

        {/* Clean unboxed legend */}
        <div className="flex items-center gap-4 text-xs font-semibold text-[#34463A]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm bg-[#07552F]"
              aria-hidden="true"
            />
            الحضور
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm bg-[#C69A42]"
              aria-hidden="true"
            />
            الغياب
          </span>
        </div>
      </div>

      {/* Key metrics strip (no nested bordered cards, separated by hairline dividers) */}
      <div className="grid grid-cols-3 divide-x divide-x-reverse divide-[#EFE8D5] py-4">
        <div className="ps-2 pe-3">
          <p className="text-xs font-medium text-[#647167]">الحاضرون اليوم</p>
          <p className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#07552F] tabular-nums">
            {presentCount}
          </p>
        </div>

        <div className="px-3 sm:px-5">
          <p className="text-xs font-medium text-[#647167]">الغائبون اليوم</p>
          <p className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#967023] tabular-nums">
            {absentCount}
          </p>
        </div>

        <div className="pe-2 ps-3 sm:ps-5">
          <p className="text-xs font-medium text-[#647167]">نسبة الحضور</p>
          <p className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#16241B] tabular-nums">
            {rate}%
          </p>
        </div>
      </div>

      {/* Attendance ratio bar */}
      <div className="pb-5">
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-[#FAF2DF] flex"
          role="progressbar"
          aria-valuenow={rate}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="نسبة حضور اليوم"
        >
          <div
            className="h-full bg-[#07552F] transition-all duration-300"
            style={{ width: `${rate}%` }}
          />
          <div
            className="h-full bg-[#C69A42]"
            style={{
              width: `${
                totalCount > 0
                  ? Math.min(100 - rate, Math.round((absentCount / totalCount) * 100))
                  : 0
              }%`,
            }}
          />
        </div>
      </div>

      {/* Simple Weekly Bar Chart */}
      <div className="pt-3 border-t border-[#EFE8D5]">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-bold text-[#34463A]">
            التوزيع الأسبوعي للحضور والغياب
          </p>
          <p className="text-xs text-[#647167] tabular-nums min-h-[1rem]">
            {hoveredIndex !== null && chartPoints[hoveredIndex]
              ? `${chartPoints[hoveredIndex].day}: حضور ${chartPoints[hoveredIndex].present} · غياب ${chartPoints[hoveredIndex].absent}`
              : 'مرر المؤشر على الأعمدة لعرض التفاصيل'}
          </p>
        </div>

        <div className="relative h-52 w-full">
          {/* Horizontal grid lines */}
          <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-7">
            {yTicks.map((tick, idx) => (
              <div key={`${tick}-${idx}`} className="flex items-center gap-2">
                <span className="w-7 text-[11px] text-[#7A877E] tabular-nums text-left">
                  {tick}
                </span>
                <div className="flex-1 border-b border-dashed border-[#EFE8D5]" />
              </div>
            ))}
          </div>

          {/* Bars */}
          <div className="relative z-10 flex h-full items-end justify-between gap-2 sm:gap-4 pe-1 ps-9 pb-7 pt-1">
            {chartPoints.map((point, index) => {
              const presentHeight =
                point.present > 0
                  ? Math.max(8, Math.round((point.present / topTick) * 100))
                  : 0;
              const absentHeight =
                point.absent > 0
                  ? Math.max(8, Math.round((point.absent / topTick) * 100))
                  : 0;
              const isHovered = hoveredIndex === index;

              return (
                <div
                  key={`${point.day}-${index}`}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onFocus={() => setHoveredIndex(index)}
                  onBlur={() => setHoveredIndex(null)}
                  tabIndex={0}
                  className="relative group flex flex-1 flex-col items-center h-full justify-end cursor-pointer focus-visible:outline-2 focus-visible:outline-[#07552F] rounded-lg"
                  aria-label={`${point.day}: حضور ${point.present}، غياب ${point.absent}`}
                >
                  <div className="flex w-full max-w-[44px] items-end justify-center gap-1 h-[152px]">
                    <div
                      className={`w-1/2 rounded-t-md transition-all duration-150 ${
                        isHovered ? 'bg-[#053E22]' : 'bg-[#07552F]'
                      }`}
                      style={{ height: `${presentHeight}%` }}
                    />
                    <div
                      className={`w-1/2 rounded-t-md transition-all duration-150 ${
                        isHovered ? 'bg-[#967023]' : 'bg-[#C69A42]'
                      }`}
                      style={{ height: `${absentHeight}%` }}
                    />
                  </div>
                  <span
                    className={`absolute -bottom-6 text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors ${
                      isHovered ? 'text-[#07552F]' : 'text-[#5E6D63]'
                    }`}
                  >
                    {point.day}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
