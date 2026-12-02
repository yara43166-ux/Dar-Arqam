import { AlertTriangle, X } from 'lucide-react';
import { AppUser } from '../../types/user';

interface DeleteUserModalProps {
  user: AppUser | null;
  onClose: () => void;
  onConfirm: (userId: string) => void;
}

export function DeleteUserModal({
  user,
  onClose,
  onConfirm,
}: DeleteUserModalProps) {
  if (!user) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2215]/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-user-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E5DEC9] bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF2F2] text-[#9B2C2C]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2
              id="delete-user-modal-title"
              className="text-base font-extrabold text-[#16241B]"
            >
              تأكيد حذف المشرف
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4B5B50] hover:bg-[#FAF2DF]"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-[#34463A] leading-relaxed">
            هل أنت متأكد من حذف حساب المشرف{' '}
            <span className="font-extrabold text-[#07552F]">{user.fullName}</span>{' '}
            (<span className="font-mono text-xs">{user.username}</span>)؟ لن
            يتمكن من تسجيل الدخول بعد الحذف.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#EFE8D5]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-sm font-bold text-[#4B5B50] hover:bg-[#FAF2DF] transition-colors"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => onConfirm(user.id)}
              className="rounded-xl bg-[#9B2C2C] px-4 py-2 text-sm font-bold text-white hover:bg-[#7F2323] transition-colors"
            >
              تأكيد الحذف
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
