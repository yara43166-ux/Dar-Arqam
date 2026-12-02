export type RecitationRequestStatus = 'جديد' | 'مقبول' | 'مرفوض';

export interface RecitationRequest {
  id: string;
  studentId: string;
  studentName: string;
  requestDate: string; // YYYY-MM-DD
  studentNote: string;
  status: RecitationRequestStatus;
  sheikhNote: string;
  trackingCode?: string;
  createdAt: string;
  updatedAt: string;
}
