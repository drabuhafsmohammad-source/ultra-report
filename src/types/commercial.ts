export type AccountRole = 'super_admin' | 'personal' | 'centre_admin' | 'centre_staff';

export type LicenseStatus = 'trial' | 'active' | 'grace' | 'expired' | 'suspended';

export type BillingCycle = 'monthly' | 'yearly';

export interface PricingConfig {
  personalMonthlyBdt: number;
  personalYearlyBdt: number;
  centreBaseMonthlyBdt: number;       // Includes up to centreBaseIncludedSeats (2 users)
  centreBaseYearlyBdt: number;        // Includes up to centreBaseIncludedSeats (2 users)
  centreBaseIncludedSeats: number;
  centreExtraSeatMonthlyBdt: number;  // Per extra user beyond included 2 seats
  centreExtraSeatYearlyBdt: number;   // Per extra user/year beyond included 2 seats
  minCentreSeats: number;
  trialDays: number;
  graceDays: number;
  personalMaxDevices: number;
  bkashNumber: string;
  nagadNumber: string;
}

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  personalMonthlyBdt: 120,
  personalYearlyBdt: 990,
  centreBaseMonthlyBdt: 200,
  centreBaseYearlyBdt: 1500,
  centreBaseIncludedSeats: 2,
  centreExtraSeatMonthlyBdt: 100,
  centreExtraSeatYearlyBdt: 800,
  minCentreSeats: 2,
  trialDays: 30,
  graceDays: 3,
  personalMaxDevices: 2,
  bkashNumber: '01XXXXXXXXX',
  nagadNumber: '01XXXXXXXXX',
};

export interface CommercialUser {
  uid: string;
  role: AccountRole;
  displayName: string;
  email: string;
  phone?: string;
  username?: string;
  centreId?: string;
  status: LicenseStatus;
  billingCycle?: BillingCycle;
  trialStartedAt?: string;
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  maxDevices: number;
  registeredDeviceHashes: string[];
  activeSessionTokens: string[];
  disabled?: boolean;
  createdAt: string;
}

export interface DiagnosticCentre {
  id: string;
  name: string;
  centreCode: string;
  phone: string;
  adminUid: string;
  maxUsers: number;
  activeUsersCount: number;
  status: LicenseStatus;
  billingCycle?: BillingCycle;
  trialStartedAt?: string;
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  pendingApproval?: boolean;
  createdAt: string;
}

export interface CentreStaffRecord {
  uid: string;
  centreId: string;
  username: string;
  displayName: string;
  passwordHint?: string; // Sandbox testing helper only; never used when Firebase Worker is active
  disabled: boolean;
  createdAt: string;
}

export interface PaymentRequestRecord {
  id: string;
  uid: string;
  requesterName: string;
  requesterEmail: string;
  centreId?: string;
  centreName?: string;
  accountType: 'personal' | 'centre';
  requestType: 'new' | 'renew' | 'add_seats';
  billingCycle: BillingCycle;
  requestedSeats: number; // total seats for new/renew, or +additional seats for add_seats
  amountBdt: number;
  method: 'bKash' | 'Nagad';
  trxId: string;
  senderPhone?: string;
  status: 'pending' | 'approved' | 'rejected';
  note?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface ActivationCodeRecord {
  code: string;
  accountType: 'personal' | 'centre';
  days: number;
  seats: number;
  usedByUid?: string;
  usedAt?: string;
  createdAt: string;
}

export interface DeviceTrialRecord {
  deviceHash: string;
  firstUsedAt: string;
  firstUid: string;
  accountType: 'personal' | 'centre';
  blocked: boolean;
}

export interface LicenseAccessState {
  effectiveStatus: LicenseStatus;
  daysRemaining: number;
  canPrintAndCreate: boolean;
  isExpiringSoon: boolean;
  inGracePeriod: boolean;
  lockReason?: string;
}

export interface CommercialStateSnapshot {
  mode: 'sandbox' | 'firebase';
  enforceLoginGate: boolean;
  currentUser: CommercialUser | null;
  currentCentre: DiagnosticCentre | null;
  currentDeviceHash: string;
  currentSessionToken: string;
  pricing: PricingConfig;
  broadcastNotice: string;
  users: CommercialUser[];
  centres: DiagnosticCentre[];
  staff: CentreStaffRecord[];
  paymentRequests: PaymentRequestRecord[];
  activationCodes: ActivationCodeRecord[];
  trialDevices: DeviceTrialRecord[];
}
