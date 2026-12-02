import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  CreditCard,
  AlertTriangle,
  Mic,
  Trophy,
  Wallet,
  UserCog,
  Settings,
  X,
} from 'lucide-react';
import { DarLogo } from './DarLogo';
import { UserRole, canAccessPage } from '../types/user';
import { useDarSettings } from '../context/SettingsContext';

export interface NavItem {
  id: string;
  label: string;
  icon: typeof LayoutDashboard;
}

export const SIDEBAR_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
  { id: 'students', label: 'إدارة الطلاب', icon: Users },
  { id: 'attendance', label: 'الحضور والغياب', icon: CalendarCheck },
  { id: 'payments', label: 'الاشتراكات والمدفوعات', icon: CreditCard },
  { id: 'alerts', label: 'الإنذارات', icon: AlertTriangle },
  { id: 'recitations', label: 'طلبات التسميع', icon: Mic },
  { id: 'competitions', label: 'المسابقات القرآنية', icon: Trophy },
  { id: 'treasury', label: 'الخزنة', icon: Wallet },
  { id: 'users', label: 'إدارة المشرفين', icon: UserCog },
  { id: 'settings', label: 'الإعدادات', icon: Settings },
];

interface SidebarProps {
  activeId: string;
  userRole: UserRole;
  alertsCount?: number;
  pendingStudentsCount?: number;
  pendingUsersCount?: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectItem: (item: NavItem) => void;
}

export function Sidebar({
  activeId,
  userRole,
  alertsCount = 0,
  pendingStudentsCount = 0,
  pendingUsersCount = 0,
  isOpenMobile,
  onCloseMobile,
  onSelectItem,
}: SidebarProps) {
  const { settings } = useDarSettings();
  const visibleItems = SIDEBAR_ITEMS.filter((item) =>
    canAccessPage(userRole, item.id)
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-l border-[#E5DEC9]">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-[#EFE8D5]">
        <DarLogo />
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-[#4B5B50] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors focus-visible:outline-2 focus-visible:outline-[#07552F]"
          aria-label="إغلاق القائمة الجانبية"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation items */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="القائمة الرئيسية">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeId;
          const showAlertsBadge = item.id === 'alerts' && alertsCount > 0;
          const showPendingStudentsBadge =
            item.id === 'students' &&
            userRole === 'admin' &&
            pendingStudentsCount > 0;
          const showPendingUsersBadge =
            item.id === 'users' &&
            userRole === 'admin' &&
            pendingUsersCount > 0;
          const amberBadgeCount = showPendingStudentsBadge
            ? pendingStudentsCount
            : showPendingUsersBadge
            ? pendingUsersCount
            : 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem(item)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#07552F] ${
                isActive
                  ? 'bg-[#07552F] text-white'
                  : 'text-[#34463A] hover:bg-[#FAF2DF]/75 hover:text-[#07552F]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                    isActive
                      ? 'text-[#C69A42]'
                      : item.id === 'alerts' && alertsCount > 0
                      ? 'text-[#9B2C2C]'
                      : 'text-[#6A786E] group-hover:text-[#07552F]'
                  }`}
                />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </span>

              {showAlertsBadge && (
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1.5 text-[11px] font-extrabold tabular-nums ${
                    isActive
                      ? 'bg-[#C69A42] text-white'
                      : 'bg-[#FDF2F2] text-[#9B2C2C] border border-[#F1D5D5]'
                  }`}
                >
                  {alertsCount}
                </span>
              )}

              {amberBadgeCount > 0 && (
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1.5 text-[11px] font-extrabold tabular-nums ${
                    isActive
                      ? 'bg-[#C69A42] text-white'
                      : 'bg-[#FAF2DF] text-[#967023] border border-[#C69A42]/50'
                  }`}
                >
                  {amberBadgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Supervisor attribution footer */}
      <div className="px-5 py-4 border-t border-[#EFE8D5] bg-[#FCF8EE]">
        <p className="text-xs font-semibold text-[#07552F]">إشراف عام</p>
        <p className="mt-0.5 text-xs text-[#647167]">
          الشيخ محمد فتحي · {settings.darName}
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed right sidebar (RTL) */}
      <aside className="hidden lg:block lg:w-[264px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="القائمة الجانبية">
          <div
            className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="fixed inset-y-0 right-0 w-[276px] max-w-[85vw] shadow-xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
