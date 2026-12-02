import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { auth, db, getSecondaryAuth, getSecondaryContext } from './config';
import { OperationType, handleFirestoreError } from './errors';
import { clampString, mapUserDocToAppUser } from './mappers';
import { AuthSession, UserRole } from '../types/user';

const STAFF_INTERNAL_DOMAIN = 'staff.dar-alarqam.local';
export const BOOTSTRAP_ADMIN_EMAIL = 'yara43166@gmail.com';
export const AUTHORIZED_ADMIN_EMAILS = [
  'yara43166@gmail.com',
  'am5304551@gmail.com',
] as const;

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (AUTHORIZED_ADMIN_EMAILS as readonly string[]).includes(normalized);
}

function deriveAdminUsername(email?: string | null): string {
  const normalized = (email ?? '').trim().toLowerCase();
  if (normalized === BOOTSTRAP_ADMIN_EMAIL) return 'admin';
  const localPart = normalized
    .split('@')[0]
    ?.replace(/[^a-zA-Z0-9._-]/g, '');
  if (localPart && localPart.length >= 3) {
    return localPart.slice(0, 40);
  }
  return 'admin';
}

export function usernameToInternalEmail(username: string): string {
  const clean = username.trim().toLowerCase();
  return `${clean}@${STAFF_INTERNAL_DOMAIN}`;
}

export function isValidStaffUsername(username: string): boolean {
  return /^[a-zA-Z0-9._-]{3,40}$/.test(username.trim());
}

export async function checkBootstrapInitialized(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'system', 'bootstrap'));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'system/bootstrap');
  }
}

const pendingResolutionByUid = new Map<
  string,
  Promise<{ session: AuthSession | null; reason?: string }>
>();

export async function resolveAuthSessionForUid(
  uid: string
): Promise<{ session: AuthSession | null; reason?: string }> {
  const existing = pendingResolutionByUid.get(uid);
  if (existing) {
    return existing;
  }

  const promise = resolveAuthSessionForUidInternal(uid).finally(() => {
    if (pendingResolutionByUid.get(uid) === promise) {
      pendingResolutionByUid.delete(uid);
    }
  });
  pendingResolutionByUid.set(uid, promise);
  return promise;
}

