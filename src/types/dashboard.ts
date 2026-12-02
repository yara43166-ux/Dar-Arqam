export interface StatMetric {
  id: string;
  title: string;
  value: string;
  context: string;
  iconName: 'users' | 'userCheck' | 'userX' | 'bookOpen';
  tone: 'green' | 'gold' | 'neutral';
}

export interface DailyAttendancePoint {
  day: string;
  present: number;
  absent: number;
}

export interface QuickActionItem {
  id: string;
  label: string;
  sublabel: string;
  iconName: 'userPlus' | 'clipboardCheck' | 'creditCard' | 'award' | 'bookCheck';
  primary?: boolean;
}

export const QUICK_ACTIONS: QuickActionItem[] = [
  {
    id: 'add-student',
    label: 'إضافة طالب جديد',
    sublabel: 'فتح نموذج القيد',
    iconName: 'userPlus',
    primary: true,
  },
  {
    id: 'mark-attendance',
    label: 'تسجيل حضور اليوم',
    sublabel: 'تحضير الحلقات',
    iconName: 'clipboardCheck',
  },
  {
    id: 'record-payment',
    label: 'تسجيل دفعة',
    sublabel: 'الاشتراكات والمدفوعات',
    iconName: 'creditCard',
  },
  {
    id: 'create-competition',
    label: 'إنشاء مسابقة',
    sublabel: 'مسابقة قرآنية جديدة',
    iconName: 'award',
  },
  {
    id: 'review-recitations',
    label: 'مراجعة طلبات التسميع',
    sublabel: 'عرض الطلبات',
    iconName: 'bookCheck',
  },
];
