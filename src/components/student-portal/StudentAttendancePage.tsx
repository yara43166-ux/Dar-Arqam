import { LogOut } from 'lucide-react';
import { DarLogo } from '../DarLogo';
import { StudentAttendanceSession } from '../../types/student';
import { StudentAttendancePanel } from './StudentAttendancePanel';

interface StudentAttendancePageProps {
  session: StudentAttendanceSession;
  onLogout: () => void;
}

export function StudentAttendancePage({
  session,
  onLogout,
}: StudentAttendancePageProps) {
  return (
    <div
      className="min-h-screen bg-[#FAF2DF] text-[#16241B] flex flex-col"
      dir="rtl"
    >
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#E5DEC9] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <DarLogo />

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#F1D5D5] bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#9B2C2C]"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <StudentAttendancePanel
          studentCode={session.studentCode}
          studentName={session.studentName}
          onMissingAccount={onLogout}
        />
      </main>
    </div>
  );
}
