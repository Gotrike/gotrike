import { User } from '../services/authService';

export const IDENTITY_NOT_VERIFIED_MESSAGE = 'Your identity card is not verified yet';

export const ID_RESUBMISSION_MESSAGE =
  'Your ID verification was rejected. Please upload your ID again.';

export function isIdentityVerified(user: User | null | undefined): boolean {
  return Boolean(user?.profile?.isVerified);
}

/** User must upload ID photos again (rejected or images missing). */
export function needsIdResubmission(user: User | null | undefined): boolean {
  if (!user?.profile || user.profile.isVerified) return false;
  const p = user.profile;
  return Boolean(p.idNumber && !p.idFrontImageUrl && !p.idBackImageUrl);
}

/** ID photos submitted and awaiting admin review. */
export function isIdPendingReview(user: User | null | undefined): boolean {
  if (!user?.profile || user.profile.isVerified) return false;
  const p = user.profile;
  return Boolean(p.idFrontImageUrl || p.idBackImageUrl);
}

export function extractRejectionReason(message: string): string | undefined {
  const prefix = 'Reason: ';
  const idx = message.indexOf(prefix);
  if (idx === -1) return undefined;
  return message.slice(idx + prefix.length).trim() || undefined;
}
