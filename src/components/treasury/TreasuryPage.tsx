import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Coins,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useDarSettings } from '../../context/SettingsContext';
import {
  DailyRecordsByDateMap,
  formatArabicDate,
  getMonthKeyFromDate,
  getTodayLocalISO,
} from '../../types/attendance';
import { Student } from '../../types/student';
import {
  PaymentTransaction,
  TreasuryEntry,
  TreasuryEntryType,
  formatCurrencyAmount,
} from '../../types/treasury';
import { StudentCodeBadge } from '../StudentCodeBadge';

interface TreasuryPageProps {
  students: Student[];
  paymentTransactions: PaymentTransaction[];
  treasuryEntries: TreasuryEntry[];
  dailyRecordsByDate: DailyRecordsByDateMap;
  onAddTreasuryEntry: (payload: {
    entryType: TreasuryEntryType;
    title: string;
    amount: number;
    entryDate: string;
    note: string;
  }) => Promise<void>;
  onDeleteTreasuryEntry: (entryId: string) => Promise<void>;
  onDeletePaymentTransaction: (paymentId: string) => Promise<void>;
  onResetTreasury: () => Promise<{
    deletedPaymentsCount: number;
    deletedEntriesCount: number;
  }>;
  onShowNotice: (message: string, variant?: 'info' | 'success') => void;
}

type KindFilter =
  | 'الكل'
  | 'اشتراكات شهرية'
  | 'دفع بالحصة'
  | 'حالة خاصة'
  | 'إيداعات إضافية'
  | 'مصروفات';

type PeriodFilter = 'الكل' | 'اليوم' | 'هذا الشهر';

interface LedgerRow {
  id: string;
  source: 'auto_payment' | 'manual_entry';
  kind: 'monthly' | 'per_session' | 'special_case' | 'income' | 'expense';
  direction: 'in' | 'out';
  date: string;
  sortTimestamp: string;
  title: string;
  studentCode?: string;
  referenceLabel: string;
  amount: number;
  note: string;
}

