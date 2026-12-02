import { useState, useRef, useEffect } from 'react';
import { Bell, ChevronDown, LogOut, Menu, User, ShieldCheck } from 'lucide-react';
import { UnpaidSessionsAlert } from '../types/attendance';
import { Student } from '../types/student';
import { AuthSession, ROLE_PERMISSIONS } from '../types/user';
import { DarLogo } from './DarLogo';
import { StudentCodeBadge } from './StudentCodeBadge';

interface HeaderProps {
  currentUser: AuthSession;
  pageTitle: string;
  unpaidAlerts: UnpaidSessionsAlert[];
  newRecitationsCount?: number;
  onOpenStudentDetails: (student: Student) => void;
  onOpenMobileSidebar: () => void;
  onActionNotice: (message: string) => void;
  onLogout: () => void;
}

export function Header({
  currentUser,
  pageTitle,
  unpaidAlerts,
  newRecitationsCount = 0,
  onOpenStudentDetails,
  onOpenMobileSidebar,
  onActionNotice,
  onLogout,
}: HeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const permissions = ROLE_PERMISSIONS[currentUser.role];
  const hasRecitationBellAlert =
    permissions.canViewAdminAlerts && newRecitationsCount > 0;
  const totalAlertsCount =
    unpaidAlerts.length + (hasRecitationBellAlert ? 1 : 0);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E5DEC9]">
      <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Right side (RTL start): Mobile menu button + Page title & welcome */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5DEC9] bg-[#FAF2DF]/60 text-[#07552F] hover:bg-[#FAF2DF] transition-colors focus-visible:outline-2 focus-visible:outline-[#07552F]"
            aria-label="فتح القائمة الجانبية"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="lg:hidden shrink-0">
            <DarLogo compact />
          </div>

          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-[#07552F] leading-tight truncate">
              {pageTitle}
            </h1>
            <p className="text-xs sm:text-sm text-[#5E6D63] truncate">
              مرحبًا بك، {currentUser.fullName} · {permissions.label}
            </p>
          </div>
        </div>

        {/* Left side (RTL end): Notifications + Account dropdown */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {permissions.canViewUnpaidAlertsBell && (
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-expanded={notifOpen}
                aria-label="الإشعارات"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] text-[#07552F] hover:bg-[#FAF2DF] transition-colors focus-visible:outline-2 focus-visible:outline-[#07552F]"
              >
                <Bell className="h-[18px] w-[18px]" />
                <span className="sr-only">يوجد {totalAlertsCount} تنبيهات</span>
                {totalAlertsCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -left-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C69A42] px-1 text-[10px] font-bold text-white tabular-nums"
                  >
                    {totalAlertsCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  className="absolute left-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E5DEC9] bg-white shadow-lg overflow-hidden"
                  role="region"
                  aria-label="قائمة التنبيهات"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#EFE8D5] bg-[#FCF8EE]">
                    <span className="text-sm font-bold text-[#07552F]">
                      التنبيهات الأخيرة
                    </span>
                    <span className="text-xs font-medium text-[#967023] tabular-nums">
                      {totalAlertsCount}{' '}
                      {totalAlertsCount === 1 ? 'تنبيه' : 'تنبيهات'}
                    </span>
                  </div>
                  <div className="divide-y divide-[#F2ECE0]">
                    {totalAlertsCount === 0 ? (
                      <div className="px-4 py-5 text-center text-xs font-semibold text-[#647167]">
                        لا توجد إنذارات أو تنبيهات حاليًا.
                      </div>
                    ) : (
                      <>
                        {unpaidAlerts.map((alert) => (
                          <button
                            key={`hdr-unpaid-${alert.student.id}`}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              onOpenStudentDetails(alert.student);
                            }}
                            className="block w-full px-4 py-3 text-right hover:bg-[#FAF2DF]/50 transition-colors"
                          >
                            <p className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#9B2C2C]">
                              <span>حصص غير مدفوعة · {alert.student.name}</span>
                              <StudentCodeBadge code={alert.student.studentCode} />
                            </p>
                            <p className="mt-0.5 text-sm font-bold text-[#16241B]">
                              {alert.message}
                            </p>
                          </button>
                        ))}

                        {hasRecitationBellAlert && (
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              onActionNotice(
                                `يوجد ${newRecitationsCount} ${
                                  newRecitationsCount === 1
                                    ? 'طلب تسميع جديد'
                                    : 'طلبات تسميع جديدة'
                                } بانتظار المراجعة`
                              );
                            }}
                            className="block w-full px-4 py-3 text-right hover:bg-[#FAF2DF]/50 transition-colors"
                          >
                            <p className="text-xs font-semibold text-[#967023]">
                              طلبات التسميع
                            </p>
                            <p className="mt-0.5 text-sm font-bold text-[#16241B]">
                              طلبات تسميع جديدة بانتظار المراجعة
                            </p>
                            <p className="mt-0.5 text-xs text-[#5E6D63] line-clamp-2">
                              يوجد {newRecitationsCount}{' '}
                              {newRecitationsCount === 1
                                ? 'طلب تسميع جديد'
                                : 'طلبات تسميع جديدة'}{' '}
                              مرفوعة من الطلاب لمراجعة المواعيد
                            </p>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* User Profile & Logout menu */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-expanded={profileOpen}
              className="flex items-center gap-2.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] py-1.5 pe-3 ps-2 hover:bg-[#FAF2DF] transition-colors focus-visible:outline-2 focus-visible:outline-[#07552F]"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#07552F] text-white border border-[#C69A42]/60">
                <User className="h-4 w-4 text-[#FAF2DF]" />
              </div>
              <div className="hidden sm:block text-right">
                <p className="text-xs font-bold text-[#16241B] leading-tight whitespace-nowrap">
                  {currentUser.fullName}
                </p>
                <p className="text-[11px] text-[#647167] leading-tight whitespace-nowrap">
                  {permissions.shortRoleLabel}
                </p>
              </div>
              <ChevronDown className="h-4 w-4 text-[#647167] shrink-0" />
            </button>

            {profileOpen && (
              <div
                className="absolute left-0 mt-2 w-60 rounded-2xl border border-[#E5DEC9] bg-white shadow-lg overflow-hidden"
                role="menu"
              >
                <div className="px-4 py-3 border-b border-[#EFE8D5] bg-[#FCF8EE]">
                  <p className="text-sm font-bold text-[#07552F]">
                    {currentUser.fullName}
                  </p>
                  <p className="text-xs text-[#647167] mt-0.5">
                    {permissions.label} ·{' '}
                    <span className="font-mono" dir="ltr">
                      {currentUser.username}
                    </span>
                  </p>
                </div>

                <div className="p-1.5 space-y-0.5">
                  <div className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#2A3A2F] bg-[#FCF8EE]/60">
                    <ShieldCheck className="h-4 w-4 text-[#07552F] shrink-0" />
                    <span>
                      {currentUser.role === 'admin'
                        ? 'صلاحية كاملة لجميع الأقسام'
                        : 'إدارة الطلاب والحضور والدفع والإنذارات'}
                    </span>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
