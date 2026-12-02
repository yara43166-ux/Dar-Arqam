import {
  UserPlus,
  ClipboardCheck,
  CreditCard,
  Award,
  BookCheck,
} from 'lucide-react';
import { QUICK_ACTIONS, QuickActionItem } from '../types/dashboard';

const ACTION_ICONS = {
  userPlus: UserPlus,
  clipboardCheck: ClipboardCheck,
  creditCard: CreditCard,
  award: Award,
  bookCheck: BookCheck,
};

interface QuickActionsProps {
  newRecitationsCount?: number;
  onTriggerAction: (action: QuickActionItem) => void;
}

export function QuickActions({
  newRecitationsCount = 0,
  onTriggerAction,
}: QuickActionsProps) {
  return (
    <section
      className="rounded-2xl bg-white border border-[#E5DEC9] p-5 sm:p-6"
      aria-label="الإجراءات السريعة"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#EFE8D5]">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#07552F]">
            الإجراءات السريعة
          </h2>
          <p className="mt-0.5 text-xs text-[#647167]">
            اختصارات الوصول المباشر للمهام الإدارية اليومية
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {QUICK_ACTIONS.map((action) => {
          const Icon = ACTION_ICONS[action.iconName];
          const dynamicSublabel =
            action.id === 'review-recitations'
              ? newRecitationsCount > 0
                ? `${newRecitationsCount} طلبات جديدة`
                : 'لا توجد طلبات جديدة'
              : action.sublabel;

          return (
            <button
              key={action.id}
              type="button"
              onClick={() => onTriggerAction(action)}
              className={`group flex items-center gap-3 rounded-xl px-4 py-3.5 text-right border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#07552F] ${
                action.primary
                  ? 'bg-[#07552F] border-[#07552F] text-white hover:bg-[#053E22]'
                  : 'bg-[#FCF8EE] border-[#E5DEC9] text-[#16241B] hover:bg-[#FAF2DF] hover:border-[#C69A42]'
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  action.primary
                    ? 'bg-white/15 text-[#FAF2DF]'
                    : 'bg-white border border-[#E5DEC9] text-[#07552F] group-hover:border-[#C69A42]/60'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </div>

              <div className="min-w-0">
                <p className="text-sm font-bold leading-snug whitespace-nowrap truncate">
                  {action.label}
                </p>
                <p
                  className={`text-xs leading-snug whitespace-nowrap truncate ${
                    action.primary ? 'text-[#FAF2DF]/80' : 'text-[#647167]'
                  }`}
                >
                  {dynamicSublabel}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
