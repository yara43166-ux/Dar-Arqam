import { Check, CheckCircle2, Copy, Search, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

interface TrackingCodeBannerProps {
  trackingCode: string;
  requestSummary: string;
  title?: string;
  onTrackNow: (code: string) => void;
  onResetForm: () => void;
  resetLabel: string;
}

export function TrackingCodeBanner({
  trackingCode,
  requestSummary,
  title = 'تم إرسال طلبك بنجاح!',
  onTrackNow,
  onResetForm,
  resetLabel,
}: TrackingCodeBannerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(trackingCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div className="rounded-2xl border-2 border-[#07552F]/25 bg-white p-5 sm:p-7 text-center space-y-5 shadow-sm">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#07552F]">
        <CheckCircle2 className="h-8 w-8" />
      </div>

      <div className="space-y-1.5">
        <h3 className="text-lg sm:text-xl font-extrabold text-[#07552F]">
          {title}
        </h3>
        <p className="text-sm text-[#4B5B50] font-medium">{requestSummary}</p>
      </div>

      {/* Tracking Code Box */}
      <div className="mx-auto max-w-md rounded-2xl border border-[#C69A42]/60 bg-[#FCF8EE] p-4 sm:p-5 space-y-3">
        <p className="text-xs font-bold text-[#967023]">
          كود المتابعة الخاص بك
        </p>

        <div
          dir="ltr"
          className="rounded-xl border border-[#E5DEC9] bg-white px-4 py-3 text-xl sm:text-2xl font-extrabold tracking-wider text-[#07552F] font-mono select-all tabular-nums"
        >
          {trackingCode}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#07552F]/25 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-[#07552F]" />
              <span>تم نسخ كود المتابعة</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>نسخ كود المتابعة</span>
            </>
          )}
        </button>
      </div>

      {/* Keep-safe reminder */}
      <div className="mx-auto max-w-md flex items-start gap-2.5 rounded-xl border border-[#E5DEC9] bg-[#FAF2DF]/60 px-4 py-3 text-right">
        <ShieldAlert className="h-4 w-4 shrink-0 text-[#967023] mt-0.5" />
        <p className="text-xs sm:text-sm font-semibold text-[#34463A] leading-relaxed">
          احتفظ بهذا الكود جيدًا؛ ستحتاج إليه لمتابعة حالة طلبك ومعرفة ملاحظة
          الشيخ، ولا تشاركه مع الآخرين.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => onTrackNow(trackingCode)}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-5 py-3 text-sm font-bold text-white hover:bg-[#053E22] transition-colors"
        >
          <Search className="h-4 w-4 text-[#C69A42]" />
          <span>متابعة حالة الطلب الآن</span>
        </button>

        <button
          type="button"
          onClick={onResetForm}
          className="w-full sm:w-auto rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-5 py-3 text-sm font-bold text-[#34463A] hover:bg-[#FAF2DF] transition-colors"
        >
          {resetLabel}
        </button>
      </div>
    </div>
  );
}
