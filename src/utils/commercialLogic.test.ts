import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PRICING_CONFIG,
  type CommercialUser,
  type DiagnosticCentre,
} from '../types/commercial';
import {
  calculateAddSeatProRataBdt,
  calculateCentrePlanPriceBdt,
  calculatePersonalPlanPriceBdt,
  computeLicenseAccessState,
  staffUsernameToInternalEmail,
} from './commercialLogic';
import {
  claimTrialAction,
  clearCurrentDeviceTrialForTestingAction,
  createCentreStaffAction,
  createSeededCommercialState,
  loginCentreStaffAction,
  reviewPaymentRequestAction,
  submitPaymentRequestAction,
  superAdminApproveCentreTrialAction,
} from './commercialStore';

test('Ultra Report exact Personal and Flexible Diagnostic Centre pricing formulas', () => {
  assert.equal(calculatePersonalPlanPriceBdt('monthly', DEFAULT_PRICING_CONFIG), 120);
  assert.equal(calculatePersonalPlanPriceBdt('yearly', DEFAULT_PRICING_CONFIG), 990);

  // Diagnostic Centre base (2 users): 200/mo, 1500/yr
  assert.equal(calculateCentrePlanPriceBdt(2, 'monthly', DEFAULT_PRICING_CONFIG), 200);
  assert.equal(calculateCentrePlanPriceBdt(2, 'yearly', DEFAULT_PRICING_CONFIG), 1500);

  // Extra users beyond 2: +100/mo or +800/yr per extra user
  assert.equal(calculateCentrePlanPriceBdt(3, 'monthly', DEFAULT_PRICING_CONFIG), 300);
  assert.equal(calculateCentrePlanPriceBdt(3, 'yearly', DEFAULT_PRICING_CONFIG), 2300);
  assert.equal(calculateCentrePlanPriceBdt(5, 'monthly', DEFAULT_PRICING_CONFIG), 500);
  assert.equal(calculateCentrePlanPriceBdt(5, 'yearly', DEFAULT_PRICING_CONFIG), 3900);

  // Pro-rata mid-cycle add-seat pricing (yearly: 800/365 * remaining days; monthly: 100/30 * remaining)
  assert.equal(calculateAddSeatProRataBdt(1, 365, 'yearly', DEFAULT_PRICING_CONFIG), 800);
  assert.equal(calculateAddSeatProRataBdt(2, 15, 'monthly', DEFAULT_PRICING_CONFIG), 100);
});

test('Same-device anti-abuse blocks second 30-day free trial and centre approval unlocks trial', async () => {
  let state = createSeededCommercialState('device_pc_abc123');

  // First 30-day Personal free trial succeeds
  const first = await claimTrialAction(state, {
    accountType: 'personal',
    displayName: 'Dr. First',
    email: 'first@gmail.com',
    phone: '01711111111',
  });
  assert.equal(first.error, undefined);
  assert.equal(first.nextState.currentUser?.status, 'trial');
  state = first.nextState;

  // Second attempt on the SAME deviceHash must be blocked
  const second = await claimTrialAction(state, {
    accountType: 'personal',
    displayName: 'Dr. Second',
    email: 'second@gmail.com',
    phone: '01722222222',
  });
  assert.ok(second.error?.includes('Same-device Free Trial blocked'));

  // Clearing device lock allows a Diagnostic Centre trial request (starts pendingApproval: true)
  state = clearCurrentDeviceTrialForTestingAction(state);
  const centreClaim = await claimTrialAction(state, {
    accountType: 'centre',
    displayName: 'Centre Owner',
    email: 'owner@clinic.com',
    phone: '01811111111',
    centreName: 'Padma Scan',
    requestedSeats: 4,
  });
  assert.equal(centreClaim.error, undefined);
  const ctr = centreClaim.nextState.currentCentre!;
  assert.equal(ctr.pendingApproval, true);
  assert.equal(ctr.maxUsers, 4);

  const preApprove = computeLicenseAccessState(centreClaim.nextState.currentUser, ctr);
  assert.equal(preApprove.canPrintAndCreate, false);

  const approved = superAdminApproveCentreTrialAction(centreClaim.nextState, ctr.id);
  const postApprove = computeLicenseAccessState(approved.currentUser, approved.currentCentre);
  assert.equal(postApprove.canPrintAndCreate, true);
  assert.equal(postApprove.effectiveStatus, 'trial');
});

