import { useState, useEffect, useRef, FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  Student,
  SubscriptionType,
  SUBSCRIPTION_TYPES,
} from '../../types/student';

interface StudentFormModalProps {
  isOpen: boolean;
  editingStudent: Student | null;
  onClose: () => void;
  onSave: (data: { name: string; subscriptionType: SubscriptionType }) => void;
}

export function StudentFormModal({
  isOpen,
  editingStudent,
  onClose,
  onSave,
}: StudentFormModalProps) {
  const [name, setName] = useState('');
  const [subscriptionType, setSubscriptionType] = useState<SubscriptionType>('شهري');
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (editingStudent) {
      setName(editingStudent.name);
      setSubscriptionType(editingStudent.subscriptionType);
    } else {
      setName('');
      setSubscriptionType('شهري');
    }
    setError(null);

    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 30);

    return () => window.clearTimeout(timer);
  }, [isOpen, editingStudent]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const isEditMode = editingStudent !== null;
  const modalTitle = isEditMode ? 'تعديل بيانات الطالب' : 'إضافة طالب';
  const submitLabel = isEditMode ? 'حفظ التعديلات' : 'حفظ الطالب';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('يرجى إدخال اسم الطالب.');
      nameInputRef.current?.focus();
      return;
    }

    onSave({
      name: trimmedName,
      subscriptionType,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-form-modal-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
        onClick={onClose}
      />

      {/* Modal panel */}
      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-[#E5DEC9] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
          <h2
            id="student-form-modal-title"
            className="text-base sm:text-lg font-extrabold text-[#07552F]"
          >
            {modalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5E6D63] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors focus-visible:outline-2 focus-visible:outline-[#07552F]"
            aria-label="إغلاق النافذة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
          <div>
            <label
              htmlFor="student-name-input"
              className="block text-sm font-bold text-[#16241B] mb-2"
            >
              اسم الطالب <span className="text-[#9B2C2C]">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="student-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="مثال: عبد الله أحمد"
              className={`w-full rounded-xl border bg-white px-4 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] transition-colors focus:outline-none focus:ring-2 ${
                error
                  ? 'border-[#C53030] focus:ring-[#C53030]/20'
                  : 'border-[#DDD3BA] focus:border-[#07552F] focus:ring-[#07552F]/15'
              }`}
            />
            {error && (
              <p className="mt-1.5 text-xs font-semibold text-[#9B2C2C]" role="alert">
                {error}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="student-subscription-select"
              className="block text-sm font-bold text-[#16241B] mb-2"
            >
              نوع الاشتراك <span className="text-[#9B2C2C]">*</span>
            </label>
            <select
              id="student-subscription-select"
              required
              value={subscriptionType}
              onChange={(e) =>
                setSubscriptionType(e.target.value as SubscriptionType)
              }
              className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm font-medium text-[#16241B] transition-colors focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
            >
              {SUBSCRIPTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            {!isEditMode &&
              (subscriptionType === 'شهري' ||
                subscriptionType === 'حالة خاصة') && (
                <p className="mt-2 text-xs text-[#647167]">
                  سيُضاف الطالب بحالة «لم يدفع» لحين تسجيل الدفع يدويًا وتثبيت
                  تاريخ السداد وقيمته في الخزنة.
                </p>
              )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#EFE8D5]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-4 py-2.5 text-sm font-bold text-[#34463A] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07552F]"
            >
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