async function resolveAuthSessionForUidInternal(
  uid: string
): Promise<{ session: AuthSession | null; reason?: string }> {
  let snap;
  try {
    snap = await getDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  const currentFbUser = auth.currentUser;

  const isVerifiedAuthorizedAdmin = Boolean(
    currentFbUser &&
      currentFbUser.uid === uid &&
      currentFbUser.emailVerified &&
      isAuthorizedAdminEmail(currentFbUser.email)
  );

  if (!snap.exists()) {
    // Auto-provision authorized admin when signing in with verified Google email
    if (isVerifiedAuthorizedAdmin && currentFbUser) {
      try {
        const batch = writeBatch(db);
        const bootstrapRef = doc(db, 'system', 'bootstrap');
        const bootstrapSnap = await getDoc(bootstrapRef);
        const shouldBootstrap = !bootstrapSnap.exists();
        if (shouldBootstrap) {
          batch.set(bootstrapRef, {
            initialized_by: uid,
            initialized_at: serverTimestamp(),
          });
        }
        const rawName = clampString(
          currentFbUser.displayName || 'مدير الدار',
          100
        );
        const safeFullName = rawName.length >= 2 ? rawName : 'مدير الدار';
        const derivedUsername = deriveAdminUsername(currentFbUser.email);
        batch.set(doc(db, 'users', uid), {
          id: uid,
          full_name: safeFullName,
          username: derivedUsername,
          role: 'admin',
          is_active: true,
          is_system_primary: shouldBootstrap,
          approval_status: 'approved',
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
        await batch.commit();
        return {
          session: {
            userId: uid,
            fullName: safeFullName,
            username: derivedUsername,
            role: 'admin',
          },
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
      }
    }

    return {
      session: null,
      reason: 'هذا الحساب غير مسجل أو تم حذفه من قبل المدير الرئيسي.',
    };
  }

  const appUser = mapUserDocToAppUser(snap.data() as Record<string, unknown>);

  // Ensure verified authorized admin emails always hold active admin access
  if (isVerifiedAuthorizedAdmin) {
    if (
      appUser.role !== 'admin' ||
      appUser.status === 'معطل' ||
      appUser.approvalStatus !== 'approved'
    ) {
      try {
        await updateDoc(doc(db, 'users', uid), {
          role: 'admin',
          is_active: true,
          approval_status: 'approved',
          updated_at: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    }

    return {
      session: {
        userId: appUser.id,
        fullName: appUser.fullName,
        username: appUser.username,
        role: 'admin',
      },
    };
  }

  if (appUser.approvalStatus === 'pending') {
    return {
      session: null,
      reason:
        'طلب إنشاء حسابك قيد المراجعة وبانتظار موافقة المدير الرئيسي للدار.',
    };
  }
  if (appUser.approvalStatus === 'rejected') {
    return {
      session: null,
      reason: 'تم رفض طلب إنشاء حسابك من قبل المدير الرئيسي.',
    };
  }
  if (appUser.status === 'معطل') {
    return {
      session: null,
      reason: 'تم تعطيل هذا الحساب من قبل المدير الرئيسي ولا يمكنه تسجيل الدخول.',
    };
  }

  return {
    session: {
      userId: appUser.id,
      fullName: appUser.fullName,
      username: appUser.username,
      role: appUser.role,
    },
  };
}

export async function signInWithStaffCredentials(
  usernameInput: string,
  passwordInput: string
): Promise<{ ok: boolean; session?: AuthSession; error?: string }> {
  const cleanUsername = usernameInput.trim().toLowerCase();
  const cleanPassword = passwordInput.trim();

  if (isAuthorizedAdminEmail(cleanUsername)) {
    return {
      ok: false,
      error:
        'هذا البريد الإلكتروني مفعّل للدخول كمدير عبر Google. يرجى الضغط على زر «تسجيل الدخول بحساب Google للمدير» بالأسفل.',
    };
  }

  if (!cleanUsername || !cleanPassword) {
    return {
      ok: false,
      error: 'يرجى إدخال اسم الدخول وكلمة المرور.',
    };
  }

  if (!isValidStaffUsername(cleanUsername)) {
    return {
      ok: false,
      error:
        'اسم الدخول يجب أن يتكون من 3 أحرف على الأقل (أحرف إنجليزية أو أرقام أو . _ -).',
    };
  }

  try {
    const cred = await signInWithEmailAndPassword(
      auth,
      usernameToInternalEmail(cleanUsername),
      cleanPassword
    );
    const resolved = await resolveAuthSessionForUid(cred.user.uid);
    if (!resolved.session) {
      await signOut(auth);
      return {
        ok: false,
        error: resolved.reason ?? 'تعذر التحقق من صلاحية الحساب.',
      };
    }
    return { ok: true, session: resolved.session };
  } catch (error: unknown) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code: string }).code)
        : '';

    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/admin-restricted-operation'
    ) {
      return {
        ok: false,
        error:
          'يرجى تفعيل خيار تسجيل الدخول (Email/Password) من لوحة تحكم Firebase -> Authentication -> Sign-in method، أو تسجيل الدخول بحساب Google للمدير.',
      };
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/user-not-found' ||
      code === 'auth/wrong-password'
    ) {
      return {
        ok: false,
        error: 'اسم الدخول أو كلمة المرور غير صحيحة.',
      };
    }
    if (code === 'auth/too-many-requests') {
      return {
        ok: false,
        error: 'تم تجاوز عدد محاولات الدخول. يرجى المحاولة لاحقًا.',
      };
    }
    return {
      ok: false,
      error: 'تعذر تسجيل الدخول حاليًا. يرجى التحقق من البيانات والمحاولة مجددًا.',
    };
  }
}

export async function submitSupervisorRegistrationRequest(payload: {
  fullName: string;
  username: string;
  password: string;
}): Promise<{ ok: boolean; error?: string }> {
  const cleanName = clampString(payload.fullName.replace(/\s+/g, ' '), 100);
  const cleanUsername = payload.username.trim().toLowerCase();
  const cleanPassword = payload.password.trim();

  if (isAuthorizedAdminEmail(cleanUsername)) {
    return {
      ok: false,
      error:
        'هذا البريد الإلكتروني معتمد بالفعل كمدير. استخدم زر «تسجيل الدخول بحساب Google للمدير» من تبويب تسجيل الدخول.',
    };
  }
  if (cleanName.length < 2) {
    return { ok: false, error: 'يرجى إدخال الاسم الكامل للمشرف (حرفان على الأقل).' };
  }
  if (!isValidStaffUsername(cleanUsername)) {
    return {
      ok: false,
      error:
        'اسم الدخول يجب أن يتكون من 3–40 حرفًا إنجليزيًا أو أرقامًا أو (. _ -) بدون مسافات.',
    };
  }
  if (cleanPassword.length < 6) {
    return {
      ok: false,
      error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.',
    };
  }

  const { secondaryAuth, secondaryDb } = getSecondaryContext();
  let newUid = '';

  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      usernameToInternalEmail(cleanUsername),
      cleanPassword
    );
    newUid = cred.user.uid;
  } catch (error: unknown) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code: string }).code)
        : '';
    if (code === 'auth/email-already-in-use') {
      return {
        ok: false,
        error: 'اسم الدخول مسجل بالفعل. اختر اسم دخول آخر أو استخدم تسجيل الدخول.',
      };
    }
    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/admin-restricted-operation'
    ) {
      return {
        ok: false,
        error:
          'يلزم تفعيل خيار (Email/Password) من Firebase Console -> Authentication -> Sign-in method لتتمكن من تقديم طلبات حساب المشرف.',
      };
    }
    return {
      ok: false,
      error: 'تعذر إرسال طلب إنشاء الحساب. يرجى المحاولة مرة أخرى.',
    };
  }

  try {
    await setDoc(doc(secondaryDb, 'users', newUid), {
      id: newUid,
      full_name: cleanName,
      username: cleanUsername,
      role: 'attendance_staff',
      is_active: false,
      is_system_primary: false,
      approval_status: 'pending',
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${newUid}`);
  } finally {
    await signOut(secondaryAuth).catch(() => undefined);
  }
}

export async function claimInitialAdminWithCredentials(
  fullNameInput: string,
  usernameInput: string,
  passwordInput: string
): Promise<{ ok: boolean; session?: AuthSession; error?: string }> {
  const cleanName = clampString(fullNameInput, 100);
  const cleanUsername = usernameInput.trim().toLowerCase();
  const cleanPassword = passwordInput.trim();

  if (cleanName.length < 2) {
    return { ok: false, error: 'يرجى إدخال اسم المدير (حرفان على الأقل).' };
  }
  if (!isValidStaffUsername(cleanUsername)) {
    return {
      ok: false,
      error: 'اسم الدخول يجب أن يكون بالإنجليزية (3–40 حرفًا مثل admin).',
    };
  }
  if (cleanPassword.length < 6) {
    return { ok: false, error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' };
  }

  const alreadyBootstrapped = await checkBootstrapInitialized();
  if (alreadyBootstrapped) {
    return {
      ok: false,
      error: 'تم تفعيل حساب المدير الرئيسي مسبقًا. استخدم تسجيل الدخول.',
    };
  }

  try {
    const cred = await createUserWithEmailAndPassword(
      auth,
      usernameToInternalEmail(cleanUsername),
      cleanPassword
    );
    const uid = cred.user.uid;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'system', 'bootstrap'), {
        initialized_by: uid,
        initialized_at: serverTimestamp(),
      });
      batch.set(doc(db, 'users', uid), {
        id: uid,
        full_name: cleanName,
        username: cleanUsername,
        role: 'admin',
        is_active: true,
        is_system_primary: true,
        approval_status: 'approved',
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
      await batch.commit();
    } catch (dbErr) {
      handleFirestoreError(dbErr, OperationType.WRITE, `users/${uid}`);
    }

    return {
      ok: true,
      session: {
        userId: uid,
        fullName: cleanName,
        username: cleanUsername,
        role: 'admin',
      },
    };
  } catch (error: unknown) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code: string }).code)
        : '';
    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/admin-restricted-operation'
    ) {
      return {
        ok: false,
        error:
          'يجب تفعيل موفر (Email/Password) من Firebase Console -> Authentication -> Sign-in method أولًا، أو الدخول بحساب Google للمدير.',
      };
    }
    if (code === 'auth/email-already-in-use') {
      return {
        ok: false,
        error: 'اسم الدخول مسجل بالفعل في Firebase Auth. استخدمه لتسجيل الدخول.',
      };
    }
    return { ok: false, error: 'تعذر إنشاء حساب المدير الأول.' };
  }
}

export async function signInAdminWithGoogle(): Promise<{
  ok: boolean;
  session?: AuthSession;
  error?: string;
}> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const resolved = await resolveAuthSessionForUid(cred.user.uid);
    if (!resolved.session) {
      await signOut(auth);
      return {
        ok: false,
        error:
          resolved.reason ??
          'هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة.',
      };
    }
    return { ok: true, session: resolved.session };
  } catch (error: unknown) {
    console.error('Google admin sign-in failed:', error);
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code: string }).code)
        : '';
    const message = error instanceof Error ? error.message : String(error ?? '');

    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      return { ok: false, error: 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.' };
    }
    if (code === 'auth/popup-blocked') {
      return {
        ok: false,
        error:
          'المتصفح منع فتح نافذة Google. يرجى السماح بالنوافذ المنبثقة لهذا الموقع ثم المحاولة مجددًا.',
      };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        ok: false,
        error:
          'نطاق الموقع الحالي غير مضاف في النطاقات المصرح بها داخل إعدادات Firebase Auth.',
      };
    }
    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/admin-restricted-operation'
    ) {
      return {
        ok: false,
        error: 'تسجيل الدخول بحساب Google غير مفعّل في إعدادات Firebase Auth.',
      };
    }
    if (
      message.includes('the client is offline') ||
      message.includes('Cloud Firestore API') ||
      message.includes('PERMISSION_DENIED') ||
      message.includes('unavailable')
    ) {
      return {
        ok: false,
        error:
          'تعذر الاتصال بقاعدة بيانات Firebase للتحقق من صلاحية المدير. تأكد من ربط قاعدة بيانات المشروع وتفعيل Firestore.',
      };
    }
    return { ok: false, error: 'تعذر تسجيل الدخول عبر Google.' };
  }
}

export async function createSupervisorAccountWithAuth(payload: {
  fullName: string;
  username: string;
  temporaryPassword: string;
  role?: UserRole;
  isActive: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const cleanName = clampString(payload.fullName, 100);
  const cleanUsername = payload.username.trim().toLowerCase();
  const cleanPassword = payload.temporaryPassword.trim();
  const targetRole: UserRole =
    payload.role === 'admin' ? 'admin' : 'attendance_staff';

  if (cleanName.length < 2) {
    return { ok: false, error: 'يرجى إدخال الاسم الكامل للمشرف.' };
  }
  if (!isValidStaffUsername(cleanUsername)) {
    return {
      ok: false,
      error: 'اسم الدخول يجب أن يتكون من 3–40 حرفًا إنجليزيًا/أرقام فقط.',
    };
  }
  if (cleanPassword.length < 6) {
    return {
      ok: false,
      error: 'كلمة المرور المؤقتة يجب أن تكون 6 أحرف على الأقل لمتطلبات Firebase Auth.',
    };
  }

  const secondaryAuth = getSecondaryAuth();
  let newUid = '';

  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      usernameToInternalEmail(cleanUsername),
      cleanPassword
    );
    newUid = cred.user.uid;
    await signOut(secondaryAuth);
  } catch (error: unknown) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code: string }).code)
        : '';
    if (code === 'auth/email-already-in-use') {
      return {
        ok: false,
        error: 'اسم الدخول مسجل بالفعل في Firebase Auth، اختر اسم دخول آخر.',
      };
    }
    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/admin-restricted-operation'
    ) {
      return {
        ok: false,
        error:
          'يرجى تفعيل خيار (Email/Password) من Firebase Console -> Authentication -> Sign-in method لتتمكن من إنشاء حسابات المشرفين.',
      };
    }
    return {
      ok: false,
      error: 'تعذر إنشاء بيانات المصادقة لهذا المشرف.',
    };
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', newUid), {
      id: newUid,
      full_name: cleanName,
      username: cleanUsername,
      role: targetRole,
      is_active: payload.isActive,
      is_system_primary: false,
      approval_status: 'approved',
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    await batch.commit();
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${newUid}`);
  }
}

export async function signOutStaff(): Promise<void> {
  await signOut(auth);
}

export function subscribeToAuthSession(
  callback: (state: { ready: boolean; session: AuthSession | null }) => void
): () => void {
  return onAuthStateChanged(auth, async (fbUser) => {
    if (!fbUser) {
      callback({ ready: true, session: null });
      return;
    }
    try {
      const resolved = await resolveAuthSessionForUid(fbUser.uid);
      if (!resolved.session) {
        await signOut(auth);
        callback({ ready: true, session: null });
        return;
      }
      callback({ ready: true, session: resolved.session });
    } catch {
      callback({ ready: true, session: null });
    }
  });
}
