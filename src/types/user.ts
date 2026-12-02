export type UserRole = 'admin' | 'attendance_staff';

export type AccountStatus = 'نشط' | 'معطل';

export type UserApprovalStatus = 'pending' | 'approved' | 'rejected';

export type AppPageId =
  | 'dashboard'
  | 'students'
  | 'attendance'
  | 'payments'
  | 'alerts'
  | 'recitations'
  | 'competitions'
  | 'treasury'
  | 'users'
  | 'settings';

export interface AppUser {
  id: string;
  fullName: string;
  username: string;
  temporaryPassword?: string;
  role: UserRole;
  status: AccountStatus;
  approvalStatus?: UserApprovalStatus;
  isSystemPrimary?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSession {
  userId: string;
  fullName: string;
  username: string;
  role: UserRole;
}

export interface RolePermissionConfig {
  role: UserRole;
  label: string;
  shortRoleLabel: string;
  defaultPage: AppPageId;
  allowedPages: AppPageId[];
  canManageUsers: boolean;
  canViewStudentDetails: boolean;
  canAddStudents: boolean;
  canEditStudents: boolean;
  canManageMonthlySubscriptions: boolean;
  canRecordAttendance: boolean;
  canRecordSessionPayment: boolean;
  canViewAdminAlerts: boolean;
  canViewUnpaidAlertsBell: boolean;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissionConfig> = {
  admin: {
    role: 'admin',
    label: 'المدير الرئيسي',
    shortRoleLabel: 'مدير الدار',
    defaultPage: 'dashboard',
    allowedPages: [
      'dashboard',
      'students',
      'attendance',
      'payments',
      'recitations',
      'competitions',
      'treasury',
      'users',
      'settings',
    ],
    canManageUsers: true,
    canViewStudentDetails: true,
    canAddStudents: true,
    canEditStudents: true,
    canManageMonthlySubscriptions: true,
    canRecordAttendance: true,
    canRecordSessionPayment: true,
    canViewAdminAlerts: true,
    canViewUnpaidAlertsBell: true,
  },
  attendance_staff: {
    role: 'attendance_staff',
    label: 'مشرف تسجيل الحضور',
    shortRoleLabel: 'تسجيل الحضور',
    defaultPage: 'attendance',
    allowedPages: ['students', 'attendance', 'payments', 'alerts'],
    canManageUsers: false,
    canViewStudentDetails: true,
    canAddStudents: true,
    canEditStudents: false,
    canManageMonthlySubscriptions: true,
    canRecordAttendance: true,
    canRecordSessionPayment: true,
    canViewAdminAlerts: false,
    canViewUnpaidAlertsBell: true,
  },
};

export function canAccessPage(role: UserRole, pageId: string): boolean {
  return ROLE_PERMISSIONS[role].allowedPages.includes(pageId as AppPageId);
}

