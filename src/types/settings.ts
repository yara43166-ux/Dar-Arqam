export interface DarSettings {
  darName: string;
  logoDataUrl: string | null;
  whatsappNumber: string;
  phoneNumber1: string;
  phoneNumber2: string;
  phoneNumber3: string;
  boysGroupUrl: string;
  girlsGroupUrl: string;
  monthlyFee: number;
  sessionFee: number;
  specialCaseFee: number;
  updatedAt: string;
}

export const DEFAULT_DAR_SETTINGS: DarSettings = {
  darName: 'دار الأرقم',
  logoDataUrl: null,
  whatsappNumber: '',
  phoneNumber1: '',
  phoneNumber2: '',
  phoneNumber3: '',
  boysGroupUrl: '',
  girlsGroupUrl: '',
  monthlyFee: 0,
  sessionFee: 0,
  specialCaseFee: 0,
  updatedAt: '',
};

export function isValidGroupUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidWhatsappNumber(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  // Accepts digits with optional leading + and spaces/dashes
  return /^\+?[0-9\s-]{8,20}$/.test(trimmed);
}

export function isValidOptionalPhoneNumber(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^\+?[0-9\s\-()]{5,25}$/.test(trimmed);
}
