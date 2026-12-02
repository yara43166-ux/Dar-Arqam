import {
  AlertTriangle,
  CalendarCheck,
  CreditCard,
  Users,
} from 'lucide-react';

export type StaffSectionId = 'students' | 'attendance' | 'payments' | 'alerts';

interface StaffQuickNavProps {
  activeSection: StaffSectionId;
  alertsCount: number;
  onSelectSection: (section: StaffSectionId) => void;
}

const STAFF_TABS: Array<{
  id: StaffSectionId;
  label: string;
  icon: typeof Users;
}> = [
  { id: 'students', label: 'إدارة الطلاب', icon: Users },
  { id: 'attendance', label: 'الحضور والغياب', icon: CalendarCheck },
  { id: 'payments', label: 'الاشتراكات والمدفوعات', icon: CreditCard },
  { id: 'alerts', label: 'الإنذارات', icon: AlertTriangle },
];

export function StaffQuickNav({
  activeSection,
  alertsCount,
  onSelectSection,
}: StaffQuickNavProps) {
  return (
    <nav
      aria-label="أقسام لوحة تسجيل الحضور"
      className="rounded-2xl border border-[#E5DEC9] bg-white p-2 sm:p-2.5"
    >
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {STAFF_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          const isAlertsTab = tab.id === 'alerts';

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectSection(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F] ${
                active
                  ? 'bg-[#07552F] text-white'
                  : 'bg-[#FCF8EE] text-[#34463A] border border-[#EFE8D5] hover:bg-[#FAF2DF] hover:text-[#07552F]'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active
                    ? 'text-[#C69A42]'
                    : isAlertsTab && alertsCount > 0
                    ? 'text-[#9B2C2C]'
                    : 'text-[#07552F]'
                }`}
              />
              <span>{tab.label}</span>
              {isAlertsTab && alertsCount > 0 && (
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1.5 text-[11px] font-extrabold tabular-nums ${
                    active
                      ? 'bg-[#C69A42] text-white'
                      : 'bg-[#FDF2F2] text-[#9B2C2C] border border-[#F1D5D5]'
                  }`}
                >
                  {alertsCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
