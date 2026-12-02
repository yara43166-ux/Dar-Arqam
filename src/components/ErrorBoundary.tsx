import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع في الاتصال بقاعدة البيانات.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  private getFriendlyMessage(raw: string): string {
    if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
      return 'ليس لديك صلاحية تنفيذ هذا الإجراء أو تم تقييد الوصول من قواعد الأمان.';
    }
    if (raw.includes('Quota exceeded')) {
      return 'تم تجاوز الحد اليومي المجاني لعمليات قاعدة البيانات.';
    }
    if (raw.includes('offline')) {
      return 'تعذر الاتصال بقاعدة البيانات. تحقق من اتصال الإنترنت.';
    }
    return 'حدث خطأ أثناء معالجة البيانات. يرجى إعادة تحميل الصفحة والمحاولة مرة أخرى.';
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen bg-[#FAF2DF] text-[#16241B] flex items-center justify-center p-6"
          dir="rtl"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5DEC9] bg-white p-6 text-center space-y-4 shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDF2F2] text-[#9B2C2C]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-extrabold text-[#07552F]">
              تنبيه في تشغيل النظام
            </h1>
            <p className="text-sm text-[#4B5B50] leading-relaxed">
              {this.getFriendlyMessage(this.state.message)}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors"
            >
              <RotateCcw className="h-4 w-4 text-[#C69A42]" />
              <span>إعادة تحميل الصفحة</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
