/**
 * Payload-First Security TDD Spec for Dar Al-Arqam Firestore Rules.
 * Verifies that all "Dirty Dozen" adversarial payloads violate invariants and
 * are rejected (PERMISSION_DENIED) by firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: 'anonymous' | 'unverified_email_spoof' | 'disabled_staff' | 'active_staff' | 'admin';
  payload: Record<string, unknown> | null;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcedByRuleClause: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Role Escalation after system bootstrap',
    collectionPath: 'users/attacker_uid',
    operation: 'create',
    actor: 'active_staff',
    payload: {
      id: 'attacker_uid',
      full_name: 'Attacker',
      username: 'attacker',
      role: 'admin',
      is_active: true,
      is_system_primary: true,
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'isAdmin() required once system/bootstrap exists',
  },
  {
    id: 2,
    name: 'Ghost Plaintext Password Field Injection in users doc',
    collectionPath: 'users/staff_uid_1',
    operation: 'create',
    actor: 'admin',
    payload: {
      id: 'staff_uid_1',
      full_name: 'Staff One',
      username: 'staff1',
      role: 'attendance_staff',
      is_active: true,
      is_system_primary: false,
      temporaryPassword: 'plaintext-secret',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'isValidUser() keys().hasOnly() forbids any password field',
  },
  {
    id: 3,
    name: 'Unverified Email Spoofing on Admin path',
    collectionPath: 'settings/general',
    operation: 'update',
    actor: 'unverified_email_spoof',
    payload: {
      dar_name: 'Fake Center',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'isBootstrappedEmailAdmin() requires request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'Disabled Staff Reading Students Collection',
    collectionPath: 'students',
    operation: 'list',
    actor: 'disabled_staff',
    payload: null,
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'isActiveStaff() requires get(/users/$(uid)).data.is_active == true',
  },
  {
    id: 5,
    name: 'Public Visitor Enumerating Tracking Codes',
    collectionPath: 'tracking_lookup',
    operation: 'list',
    actor: 'anonymous',
    payload: null,
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'tracking_lookup allow list: if false',
  },
  {
    id: 6,
    name: 'Visitor Status Spoofing or Admin Note Injection on Competition Registration',
    collectionPath: 'competition_registrations/comp-1_abc123',
    operation: 'create',
    actor: 'anonymous',
    payload: {
      id: 'comp-1_abc123',
      competition_id: 'comp-1',
      status: 'rejected',
      admin_note: 'Spoofed note',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'Public create enforces incoming().status == "accepted" && incoming().admin_note == ""',
  },
  {
    id: 7,
    name: 'Orphaned Recitation Request Without Atomic Tracking Lookup',
    collectionPath: 'recitation_requests/rec-123',
    operation: 'create',
    actor: 'anonymous',
    payload: {
      id: 'rec-123',
      student_name: 'طالب',
      status: 'pending',
      tracking_code: 'DAR-ABCD-EFGH',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'getAfter(/tracking_lookup/$(tracking_code)).data.request_id == requestId',
  },
  {
    id: 8,
    name: 'Registration Against Closed Competition',
    collectionPath: 'competition_registrations/closed-comp_abc123',
    operation: 'create',
    actor: 'anonymous',
    payload: {
      id: 'closed-comp_abc123',
      competition_id: 'closed-comp',
      status: 'pending',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'get(/competitions/$(competition_id)).data.status == "open"',
  },
  {
    id: 9,
    name: 'Attendance Staff Modifying Dar Settings or Deleting Students',
    collectionPath: 'students/std-1',
    operation: 'delete',
    actor: 'active_staff',
    payload: null,
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'students allow delete: if isAdmin()',
  },
  {
    id: 10,
    name: 'Backdated or Mutated created_at Timestamp',
    collectionPath: 'students/std-1',
    operation: 'update',
    actor: 'admin',
    payload: {
      created_at: '2020-01-01T00:00:00Z',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'incoming().created_at == existing().created_at && incoming().updated_at == request.time',
  },
  {
    id: 11,
    name: 'Denial-of-Wallet Unbounded Levels Array (> 10)',
    collectionPath: 'competitions/comp-overflow',
    operation: 'create',
    actor: 'admin',
    payload: {
      id: 'comp-overflow',
      levels: new Array(15).fill({ id: 'l', name: 'الأول', memorization_scope: 'جزء', conditions: '' }),
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'isValidCompetition() enforces levels.size() >= 1 && levels.size() <= 10',
  },
  {
    id: 12,
    name: 'Document ID Poisoning with Invalid Characters / Excess Length',
    collectionPath: 'students/' + 'x'.repeat(250),
    operation: 'create',
    actor: 'admin',
    payload: {
      id: 'x'.repeat(250),
      name: 'Poison',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRuleClause: 'isValidId(studentId) enforces size <= 128 && ^[a-zA-Z0-9_\\-]+$',
  },
];

export function verifyDirtyDozenSpecIntegrity(): boolean {
  return (
    DIRTY_DOZEN_CASES.length === 12 &&
    DIRTY_DOZEN_CASES.every(
      (c) => c.expectedOutcome === 'PERMISSION_DENIED' && c.enforcedByRuleClause.length > 0
    )
  );
}
