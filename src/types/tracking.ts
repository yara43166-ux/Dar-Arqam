export type UnifiedRequestStatus = 'جديد' | 'مقبول' | 'مرفوض' | 'مسجل';

export type UnifiedRequestKind = 'recitation' | 'competition';

export interface UnifiedStudentRequest {
  id: string;
  kind: UnifiedRequestKind;
  typeLabel: string;
  detailLabel?: string;
  studentId?: string;
  studentName: string;
  requestDate: string; // YYYY-MM-DD
  status: UnifiedRequestStatus;
  sheikhNote: string;
  trackingCode: string;
  updatedAt: string;
}

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function generateSegment(length: number): string {
  const bytes = new Uint8Array(length);
  window.crypto.getRandomValues(bytes);
  let segment = '';
  for (let i = 0; i < length; i += 1) {
    segment += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return segment;
}

/**
 * Generates a cryptographically random, non-guessable, unique tracking code
 * in the format DAR-XXXX-XXXX.
 */
export function generateUniqueTrackingCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = `DAR-${generateSegment(4)}-${generateSegment(4)}`;
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  // Fallback with an extra random segment if collision ever happened
  return `DAR-${generateSegment(4)}-${generateSegment(5)}`;
}

export function normalizeTrackingCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidTrackingCodeFormat(code: string): boolean {
  return /^DAR-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4,5}$/.test(
    code
  );
}