export function TreasuryPage({
  students,
  paymentTransactions,
  treasuryEntries,
  dailyRecordsByDate,
  onAddTreasuryEntry,
  onDeleteTreasuryEntry,
  onDeletePaymentTransaction,
  onResetTreasury,
  onShowNotice,
}: TreasuryPageProps) {
  const { settings, updateSettings } = useDarSettings();

  const [monthlyFeeInput, setMonthlyFeeInput] = useState(
    String(settings.monthlyFee || '')
  );
  const [sessionFeeInput, setSessionFeeInput] = useState(
    String(settings.sessionFee || '')
  );
  const [specialCaseFeeInput, setSpecialCaseFeeInput] = useState(
    String(settings.specialCaseFee || '')
  );
  const [savingRates, setSavingRates] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<KindFilter>('الكل');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('الكل');

  // Add manual entry modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [entryType, setEntryType] = useState<TreasuryEntryType>('expense');
  const [entryTitle, setEntryTitle] = useState('');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryDate, setEntryDate] = useState(() => getTodayLocalISO());
  const [entryNote, setEntryNote] = useState('');
  const [entryError, setEntryError] = useState<string | null>(null);
  const [submittingEntry, setSubmittingEntry] = useState(false);

  const [deletingRow, setDeletingRow] = useState<LedgerRow | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  useEffect(() => {
    setMonthlyFeeInput(settings.monthlyFee > 0 ? String(settings.monthlyFee) : '');
    setSessionFeeInput(settings.sessionFee > 0 ? String(settings.sessionFee) : '');
    setSpecialCaseFeeInput(
      settings.specialCaseFee > 0 ? String(settings.specialCaseFee) : ''
    );
  }, [settings.monthlyFee, settings.sessionFee, settings.specialCaseFee]);

  useEffect(() => {
    if (!isAddModalOpen && !deletingRow && !isResetModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsAddModalOpen(false);
        setDeletingRow(null);
        setIsResetModalOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isAddModalOpen, deletingRow, isResetModalOpen]);

  const studentById = useMemo(() => {
    const map: Record<string, Student> = {};
    students.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [students]);

  const todayISO = getTodayLocalISO();
  const currentMonthKey = getMonthKeyFromDate(todayISO);

  // Filter out per-session payments whose linked attendance was later reverted to unpaid
  const validPaymentTransactions = useMemo(() => {
    return paymentTransactions.filter((tx) => {
      if (tx.paymentType === 'per_session' && tx.relatedAttendanceId) {
        const dayRecord =
          dailyRecordsByDate[tx.periodOrSessionDate]?.[tx.studentId];
        if (dayRecord && dayRecord.paymentStatus !== 'مدفوع') {
          return false;
        }
      }
      return true;
    });
  }, [paymentTransactions, dailyRecordsByDate]);

  // Resolve amount for each payment (uses stored amount or falls back to configured fee rate)
  const resolvedPayments = useMemo(() => {
    return validPaymentTransactions.map((tx) => {
      const effectiveAmount =
        tx.amount !== null && tx.amount !== undefined
          ? tx.amount
          : tx.paymentType === 'monthly'
          ? settings.monthlyFee
          : tx.paymentType === 'special_case'
          ? settings.specialCaseFee
          : settings.sessionFee;
      return {
        ...tx,
        effectiveAmount,
      };
    });
  }, [
    validPaymentTransactions,
    settings.monthlyFee,
    settings.sessionFee,
    settings.specialCaseFee,
  ]);

  const summary = useMemo(() => {
    let monthlyTotal = 0;
    let monthlyCount = 0;
    let sessionTotal = 0;
    let sessionCount = 0;
    let specialCaseTotal = 0;
    let specialCaseCount = 0;
    let todayCollected = 0;
    let monthCollected = 0;

    resolvedPayments.forEach((tx) => {
      if (tx.paymentType === 'monthly') {
        monthlyTotal += tx.effectiveAmount;
        monthlyCount += 1;
      } else if (tx.paymentType === 'special_case') {
        specialCaseTotal += tx.effectiveAmount;
        specialCaseCount += 1;
      } else {
        sessionTotal += tx.effectiveAmount;
        sessionCount += 1;
      }

      if (tx.paidAtDate === todayISO) {
        todayCollected += tx.effectiveAmount;
      }
      if (tx.paidAtDate.slice(0, 7) === currentMonthKey) {
        monthCollected += tx.effectiveAmount;
      }
    });

    let manualIncomeTotal = 0;
    let manualIncomeCount = 0;
    let expenseTotal = 0;
    let expenseCount = 0;

    treasuryEntries.forEach((entry) => {
      if (entry.entryType === 'income') {
        manualIncomeTotal += entry.amount;
        manualIncomeCount += 1;
        if (entry.entryDate === todayISO) {
          todayCollected += entry.amount;
        }
        if (entry.entryDate.slice(0, 7) === currentMonthKey) {
          monthCollected += entry.amount;
        }
      } else {
        expenseTotal += entry.amount;
        expenseCount += 1;
      }
    });

    const autoStudentsTotal = monthlyTotal + sessionTotal + specialCaseTotal;
    const netBalance = autoStudentsTotal + manualIncomeTotal - expenseTotal;

    return {
      netBalance,
      autoStudentsTotal,
      monthlyTotal,
      monthlyCount,
      sessionTotal,
      sessionCount,
      specialCaseTotal,
      specialCaseCount,
      todayCollected,
      monthCollected,
      manualIncomeTotal,
      manualIncomeCount,
      expenseTotal,
      expenseCount,
    };
  }, [resolvedPayments, treasuryEntries, todayISO, currentMonthKey]);

  const ledgerRows: LedgerRow[] = useMemo(() => {
    const paymentRows: LedgerRow[] = resolvedPayments.map((tx) => {
      const student = studentById[tx.studentId];
      return {
        id: tx.id,
        source: 'auto_payment',
        kind: tx.paymentType,
        direction: 'in',
        date: tx.paidAtDate,
        sortTimestamp: tx.paidAtISO,
        title: student?.name ?? tx.studentName,
        studentCode: student?.studentCode,
        referenceLabel:
          tx.paymentType === 'monthly'
            ? `شهر ${tx.periodOrSessionDate}`
            : tx.paymentType === 'special_case'
            ? `حالة خاصة · ${tx.periodOrSessionDate}`
            : `حصة ${tx.periodOrSessionDate}`,
        amount: tx.effectiveAmount,
        note: tx.note,
      };
    });

    const manualRows: LedgerRow[] = treasuryEntries.map((entry) => ({
      id: entry.id,
      source: 'manual_entry',
      kind: entry.entryType,
      direction: entry.entryType === 'income' ? 'in' : 'out',
      date: entry.entryDate,
      sortTimestamp: entry.createdAt || entry.entryDate,
      title: entry.title,
      referenceLabel:
        entry.entryType === 'income' ? 'إيداع يدوي' : 'مصروف تشغيلي',
      amount: entry.amount,
      note: entry.note,
    }));

    return [...paymentRows, ...manualRows].sort((a, b) =>
      b.sortTimestamp.localeCompare(a.sortTimestamp)
    );
  }, [resolvedPayments, treasuryEntries, studentById]);

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return ledgerRows.filter((row) => {
      const matchesKind =
        kindFilter === 'الكل'
          ? true
          : kindFilter === 'اشتراكات شهرية'
          ? row.kind === 'monthly'
          : kindFilter === 'دفع بالحصة'
          ? row.kind === 'per_session'
          : kindFilter === 'حالة خاصة'
          ? row.kind === 'special_case'
          : kindFilter === 'إيداعات إضافية'
          ? row.kind === 'income'
          : row.kind === 'expense';

      const matchesPeriod =
        periodFilter === 'الكل'
          ? true
          : periodFilter === 'اليوم'
          ? row.date === todayISO
          : row.date.slice(0, 7) === currentMonthKey;

      const matchesQuery =
        query === '' ||
        row.title.toLowerCase().includes(query) ||
        (row.studentCode ?? '').toLowerCase().includes(query) ||
        row.referenceLabel.toLowerCase().includes(query) ||
        row.note.toLowerCase().includes(query);

      return matchesKind && matchesPeriod && matchesQuery;
    });
  }, [ledgerRows, kindFilter, periodFilter, searchQuery, todayISO, currentMonthKey]);

  const filteredNetDelta = useMemo(() => {
    return filteredRows.reduce(
      (sum, row) => (row.direction === 'in' ? sum + row.amount : sum - row.amount),
      0
    );
  }, [filteredRows]);

  const handleSaveRates = async (event: FormEvent) => {
    event.preventDefault();
    if (savingRates) return;

    const parsedMonthly =
      monthlyFeeInput.trim() === '' ? 0 : Number(monthlyFeeInput.trim());
    const parsedSession =
      sessionFeeInput.trim() === '' ? 0 : Number(sessionFeeInput.trim());
    const parsedSpecialCase =
      specialCaseFeeInput.trim() === ''
        ? 0
        : Number(specialCaseFeeInput.trim());

    if (
      !Number.isFinite(parsedMonthly) ||
      parsedMonthly < 0 ||
      parsedMonthly > 100000
    ) {
      onShowNotice('يرجى إدخال قيمة صحيحة للاشتراك الشهري (0 – 100,000).', 'info');
      return;
    }

    if (
      !Number.isFinite(parsedSession) ||
      parsedSession < 0 ||
      parsedSession > 100000
    ) {
      onShowNotice('يرجى إدخال قيمة صحيحة للحصة الواحدة (0 – 100,000).', 'info');
      return;
    }

    if (
      !Number.isFinite(parsedSpecialCase) ||
      parsedSpecialCase < 0 ||
      parsedSpecialCase > 100000
    ) {
      onShowNotice('يرجى إدخال قيمة صحيحة لاشتراك حالة خاصة (0 – 100,000).', 'info');
      return;
    }

    setSavingRates(true);
    try {
      await updateSettings({
        darName: settings.darName,
        logoDataUrl: settings.logoDataUrl,
        whatsappNumber: settings.whatsappNumber,
        phoneNumber1: settings.phoneNumber1,
        phoneNumber2: settings.phoneNumber2,
        phoneNumber3: settings.phoneNumber3,
        boysGroupUrl: settings.boysGroupUrl,
        girlsGroupUrl: settings.girlsGroupUrl,
        monthlyFee: parsedMonthly,
        sessionFee: parsedSession,
        specialCaseFee: parsedSpecialCase,
      });
      onShowNotice(
        'تم حفظ تسعير الاشتراكات والحصص والحالات الخاصة وتحديث حساب الخزنة تلقائيًا.',
        'success'
      );
    } finally {
      setSavingRates(false);
    }
  };

  const handleOpenAddModal = (defaultType: TreasuryEntryType = 'expense') => {
    setEntryType(defaultType);
    setEntryTitle('');
    setEntryAmount('');
    setEntryDate(getTodayLocalISO());
    setEntryNote('');
    setEntryError(null);
    setIsAddModalOpen(true);
  };

  const handleAddEntrySubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submittingEntry) return;

    const cleanTitle = entryTitle.trim();
    const parsedAmount = Number(entryAmount.trim());

    if (cleanTitle.length < 2) {
      setEntryError('يرجى كتابة بيان الحركة (حرفان على الأقل).');
      return;
    }

    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      parsedAmount > 1000000
    ) {
      setEntryError('يرجى إدخال مبلغ صحيح أكبر من صفر.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
      setEntryError('يرجى اختيار تاريخ صحيح.');
      return;
    }

    setEntryError(null);
    setSubmittingEntry(true);
    try {
      await onAddTreasuryEntry({
        entryType,
        title: cleanTitle,
        amount: parsedAmount,
        entryDate,
        note: entryNote.trim(),
      });
      setIsAddModalOpen(false);
    } finally {
      setSubmittingEntry(false);
    }
  };

  const handleConfirmDeleteRow = async () => {
    if (!deletingRow || deletingBusy) return;
    setDeletingBusy(true);
    try {
      if (deletingRow.source === 'manual_entry') {
        await onDeleteTreasuryEntry(deletingRow.id);
      } else {
        await onDeletePaymentTransaction(deletingRow.id);
      }
      setDeletingRow(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleConfirmResetTreasury = async () => {
    if (resetBusy) return;
    setResetBusy(true);
    try {
      await onResetTreasury();
      setIsResetModalOpen(false);
    } finally {
      setResetBusy(false);
    }
  };

  const isTreasuryEmpty =
    paymentTransactions.length === 0 && treasuryEntries.length === 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
            الخزنة والحسابات المالية
          </h2>
          <p className="mt-1 text-sm text-[#5E6D63]">
            تجميع تلقائي لجميع مدفوعات الاشتراكات الشهرية والحصص والحالات الخاصة
            مع متابعة الإيداعات والمصروفات وصافي الرصيد
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            disabled={isTreasuryEmpty}
            onClick={() => setIsResetModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5B8B8] bg-white px-4 py-2.5 text-sm font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#9B2C2C]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>تصفير الخزنة</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenAddModal('expense')}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
          >
            <Plus className="h-4 w-4 text-[#C69A42]" />
            <span>إضافة حركة خزنة</span>
          </button>
        </div>
      </section>

      {/* 4 Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-[#C69A42]/70 bg-white p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#647167]">صافي رصيد الخزنة</p>
            <p
              className={`mt-1.5 text-2xl sm:text-3xl font-extrabold tabular-nums ${
                summary.netBalance >= 0 ? 'text-[#07552F]' : 'text-[#9B2C2C]'
              }`}
            >
              {formatCurrencyAmount(summary.netBalance)}{' '}
              <span className="text-sm font-bold">ج.م</span>
            </p>
            <p className="mt-1.5 text-xs text-[#647167] tabular-nums">
              تحصيل اليوم: {formatCurrencyAmount(summary.todayCollected)} ج.م
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F] text-white">
            <Wallet className="h-5 w-5 text-[#C69A42]" />
          </div>
        </article>

        <article className="rounded-2xl border border-[#E5DEC9] bg-white p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#647167]">
              تحصيل الطلاب التلقائي
            </p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#16241B] tabular-nums">
              {formatCurrencyAmount(summary.autoStudentsTotal)}{' '}
              <span className="text-sm font-bold text-[#647167]">ج.م</span>
            </p>
            <p className="mt-1.5 text-xs text-[#647167] tabular-nums">
              {summary.monthlyCount} شهري · {summary.sessionCount} حصة ·{' '}
              {summary.specialCaseCount} حالة خاصة
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#07552F]">
            <Coins className="h-5 w-5" />
          </div>
        </article>

        <article className="rounded-2xl border border-[#E5DEC9] bg-white p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#647167]">تحصيل هذا الشهر</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#07552F] tabular-nums">
              {formatCurrencyAmount(summary.monthCollected)}{' '}
              <span className="text-sm font-bold">ج.م</span>
            </p>
            <p className="mt-1.5 text-xs text-[#647167] tabular-nums">
              الشهري: {formatCurrencyAmount(summary.monthlyTotal)} · الحصص:{' '}
              {formatCurrencyAmount(summary.sessionTotal)} · حالة خاصة:{' '}
              {formatCurrencyAmount(summary.specialCaseTotal)}
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF2DF] text-[#967023]">
            <TrendingUp className="h-5 w-5" />
          </div>
        </article>

        <article className="rounded-2xl border border-[#E5DEC9] bg-white p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#647167]">إجمالي المصروفات</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#9B2C2C] tabular-nums">
              {formatCurrencyAmount(summary.expenseTotal)}{' '}
              <span className="text-sm font-bold">ج.م</span>
            </p>
            <p className="mt-1.5 text-xs text-[#647167] tabular-nums">
              {summary.expenseCount} مصروف · إيداعات إضافية:{' '}
              {formatCurrencyAmount(summary.manualIncomeTotal)} ج.م
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F2] text-[#9B2C2C]">
            <TrendingDown className="h-5 w-5" />
          </div>
        </article>
      </section>

      {/* Automatic Fee Rates Configuration */}
      <section className="rounded-2xl border border-[#E5DEC9] bg-white p-5">
        <form
          onSubmit={handleSaveRates}
          className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between"
        >
          <div className="space-y-1 max-w-md">
            <h3 className="text-sm sm:text-base font-extrabold text-[#07552F]">
              تسعير الاشتراكات والحصص للجمع التلقائي
            </h3>
            <p className="text-xs text-[#5E6D63] leading-relaxed">
              تُجمع مدفوعات الطلاب المسجلة من الحضور والاشتراكات تلقائيًا وفق
              القيم المحددة هنا، ويمكنك أيضًا إدخال قيمة مخصصة لكل حالة خاصة
              عند تسجيل الدفع.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <div>
              <label
                htmlFor="treasury-monthly-fee"
                className="block text-xs font-bold text-[#34463A] mb-1.5"
              >
                قيمة الاشتراك الشهري (ج.م)
              </label>
              <input
                id="treasury-monthly-fee"
                type="number"
                min={0}
                max={100000}
                step="any"
                dir="ltr"
                value={monthlyFeeInput}
                onChange={(e) => setMonthlyFeeInput(e.target.value)}
                placeholder="مثال: 150"
                className="w-full sm:w-36 rounded-xl border border-[#DDD3BA] bg-[#FCF8EE]/60 px-3.5 py-2 text-sm font-bold text-[#16241B] text-right tabular-nums focus:border-[#07552F] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="treasury-session-fee"
                className="block text-xs font-bold text-[#34463A] mb-1.5"
              >
                قيمة الحصة الواحدة (ج.م)
              </label>
              <input
                id="treasury-session-fee"
                type="number"
                min={0}
                max={100000}
                step="any"
                dir="ltr"
                value={sessionFeeInput}
                onChange={(e) => setSessionFeeInput(e.target.value)}
                placeholder="مثال: 20"
                className="w-full sm:w-36 rounded-xl border border-[#DDD3BA] bg-[#FCF8EE]/60 px-3.5 py-2 text-sm font-bold text-[#16241B] text-right tabular-nums focus:border-[#07552F] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="treasury-special-case-fee"
                className="block text-xs font-bold text-[#34463A] mb-1.5"
              >
                قيمة اشتراك حالة خاصة (ج.م)
              </label>
              <input
                id="treasury-special-case-fee"
                type="number"
                min={0}
                max={100000}
                step="any"
                dir="ltr"
                value={specialCaseFeeInput}
                onChange={(e) => setSpecialCaseFeeInput(e.target.value)}
                placeholder="مثال: 75"
                className="w-full sm:w-40 rounded-xl border border-[#DDD3BA] bg-[#FCF8EE]/60 px-3.5 py-2 text-sm font-bold text-[#16241B] text-right tabular-nums focus:border-[#07552F] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingRates}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#07552F]/25 bg-[#FCF8EE] px-4 py-2 text-sm font-bold text-[#07552F] hover:bg-[#FAF2DF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="h-4 w-4 text-[#C69A42]" />
              <span>{savingRates ? 'جارٍ الحفظ...' : 'حفظ التسعير'}</span>
            </button>
          </div>
        </form>

        {settings.monthlyFee === 0 &&
          settings.sessionFee === 0 &&
          settings.specialCaseFee === 0 &&
          resolvedPayments.length > 0 && (
            <p className="mt-3 pt-3 border-t border-[#F2ECE0] text-xs font-semibold text-[#967023]">
              ملاحظة: توجد مدفوعات مسجلة لطلاب، أدخل قيم الاشتراكات والحصص
              والحالات الخاصة بالأعلى ثم اضغط «حفظ التسعير» ليظهر إجمالي المبالغ
              المحصلة تلقائيًا.
            </p>
          )}
      </section>

      {/* Unified Treasury Ledger */}
      <section className="rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#EFE8D5] bg-[#FCF8EE] space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A877E]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الطالب، الكود، أو البيان..."
                className="w-full rounded-xl border border-[#E5DEC9] bg-white pr-10 pl-3.5 py-2 text-sm text-[#16241B] placeholder:text-[#8E9B92] focus:border-[#07552F] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1"
                role="group"
                aria-label="تصفية حسب الفترة"
              >
                {(['الكل', 'اليوم', 'هذا الشهر'] as PeriodFilter[]).map(
                  (period) => {
                    const active = periodFilter === period;
                    return (
                      <button
                        key={period}
                        type="button"
                        onClick={() => setPeriodFilter(period)}
                        aria-pressed={active}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#07552F] text-white'
                            : 'text-[#4B5B50] hover:bg-[#FAF2DF] hover:text-[#07552F]'
                        }`}
                      >
                        {period}
                      </button>
                    );
                  }
                )}
              </div>

              <div className="text-xs font-bold text-[#34463A] px-2 tabular-nums">
                صافي العرض:{' '}
                <span
                  className={
                    filteredNetDelta >= 0 ? 'text-[#07552F]' : 'text-[#9B2C2C]'
                  }
                >
                  {formatCurrencyAmount(filteredNetDelta)} ج.م
                </span>
              </div>
            </div>
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1"
            role="group"
            aria-label="تصفية حسب نوع الحركة"
          >
            {(
              [
                'الكل',
                'اشتراكات شهرية',
                'دفع بالحصة',
                'حالة خاصة',
                'إيداعات إضافية',
                'مصروفات',
              ] as KindFilter[]
            ).map((kind) => {
              const active = kindFilter === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setKindFilter(kind)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#07552F] text-white'
                      : 'text-[#4B5B50] hover:bg-[#FAF2DF] hover:text-[#07552F]'
                  }`}
                >
                  {kind}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#EFE8D5] bg-[#FCF8EE]/60 text-xs font-bold text-[#647167]">
                <th className="py-3.5 px-5 whitespace-nowrap">التاريخ</th>
                <th className="py-3.5 px-4 whitespace-nowrap">
                  الطالب / البيان
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">النوع</th>
                <th className="py-3.5 px-4 whitespace-nowrap">المرجع</th>
                <th className="py-3.5 px-4 whitespace-nowrap">المبلغ</th>
                <th className="py-3.5 px-5 whitespace-nowrap text-left">
                  الإجراء
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F2ECE0] text-sm">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 px-5 text-center text-sm text-[#647167]"
                  >
                    لا توجد حركات مالية مطابقة في الخزنة حتى الآن.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const typeLabel =
                    row.kind === 'monthly'
                      ? 'اشتراك شهري'
                      : row.kind === 'per_session'
                      ? 'دفع حصة'
                      : row.kind === 'special_case'
                      ? 'حالة خاصة'
                      : row.kind === 'income'
                      ? 'إيداع إضافي'
                      : 'مصروف';

                  return (
                    <tr
                      key={`${row.source}-${row.id}`}
                      className="hover:bg-[#FAF2DF]/35 transition-colors"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap text-xs font-semibold text-[#4B5B50] tabular-nums">
                        {formatArabicDate(row.date)}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#16241B]">
                            {row.title}
                          </span>
                          {row.studentCode && (
                            <StudentCodeBadge code={row.studentCode} />
                          )}
                        </div>
                        {row.note && (
                          <p className="mt-0.5 text-xs text-[#647167]">
                            {row.note}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold ${
                            row.direction === 'in'
                              ? 'text-[#07552F]'
                              : 'text-[#9B2C2C]'
                          }`}
                        >
                          {row.direction === 'in' ? (
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          )}
                          <span>{typeLabel}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-[#5E6D63] tabular-nums">
                        {row.referenceLabel}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                        <span
                          className={`font-extrabold ${
                            row.direction === 'in'
                              ? 'text-[#07552F]'
                              : 'text-[#9B2C2C]'
                          }`}
                        >
                          {row.direction === 'in' ? '+' : '-'}
                          {formatCurrencyAmount(row.amount)} ج.م
                        </span>
                      </td>

                      <td className="py-3.5 px-5 whitespace-nowrap text-left">
                        <div className="inline-flex items-center justify-end gap-2">
                          {row.source === 'auto_payment' && (
                            <span className="text-xs font-semibold text-[#7A877E]">
                              تحصيل تلقائي
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeletingRow(row)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5B8B8] bg-white px-2.5 py-1.5 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add Manual Treasury Entry Modal */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2215]/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="treasury-add-modal-title"
          onClick={() => setIsAddModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E5DEC9] bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
              <div>
                <h3
                  id="treasury-add-modal-title"
                  className="text-base font-extrabold text-[#07552F]"
                >
                  إضافة حركة خزنة جديدة
                </h3>
                <p className="text-xs text-[#647167] mt-0.5">
                  تسجيل مصروف تشغيلي أو إيداع مالي إضافي في الخزنة
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4B5B50] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors"
                aria-label="إغلاق النافذة"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddEntrySubmit} className="p-5 space-y-4">
              {entryError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-3.5 py-2.5 text-xs font-bold text-[#9B2C2C]"
                >
                  {entryError}
                </div>
              )}

              <div>
                <span className="block text-xs font-bold text-[#34463A] mb-1.5">
                  نوع الحركة
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEntryType('expense')}
                    className={`rounded-xl border px-3.5 py-2.5 text-sm font-bold transition-colors ${
                      entryType === 'expense'
                        ? 'border-[#9B2C2C] bg-[#9B2C2C] text-white'
                        : 'border-[#E5DEC9] bg-[#FCF8EE] text-[#4B5B50] hover:bg-[#FAF2DF]'
                    }`}
                  >
                    مصروف (خصم)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryType('income')}
                    className={`rounded-xl border px-3.5 py-2.5 text-sm font-bold transition-colors ${
                      entryType === 'income'
                        ? 'border-[#07552F] bg-[#07552F] text-white'
                        : 'border-[#E5DEC9] bg-[#FCF8EE] text-[#4B5B50] hover:bg-[#FAF2DF]'
                    }`}
                  >
                    إيداع إضافي (إضافة)
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="treasury-entry-title"
                  className="block text-xs font-bold text-[#34463A] mb-1.5"
                >
                  البيان
                </label>
                <input
                  id="treasury-entry-title"
                  type="text"
                  maxLength={150}
                  value={entryTitle}
                  onChange={(e) => setEntryTitle(e.target.value)}
                  placeholder={
                    entryType === 'expense'
                      ? 'مثال: شراء مصاحف وجوائز للطلاب'
                      : 'مثال: تبرع لدار الأرقم'
                  }
                  className="w-full rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2.5 text-sm text-[#16241B] placeholder:text-[#8E9B92] focus:border-[#07552F] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="treasury-entry-amount"
                    className="block text-xs font-bold text-[#34463A] mb-1.5"
                  >
                    المبلغ (ج.م)
                  </label>
                  <input
                    id="treasury-entry-amount"
                    type="number"
                    min={0.01}
                    max={1000000}
                    step="any"
                    dir="ltr"
                    value={entryAmount}
                    onChange={(e) => setEntryAmount(e.target.value)}
                    placeholder="250"
                    className="w-full rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2.5 text-sm font-bold text-[#16241B] text-right tabular-nums focus:border-[#07552F] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="treasury-entry-date"
                    className="block text-xs font-bold text-[#34463A] mb-1.5"
                  >
                    التاريخ
                  </label>
                  <div className="relative">
                    <Calendar className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A877E]" />
                    <input
                      id="treasury-entry-date"
                      type="date"
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                      className="w-full rounded-xl border border-[#E5DEC9] bg-white pr-9 pl-3 py-2.5 text-sm text-[#16241B] tabular-nums focus:border-[#07552F] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="treasury-entry-note"
                  className="block text-xs font-bold text-[#34463A] mb-1.5"
                >
                  ملاحظات (اختياري)
                </label>
                <input
                  id="treasury-entry-note"
                  type="text"
                  maxLength={300}
                  value={entryNote}
                  onChange={(e) => setEntryNote(e.target.value)}
                  placeholder="تفاصيل إضافية..."
                  className="w-full rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2.5 text-sm text-[#16241B] placeholder:text-[#8E9B92] focus:border-[#07552F] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#EFE8D5]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-sm font-bold text-[#4B5B50] hover:bg-[#FAF2DF] transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submittingEntry}
                  className="rounded-xl bg-[#07552F] px-5 py-2 text-sm font-bold text-white hover:bg-[#053E22] disabled:opacity-60 transition-colors"
                >
                  {submittingEntry ? 'جارٍ الحفظ...' : 'حفظ في الخزنة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Single Ledger Row Confirmation Modal */}
      {deletingRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2215]/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="treasury-delete-modal-title"
          onClick={() => setDeletingRow(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#E5DEC9] bg-white shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="treasury-delete-modal-title"
              className="text-base font-extrabold text-[#9B2C2C]"
            >
              تأكيد حذف الحركة
            </h3>
            <p className="text-sm text-[#34463A] leading-relaxed">
              هل أنت متأكد من حذف «{deletingRow.title}» بقيمة{' '}
              <strong className="tabular-nums">
                {formatCurrencyAmount(deletingRow.amount)} ج.م
              </strong>
              ؟
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#EFE8D5]">
              <button
                type="button"
                onClick={() => setDeletingRow(null)}
                className="rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-sm font-bold text-[#4B5B50] hover:bg-[#FAF2DF]"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={handleConfirmDeleteRow}
                className="rounded-xl bg-[#9B2C2C] px-4 py-2 text-sm font-bold text-white hover:bg-[#7D2222] disabled:opacity-60"
              >
                {deletingBusy ? 'جارٍ الحذف...' : 'حذف'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset / Zero Out Entire Treasury Confirmation Modal */}
      {isResetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2215]/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="treasury-reset-modal-title"
          onClick={() => !resetBusy && setIsResetModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E5DEC9] bg-white shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F2] text-[#9B2C2C]">
                <RotateCcw className="h-4 w-4" />
              </div>
              <h3
                id="treasury-reset-modal-title"
                className="text-base font-extrabold text-[#9B2C2C]"
              >
                تأكيد تصفير الخزنة
              </h3>
            </div>

            <div className="space-y-2 text-sm text-[#34463A] leading-relaxed">
              <p>
                سيتم حذف جميع البيانات والحركات المالية الموجودة في الخزنة
                وتصفير الرصيد إلى <strong>0 ج.م</strong> حتى تتمكن من إضافة
                بيانات جديدة.
              </p>
              <p className="rounded-xl border border-[#EFE8D5] bg-[#FCF8EE] px-3.5 py-2.5 text-xs font-semibold text-[#5E6D63] tabular-nums">
                الحركات التي سيتم حذفها: {paymentTransactions.length} مدفوعات
                طلاب و {treasuryEntries.length} حركة يدوية. (لن تتأثر بيانات
                الطلاب أو سجلات الحضور أو تسعير الاشتراكات).
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#EFE8D5]">
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => setIsResetModalOpen(false)}
                className="rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-sm font-bold text-[#4B5B50] hover:bg-[#FAF2DF] disabled:opacity-60"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={resetBusy}
                onClick={handleConfirmResetTreasury}
                className="rounded-xl bg-[#9B2C2C] px-4 py-2 text-sm font-bold text-white hover:bg-[#7D2222] disabled:opacity-60"
              >
                {resetBusy ? 'جارٍ تصفير الخزنة...' : 'تأكيد تصفير الخزنة'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
