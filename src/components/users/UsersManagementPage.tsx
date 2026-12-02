import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Lock,
  Pencil,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  UserX,
  Users,
  XCircle,
} from 'lucide-react';
import {
  AccountStatus,
  AppUser,
  ROLE_PERMISSIONS,
} from '../../types/user';
import { UserFormModal, UserFormPayload } from './UserFormModal';
import { DeleteUserModal } from './DeleteUserModal';

interface UsersManagementPageProps {
  users: AppUser[];
  currentUserId: string;
  onCreateUser: (
    payload: UserFormPayload
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateUser: (
    userId: string,
    payload: UserFormPayload
  ) => Promise<void> | void;
  onToggleUserStatus: (userId: string) => Promise<void> | void;
  onApproveSupervisor: (userId: string) => Promise<void> | void;
  onRejectSupervisor: (userId: string) => Promise<void> | void;
  onDeleteUser: (userId: string) => Promise<void> | void;
}

type StatusFilter =
  | 'الكل'
  | AccountStatus
  | 'بانتظار الموافقة'
  | 'مرفوض';

export function UsersManagementPage({
  users,
  currentUserId,
  onCreateUser,
  onUpdateUser,
  onToggleUserStatus,
  onApproveSupervisor,
  onRejectSupervisor,
  onDeleteUser,
}: UsersManagementPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('الكل');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [deletingUser, setDeletingUser] = useState<AppUser | null>(null);

  const pendingUsers = useMemo(
    () => users.filter((u) => u.approvalStatus === 'pending'),
    [users]
  );

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.status === 'نشط').length;
    const disabled = users.filter((u) => u.status === 'معطل').length;
    return { total, active, disabled, pending: pendingUsers.length };
  }, [users, pendingUsers]);

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter((user) => {
      const matchesStatus =
        statusFilter === 'الكل'
          ? true
          : statusFilter === 'بانتظار الموافقة'
          ? user.approvalStatus === 'pending'
          : statusFilter === 'مرفوض'
          ? user.approvalStatus === 'rejected'
          : user.status === statusFilter &&
            user.approvalStatus !== 'pending' &&
            user.approvalStatus !== 'rejected';

      const matchesQuery =
        !query ||
        user.fullName.toLowerCase().includes(query) ||
        user.username.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [users, searchQuery, statusFilter]);

  const handleOpenCreate = () => {
    setFormMode('create');
    setEditingUser(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (user: AppUser) => {
    setFormMode('edit');
    setEditingUser(user);
    setFormOpen(true);
  };

  const handleFormSubmit = async (
    payload: UserFormPayload
  ): Promise<{ ok: boolean; error?: string }> => {
    if (formMode === 'create') {
      const result = await onCreateUser(payload);
      if (!result.ok) {
        return result;
      }
      setFormOpen(false);
      setEditingUser(null);
      return { ok: true };
    }

    if (editingUser) {
      await onUpdateUser(editingUser.id, payload);
    }
    setFormOpen(false);
    setEditingUser(null);
    return { ok: true };
  };

  const handleApprove = async (userId: string) => {
    if (busyUserId) return;
    setBusyUserId(userId);
    try {
      await onApproveSupervisor(userId);
    } finally {
      setBusyUserId(null);
    }
  };

  const handleReject = async (userId: string) => {
    if (busyUserId) return;
    setBusyUserId(userId);
    try {
      await onRejectSupervisor(userId);
    } finally {
      setBusyUserId(null);
    }
  };

  const handleConfirmDelete = async (userId: string) => {
    await onDeleteUser(userId);
    setDeletingUser(null);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
            إدارة المشرفين والصلاحيات
          </h2>
          <p className="mt-1 text-sm text-[#5E6D63]">
            إنشاء حسابات المشرفين ومراجعة طلبات إنشاء الحسابات الجديدة وتفعيلها أو تعطيلها
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#07552F] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#064526] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
        >
          <UserPlus className="h-4 w-4 text-[#C69A42]" />
          <span>إضافة مشرف جديد</span>
        </button>
      </section>

      {/* Pending Supervisor Account Requests */}
      {pendingUsers.length > 0 && (
        <section
          aria-label="طلبات إنشاء حسابات المشرفين"
          className="rounded-2xl border border-[#C69A42]/70 bg-white overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[#EFE8D5] bg-[#FAF2DF]/70 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#07552F] text-white">
                <Clock className="h-4 w-4 text-[#C69A42]" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#07552F]">
                  طلبات إنشاء حسابات المشرفين (بانتظار الموافقة)
                </h3>
                <p className="text-xs text-[#5E6D63]">
                  لا يمكن لمقدم الطلب تسجيل الدخول حتى يوافق المدير الرئيسي ويفعّل الحساب.
                </p>
              </div>
            </div>
            <span className="rounded-lg bg-[#07552F] px-2.5 py-1 text-xs font-extrabold text-white tabular-nums">
              {pendingUsers.length} طلب
            </span>
          </div>

          <ul className="divide-y divide-[#F2ECE0]">
            {pendingUsers.map((applicant) => {
              const isBusy = busyUserId === applicant.id;
              return (
                <li
                  key={applicant.id}
                  className="p-4 sm:px-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between hover:bg-[#FCF8EE]/60 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm sm:text-base font-extrabold text-[#16241B]">
                        {applicant.fullName}
                      </span>
                      <span
                        dir="ltr"
                        className="rounded-md border border-[#E5DEC9] bg-[#FCF8EE] px-2 py-0.5 font-mono text-xs font-bold text-[#34463A]"
                      >
                        {applicant.username}
                      </span>
                    </div>
                    <p className="text-xs text-[#647167]">
                      طلب حساب مشرف حضور · بانتظار موافقة المدير الرئيسي
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApprove(applicant.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#053E22] disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      <Check className="h-3.5 w-3.5 text-[#C69A42]" />
                      <span>موافقة وتفعيل</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReject(applicant.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5B8B8] bg-white px-3.5 py-2 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>رفض الطلب</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E5DEC9] bg-white p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#647167]">إجمالي الحسابات</p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#16241B] tabular-nums">
              {stats.total}
            </p>
            {stats.pending > 0 && (
              <p className="mt-1 text-xs font-bold text-[#967023]">
                منها {stats.pending} بانتظار الموافقة
              </p>
            )}
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF2DF] text-[#07552F]">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5DEC9] bg-white p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#647167]">حسابات نشطة</p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#07552F] tabular-nums">
              {stats.active}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#07552F]">
            <UserCheck className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5DEC9] bg-white p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#647167]">حسابات معطلة / معلقة</p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#9B2C2C] tabular-nums">
              {stats.disabled}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FDF2F2] text-[#9B2C2C]">
            <UserX className="h-5 w-5" />
          </div>
        </div>
      </section>

      {/* Search & Status Filter + Users Table */}
      <section className="rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#EFE8D5] bg-[#FCF8EE] flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A877E]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم المشرف أو اسم الدخول..."
              className="w-full rounded-xl border border-[#E5DEC9] bg-white pr-10 pl-3.5 py-2 text-sm text-[#16241B] placeholder:text-[#8E9B92] focus:border-[#07552F] focus:outline-none"
            />
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1 self-start lg:self-auto"
            role="group"
            aria-label="تصفية حسب حالة الحساب"
          >
            {(
              [
                'الكل',
                'نشط',
                'معطل',
                'بانتظار الموافقة',
                'مرفوض',
              ] as StatusFilter[]
            ).map((tab) => {
              const active = statusFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#07552F] text-white'
                      : 'text-[#4B5B50] hover:bg-[#FAF2DF] hover:text-[#07552F]'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#EFE8D5] bg-[#FCF8EE]/60 text-xs font-bold text-[#647167]">
                <th className="py-3.5 px-5 whitespace-nowrap">اسم المشرف</th>
                <th className="py-3.5 px-4 whitespace-nowrap">اسم الدخول</th>
                <th className="py-3.5 px-4 whitespace-nowrap">أمان كلمة المرور</th>
                <th className="py-3.5 px-4 whitespace-nowrap">الصلاحية</th>
                <th className="py-3.5 px-4 whitespace-nowrap">حالة الحساب</th>
                <th className="py-3.5 px-5 whitespace-nowrap text-left">
                  الإجراءات
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2ECE0] text-sm">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 px-5 text-center text-sm text-[#647167]"
                  >
                    لا توجد حسابات مطابقة للبحث الحالي.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const isAdmin = user.role === 'admin';
                  const isPrimary = Boolean(user.isSystemPrimary);
                  const isSelf = user.id === currentUserId;
                  const isPending = user.approvalStatus === 'pending';
                  const isRejected = user.approvalStatus === 'rejected';

                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-[#FAF2DF]/35 transition-colors"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                              isAdmin
                                ? 'bg-[#07552F] border-[#C69A42]/60 text-white'
                                : 'bg-[#FAF2DF] border-[#E5DEC9] text-[#07552F]'
                            }`}
                          >
                            {isAdmin ? (
                              <ShieldCheck className="h-4 w-4 text-[#C69A42]" />
                            ) : (
                              <UserCog className="h-4 w-4" />
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-[#16241B]">
                              {user.fullName}
                              {isSelf && (
                                <span className="mr-1.5 text-xs font-semibold text-[#967023]">
                                  (الحالي)
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td
                        className="py-3.5 px-4 font-mono text-xs font-semibold text-[#34463A] whitespace-nowrap"
                        dir="ltr"
                      >
                        <span className="inline-block text-right">
                          {user.username}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E6D63]">
                          <Lock className="h-3.5 w-3.5 text-[#07552F]" />
                          <span>
                            {isPrimary
                              ? 'محمية للنظام'
                              : 'مشفرة عبر Firebase Auth'}
                          </span>
                        </span>
                      </td>

                      <td
                        className={`py-3.5 px-4 font-bold whitespace-nowrap ${
                          isAdmin ? 'text-[#07552F]' : 'text-[#967023]'
                        }`}
                      >
                        {ROLE_PERMISSIONS[user.role].label}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isPending ? (
                          <span className="inline-flex items-center rounded-lg bg-[#FAF2DF] px-2.5 py-0.5 text-xs font-bold text-[#967023]">
                            بانتظار الموافقة
                          </span>
                        ) : isRejected ? (
                          <span className="inline-flex items-center rounded-lg bg-[#FDF2F2] px-2.5 py-0.5 text-xs font-bold text-[#9B2C2C]">
                            مرفوض
                          </span>
                        ) : user.status === 'نشط' ? (
                          <span className="font-bold text-[#07552F]">نشط</span>
                        ) : (
                          <span className="font-bold text-[#9B2C2C]">معطل</span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 whitespace-nowrap text-left">
                        {isPrimary ? (
                          <span className="text-xs font-semibold text-[#7A877E]">
                            الحساب الرئيسي للدار
                          </span>
                        ) : isPending || isRejected ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleApprove(user.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#07552F] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                            >
                              <Check className="h-3.5 w-3.5 text-[#C69A42]" />
                              <span>موافقة وتفعيل</span>
                            </button>

                            {isPending && (
                              <button
                                type="button"
                                onClick={() => handleReject(user.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E5B8B8] bg-white px-2.5 py-1.5 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors whitespace-nowrap shrink-0"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>رفض</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setDeletingUser(user)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5B8B8] bg-white px-2.5 py-1.5 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors whitespace-nowrap shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>حذف</span>
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(user)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>تعديل</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleUserStatus(user.id)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                                user.status === 'نشط'
                                  ? 'border-[#E5DEC9] bg-white text-[#967023] hover:bg-[#FAF2DF]'
                                  : 'border-[#07552F]/25 bg-[#EAF4EE] text-[#07552F] hover:bg-[#DCEEE3]'
                              }`}
                            >
                              <Power className="h-3.5 w-3.5" />
                              <span>
                                {user.status === 'نشط' ? 'تعطيل' : 'تفعيل'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeletingUser(user)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5B8B8] bg-white px-2.5 py-1.5 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors whitespace-nowrap shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>حذف</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Role Permissions Reference Cards */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E5DEC9] bg-white p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-[#07552F]">
            <ShieldCheck className="h-5 w-5 text-[#C69A42]" />
            <h3 className="text-sm font-extrabold">
              صلاحيات المدير الرئيسي (Admin)
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-[#4B5B50]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#07552F]" />
              <span>الوصول الكامل لجميع صفحات لوحة التحكم والإحصائيات.</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#07552F]" />
              <span>
                اعتماد أو رفض طلبات المشرفين وإدارة الحسابات وتفعيلها أو تعطيلها.
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-[#E5DEC9] bg-white p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-[#967023]">
            <UserCog className="h-5 w-5 text-[#967023]" />
            <h3 className="text-sm font-extrabold">
              صلاحيات مشرف تسجيل الحضور
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-[#4B5B50]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#07552F]" />
              <span>
                الوصول إلى لوحة مصغرة تضم: إدارة الطلاب، الحضور والغياب،
                الاشتراكات والمدفوعات، والإنذارات.
              </span>
            </li>
            <li className="flex items-center gap-2">
              <UserX className="h-4 w-4 shrink-0 text-[#9B2C2C]" />
              <span>
                ممنوع من الدخول إلى المسابقات أو طلبات التسميع أو إدارة
                المشرفين أو الإعدادات أو تعديل الصلاحيات.
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* Modals */}
      <UserFormModal
        isOpen={formOpen}
        mode={formMode}
        initialUser={editingUser}
        existingUsers={users}
        onClose={() => {
          setFormOpen(false);
          setEditingUser(null);
        }}
        onSubmit={handleFormSubmit}
      />

      <DeleteUserModal
        user={deletingUser}
        onClose={() => setDeletingUser(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
