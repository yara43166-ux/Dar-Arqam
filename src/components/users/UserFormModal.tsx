import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Info, RefreshCw, Shield, X } from 'lucide-react';
import { AccountStatus, AppUser, UserRole } from '../../types/user';
import { isValidStaffUsername } from '../../firebase/auth';

export interface UserFormPayload {
  fullName: string;
  username: string;
  temporaryPassword: string;
  role: UserRole;
  status: AccountStatus;
}

interface UserFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialUser: AppUser | null;
  existingUsers: AppUser[];
  onClose: () => void;
  onSubmit: (
    payload: UserFormPayload
  ) => Promise<{ ok: boolean; error?: string } | void> | void;
}

function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < 10; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function UserFormModal({
  isOpen,
  mode,
  initialUser,
  existingUsers,
  onClose,
  onSubmit,
}: UserFormModalProps) {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [role, setRole] = useState<UserRole>('attendance_staff');
  const [status, setStatus] = useState<AccountStatus>('نشط');
  const [showPassword, setShowPassword] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'edit' && initialUser) {
      setFullName(initialUser.fullName);
      setUsername(initialUser.username);
      setTemporaryPassword('');
      setRole(initialUser.role);
      setStatus(initialUser.status);
    } else {
      setFullName('');
      setUsername('');
      setTemporaryPassword('');
      setRole('attendance_staff');
      setStatus('نشط');
    }
    setShowPassword(true);
    setError(null);
    setSubmitting(false);
  }, [isOpen, mode, initialUser]);

  if (!isOpen) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const cleanName = fullName.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanPassword = temporaryPassword.trim();

    if (cleanName.length < 2) {
      setError('يرجى إدخال اسم المشرف (حرفان على الأقل).');
      return;
    }

    if (mode === 'create') {
      if (!isValidStaffUsername(cleanUsername)) {
        setError(
          'اسم الدخول يجب أن يتكون من 3 إلى 40 حرفًا إنجليزيًا أو أرقامًا أو (. _ -) بدون مسافات.'
        );
        return;
      }

      const duplicate = existingUsers.some(
        (u) => u.username.trim().toLowerCase() === cleanUsername
      );
      if (duplicate) {
        setError('اسم الدخول مسجل بالفعل، يرجى اختيار اسم دخول آخر.');
        return;
      }

      if (cleanPassword.length < 6) {
        setError('كلمة المرور يجب أن تكون 6 أحرف أو أرقام على الأقل.');
        return;
      }
    }

    setError(null);
    setSubmitting(true);
    try {
      const result = await onSubmit({
        fullName: cleanName,
        username: cleanUsername,
        temporaryPassword: cleanPassword,
        role,
        status,
      });
      if (result && !result.ok) {
        setError(result.error ?? 'تعذر حفظ بيانات المشرف.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2215]/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-form-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E5DEC9] bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
          <div>
            <h2
              id="user-form-modal-title"
              className="text-base sm:text-lg font-extrabold text-[#07552F]"
            >
              {mode === 'create' ? 'إضافة مشرف جديد' : 'تعديل بيانات المشرف'}
            </h2>
            <p className="text-xs text-[#647167] mt-0.5">
              إدارة بيانات وصلاحية الدخول إلى لوحة الإدارة أو تسجيل الحضور
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4B5B50] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors"
            aria-label="إغلاق النافذة"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-3.5 py-2.5 text-xs font-bold text-[#9B2C2C]"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="user-full-name"
              className="block text-xs font-bold text-[#34463A] mb-1.5"
            >
              اسم المشرف
            </label>
            <input
              id="user-full-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="مثال: الأستاذ كريم عبد الله"
              className="w-full rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2.5 text-sm text-[#16241B] placeholder:text-[#8E9B92] focus:border-[#07552F] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="user-username"
              className="block text-xs font-bold text-[#34463A] mb-1.5"
            >
              اسم الدخول (Username)
            </label>
            <input
              id="user-username"
              type="text"
              dir="ltr"
              readOnly={mode === 'edit'}
              disabled={mode === 'edit'}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="kareem.att"
              className={`w-full rounded-xl border border-[#E5DEC9] px-3.5 py-2.5 text-sm text-[#16241B] text-right placeholder:text-[#8E9B92] focus:border-[#07552F] focus:outline-none ${
                mode === 'edit' ? 'bg-[#FCF8EE] text-[#647167]' : 'bg-white'
              }`}
            />
          </div>

          {mode === 'create' ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="user-temp-password"
                  className="block text-xs font-bold text-[#34463A]"
                >
                  كلمة المرور (6 أحرف فأكثر)
                </label>
                <button
                  type="button"
                  onClick={() => setTemporaryPassword(generateTempPassword())}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#07552F] hover:text-[#967023] transition-colors"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>توليد كلمة مرور</span>
                </button>
              </div>
              <div className="relative">
                <input
                  id="user-temp-password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  value={temporaryPassword}
                  onChange={(e) => setTemporaryPassword(e.target.value)}
                  placeholder="أدخل كلمة المرور للمشرف"
                  className="w-full rounded-xl border border-[#E5DEC9] bg-white px-3.5 pl-10 py-2.5 text-sm text-[#16241B] text-right placeholder:text-[#8E9B92] focus:border-[#07552F] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#647167] hover:bg-[#FAF2DF] hover:text-[#07552F]"
                  aria-label={
                    showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                  }
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] p-3 flex items-start gap-2 text-xs text-[#5E6D63]">
              <Info className="h-4 w-4 shrink-0 text-[#967023] mt-0.5" />
              <span>
                يتم حفظ كلمة المرور مشفرة عبر Firebase Auth ولا تُخزن كنص صريح؛
                يمكنك تعديل الاسم أو تفعيل/تعطيل الحساب فورًا من هنا.
              </span>
            </div>
          )}

          <div>
            <span className="block text-xs font-bold text-[#34463A] mb-1.5">
              حالة الحساب
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {(['نشط', 'معطل'] as AccountStatus[]).map((option) => {
                const active = status === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setStatus(option)}
                    aria-pressed={active}
                    className={`rounded-xl border px-3.5 py-2.5 text-sm font-bold transition-colors ${
                      active
                        ? option === 'نشط'
                          ? 'border-[#07552F] bg-[#07552F] text-white'
                          : 'border-[#9B2C2C] bg-[#9B2C2C] text-white'
                        : 'border-[#E5DEC9] bg-[#FCF8EE] text-[#4B5B50] hover:bg-[#FAF2DF]'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-[#34463A] mb-1.5">
              الصلاحية
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { id: 'attendance_staff', label: 'مشرف حضور' },
                  { id: 'admin', label: 'مدير (Admin)' },
                ] as const
              ).map((option) => {
                const active = role === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setRole(option.id)}
                    aria-pressed={active}
                    className={`rounded-xl border px-3.5 py-2.5 text-sm font-bold transition-colors ${
                      active
                        ? 'border-[#07552F] bg-[#07552F] text-white'
                        : 'border-[#E5DEC9] bg-[#FCF8EE] text-[#4B5B50] hover:bg-[#FAF2DF]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Role permissions summary */}
          <div className="rounded-xl border border-[#EFE8D5] bg-[#FCF8EE] p-3.5 flex items-start gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#967023] mt-0.5" />
            <div className="text-xs text-[#4B5B50] leading-relaxed">
              <p className="font-extrabold text-[#07552F]">
                {role === 'admin'
                  ? 'الصلاحية: المدير الرئيسي (Admin)'
                  : 'الصلاحية: مشرف تسجيل الحضور'}
              </p>
              <p className="mt-0.5">
                {role === 'admin'
                  ? 'الوصول الكامل إلى لوحة التحكم، الطلاب، الحضور، الاشتراكات، طلبات التسميع، المسابقات، إدارة المشرفين، والإعدادات.'
                  : 'الوصول إلى لوحة التحكم المصغرة (إدارة الطلاب، الحضور والغياب، الاشتراكات والمدفوعات، والإنذارات فقط)، دون الوصول للمسابقات أو طلبات التسميع أو إدارة المشرفين أو الإعدادات.'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#EFE8D5]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-sm font-bold text-[#4B5B50] hover:bg-[#FAF2DF] transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#07552F] px-5 py-2 text-sm font-bold text-white hover:bg-[#064526] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? 'جارٍ الحفظ...'
                : mode === 'create'
                ? 'حفظ وإضافة المشرف'
                : 'حفظ التعديلات'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