test('Diagnostic Centre enforces seat limit, email-less staff login, and mid-cycle pro-rata seat upgrade', async () => {
  let state = createSeededCommercialState('dev_host');
  // Centre demo starts with maxUsers = 4 and activeUsersCount = 2 (1 admin + 1 staff dr_farhana)
  const admin = state.users.find((u) => u.role === 'centre_admin')!;
  const centre = state.centres[0];
  state = { ...state, currentUser: admin, currentCentre: centre };

  assert.equal(
    staffUsernameToInternalEmail('ULTRADEMO', 'op_rana'),
    'op_rana@ultrademo.ultra.report'
  );

  // Add 2 more staff (reaches 4/4)
  const s2 = await createCentreStaffAction(state, {
    username: 'op_rana',
    displayName: 'Rana Operator',
    password: 'password123',
  });
  assert.equal(s2.error, undefined);
  state = s2.nextState;

  const s3 = await createCentreStaffAction(state, {
    username: 'dr_mim',
    displayName: 'Dr. Mim',
    password: 'password123',
  });
  assert.equal(s3.error, undefined);
  state = s3.nextState;
  assert.equal(state.currentCentre?.activeUsersCount, 4);

  // 5th user exceeds maxUsers = 4
  const s4 = await createCentreStaffAction(state, {
    username: 'extra_doc',
    displayName: 'Dr. Extra',
    password: 'password123',
  });
  assert.ok(s4.error?.includes('Seat limit reached'));

  // Staff can log in without email using Centre Code + Username + Password
  const staffLogin = await loginCentreStaffAction(state, {
    centreCode: 'ULTRADEMO',
    username: 'op_rana',
    password: 'password123',
  });
  assert.equal(staffLogin.error, undefined);
  assert.equal(staffLogin.nextState.currentUser?.role, 'centre_staff');

  // Admin requests +2 mid-cycle seats -> Super Admin approves -> maxUsers becomes 6
  state = { ...state, currentUser: admin, currentCentre: state.centres[0] };
  const payRes = submitPaymentRequestAction(state, {
    requestType: 'add_seats',
    billingCycle: 'yearly',
    requestedSeats: 2,
    method: 'bKash',
    trxId: 'TRX889900',
    senderPhone: '01811000222',
  });
  assert.equal(payRes.error, undefined);
  const reqId = payRes.nextState.paymentRequests[0].id;
  const approvedState = reviewPaymentRequestAction(payRes.nextState, reqId, true);
  assert.equal(approvedState.centres[0].maxUsers, 6);
});

test('Grace period and expired license state preserve history while soft-locking printing after grace days', () => {
  const now = Date.parse('2026-06-10T12:00:00Z');
  const baseUser: CommercialUser = {
    uid: 'u1',
    role: 'personal',
    displayName: 'Dr. Test',
    email: 't@gmail.com',
    status: 'trial',
    trialEndsAt: '2026-06-09T12:00:00Z', // 1 day past expiry -> inside 3-day grace window
    maxDevices: 2,
    registeredDeviceHashes: [],
    activeSessionTokens: [],
    createdAt: '2026-05-10T12:00:00Z',
  };
  const graceState = computeLicenseAccessState(baseUser, null as DiagnosticCentre | null, now, 3);
  assert.equal(graceState.effectiveStatus, 'grace');
  assert.equal(graceState.canPrintAndCreate, true);

  const expiredUser: CommercialUser = {
    ...baseUser,
    trialEndsAt: '2026-06-01T12:00:00Z', // 9 days overdue -> soft locked
  };
  const lockedState = computeLicenseAccessState(expiredUser, null, now, 3);
  assert.equal(lockedState.effectiveStatus, 'expired');
  assert.equal(lockedState.canPrintAndCreate, false);
});
