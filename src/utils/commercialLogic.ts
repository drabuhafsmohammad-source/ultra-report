import {
  DEFAULT_PRICING_CONFIG,
  type BillingCycle,
  type CommercialUser,
  type DiagnosticCentre,
  type LicenseAccessState,
  type LicenseStatus,
  type PricingConfig,
} from '../types/commercial';

const MS_PER_DAY = 86400000;

export function calculatePersonalPlanPriceBdt(
  cycle: BillingCycle,
  pricing: PricingConfig = DEFAULT_PRICING_CONFIG
): number {
  return cycle === 'yearly' ? pricing.personalYearlyBdt : pricing.personalMonthlyBdt;
}

export function calculateCentrePlanPriceBdt(
  seats: number,
  cycle: BillingCycle,
  pricing: PricingConfig = DEFAULT_PRICING_CONFIG
): number {
  const safeSeats = Math.max(pricing.minCentreSeats, Math.round(seats));
  const extraSeats = Math.max(0, safeSeats - pricing.centreBaseIncludedSeats);
  if (cycle === 'yearly') {
    return Math.round(
      pricing.centreBaseYearlyBdt + extraSeats * pricing.centreExtraSeatYearlyBdt
    );
  }
  return Math.round(
    pricing.centreBaseMonthlyBdt + extraSeats * pricing.centreExtraSeatMonthlyBdt
  );
}

/**
 * Computes mid-cycle pro-rata charge when a Diagnostic Centre increases maxUsers by additionalSeats.
 */
export function calculateAddSeatProRataBdt(
  additionalSeats: number,
  remainingDays: number,
  cycle: BillingCycle = 'monthly',
  pricing: PricingConfig = DEFAULT_PRICING_CONFIG
): number {
  const cleanSeats = Math.max(1, Math.round(additionalSeats));
  const clampedDays = Math.max(1, Math.round(remainingDays));
  const raw =
    cycle === 'yearly'
      ? cleanSeats * (clampedDays / 365) * pricing.centreExtraSeatYearlyBdt
      : cleanSeats * (clampedDays / 30) * pricing.centreExtraSeatMonthlyBdt;
  // Minimum 50 BDT administrative floor for tiny remainder
  return Math.max(50, Math.round(raw));
}

export function normalizeCentreCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

export function normalizeStaffUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
}

export function staffUsernameToInternalEmail(centreCode: string, username: string): string {
  const cleanCode = normalizeCentreCode(centreCode).toLowerCase() || 'centre';
  const cleanUser = normalizeStaffUsername(username) || 'staff';
  return `${cleanUser}@${cleanCode}.ultra.report`;
}

export function computeLicenseAccessState(
  user: CommercialUser | null,
  centre: DiagnosticCentre | null,
  nowMs: number = Date.now(),
  graceDays: number = DEFAULT_PRICING_CONFIG.graceDays
): LicenseAccessState {
  if (!user) {
    return {
      effectiveStatus: 'expired',
      daysRemaining: 0,
      canPrintAndCreate: false,
      isExpiringSoon: false,
      inGracePeriod: false,
      lockReason: 'Sign in to access Ultra Report.',
    };
  }

  if (user.role === 'super_admin') {
    return {
      effectiveStatus: 'active',
      daysRemaining: 9999,
      canPrintAndCreate: true,
      isExpiringSoon: false,
      inGracePeriod: false,
    };
  }

  if (user.disabled) {
    return {
      effectiveStatus: 'suspended',
      daysRemaining: 0,
      canPrintAndCreate: false,
      isExpiringSoon: false,
      inGracePeriod: false,
      lockReason: 'This user account has been disabled by your administrator.',
    };
  }

  const isCentreMember = user.role === 'centre_admin' || user.role === 'centre_staff';
  const targetStatus: LicenseStatus = isCentreMember && centre ? centre.status : user.status;
  const subEndStr = isCentreMember && centre ? centre.subscriptionEndsAt : user.subscriptionEndsAt;
  const trialEndStr = isCentreMember && centre ? centre.trialEndsAt : user.trialEndsAt;

  if (isCentreMember && centre?.pendingApproval) {
    return {
      effectiveStatus: 'trial',
      daysRemaining: 0,
      canPrintAndCreate: false,
      isExpiringSoon: false,
      inGracePeriod: false,
      lockReason:
        'Your Diagnostic Centre 30-day trial request is awaiting Super Admin verification.',
    };
  }

  if (targetStatus === 'suspended') {
    return {
      effectiveStatus: 'suspended',
      daysRemaining: 0,
      canPrintAndCreate: false,
      isExpiringSoon: false,
      inGracePeriod: false,
      lockReason: 'Account suspended. Please contact Ultra Report support.',
    };
  }

  const deadlineStr = subEndStr || trialEndStr;
  if (!deadlineStr) {
    return {
      effectiveStatus: 'expired',
      daysRemaining: 0,
      canPrintAndCreate: false,
      isExpiringSoon: false,
      inGracePeriod: false,
      lockReason: 'No active trial or subscription found.',
    };
  }

  const deadlineMs = Date.parse(deadlineStr);
  if (Number.isNaN(deadlineMs)) {
    return {
      effectiveStatus: 'expired',
      daysRemaining: 0,
      canPrintAndCreate: false,
      isExpiringSoon: false,
      inGracePeriod: false,
      lockReason: 'Invalid subscription expiry date.',
    };
  }

  const diffMs = deadlineMs - nowMs;
  const daysRemaining = Math.ceil(diffMs / MS_PER_DAY);

  if (diffMs >= 0) {
    const baseStatus: LicenseStatus = subEndStr && targetStatus === 'active' ? 'active' : 'trial';
    return {
      effectiveStatus: baseStatus,
      daysRemaining,
      canPrintAndCreate: true,
      isExpiringSoon: daysRemaining <= 7,
      inGracePeriod: false,
    };
  }

  // Expired: check grace window (only allow printing during graceDays after expiry)
  const overdueDays = Math.abs(Math.floor(diffMs / MS_PER_DAY));
  if (overdueDays <= graceDays) {
    return {
      effectiveStatus: 'grace',
      daysRemaining: 0,
      canPrintAndCreate: true,
      isExpiringSoon: true,
      inGracePeriod: true,
      lockReason: `Your plan expired ${overdueDays === 0 ? 'today' : `${overdueDays} day(s) ago`}. Renew within ${Math.max(1, graceDays - overdueDays)} day(s) to avoid print lock.`,
    };
  }

  return {
    effectiveStatus: 'expired',
    daysRemaining: 0,
    canPrintAndCreate: false,
    isExpiringSoon: false,
    inGracePeriod: false,
    lockReason:
      'Your 30-day free trial / subscription has ended. Old reports stay safe for viewing & backup — renew anytime to continue printing.',
  };
}

export function generateActivationCodeString(prefix = 'ULTRA'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const block = () =>
    Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `${prefix}-${block()}-${block()}`;
}
