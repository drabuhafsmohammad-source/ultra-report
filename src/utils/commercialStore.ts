import {
  DEFAULT_PRICING_CONFIG,
  type ActivationCodeRecord,
  type BillingCycle,
  type CentreStaffRecord,
  type CommercialStateSnapshot,
  type CommercialUser,
  type DeviceTrialRecord,
  type DiagnosticCentre,
  type PaymentRequestRecord,
  type PricingConfig,
} from '../types/commercial';
import {
  calculateAddSeatProRataBdt,
  calculateCentrePlanPriceBdt,
  calculatePersonalPlanPriceBdt,
  computeLicenseAccessState,
  generateActivationCodeString,
  normalizeCentreCode,
  normalizeStaffUsername,
} from './commercialLogic';
import {
  callWorkerApi,
  claimTrialDirectInFirestore,
  clearOfflineLicenseCache,
  fetchCommercialProfileFromFirestore,
  fetchSuperAdminCollectionsFromFirestore,
  getWorkerBaseUrl,
  isFirebaseConfigured,
  saveOfflineLicenseCache,
  signInWithEmailFirebase,
  signInWithGoogleFirebase,
  signOutFirebase,
  signUpWithEmailFirebase,
  upsertFirestoreDoc,
} from './firebaseClient';

const SUPER_ADMIN_EMAIL = 'drabuhafsmohammad@gmail.com';

function persistToFirestore(
  mode: CommercialStateSnapshot['mode'],
  writes: Array<[collectionName: string, docId: string, data: unknown]>
): void {
  if (mode !== 'firebase' || writes.length === 0) return;
  void Promise.all(
    writes.map(([col, docId, data]) =>
      upsertFirestoreDoc(col, docId, data as Record<string, unknown>)
    )
  ).catch((err) => {
    console.warn('Firestore sync failed:', err);
  });
}

const SANDBOX_STORAGE_KEY = 'ultra_report_commercial_sandbox_v1';
const MS_PER_DAY = 86400000;

function addDaysIsoFromNow(days: number): string {
  return new Date(Date.now() + days * MS_PER_DAY).toISOString();
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createSeededCommercialState(deviceHash = 'dev_sandbox_host'): CommercialStateSnapshot {
  const nowIso = new Date().toISOString();
  const trialEnd = addDaysIsoFromNow(27);
  const yearEnd = addDaysIsoFromNow(240);

  const superAdmin: CommercialUser = {
    uid: 'uid_super_admin',
    role: 'super_admin',
    displayName: 'Platform Owner (Super Admin)',
    email: 'owner@ultra.report',
    status: 'active',
    maxDevices: 10,
    registeredDeviceHashes: [deviceHash],
    activeSessionTokens: ['sess_super'],
    createdAt: nowIso,
  };

  const personalDemo: CommercialUser = {
    uid: 'uid_personal_demo',
    role: 'personal',
    displayName: 'Dr. Mahmudul Hasan (Personal)',
    email: 'dr.mahmudul@gmail.com',
    phone: '01711000111',
    status: 'trial',
    trialStartedAt: nowIso,
    trialEndsAt: trialEnd,
    maxDevices: DEFAULT_PRICING_CONFIG.personalMaxDevices,
    registeredDeviceHashes: ['dev_demo_personal_pc'],
    activeSessionTokens: ['sess_personal_1'],
    createdAt: nowIso,
  };

  const centreAdminDemo: CommercialUser = {
    uid: 'uid_centre_admin_demo',
    role: 'centre_admin',
    displayName: 'Labaid USG Admin',
    email: 'admin@labaid-demo.com',
    phone: '01811000222',
    centreId: 'centre_demo_1',
    status: 'active',
    billingCycle: 'yearly',
    subscriptionEndsAt: yearEnd,
    maxDevices: 3,
    registeredDeviceHashes: ['dev_demo_centre_admin'],
    activeSessionTokens: ['sess_centre_admin'],
    createdAt: nowIso,
  };

  const centreStaffDemoUser: CommercialUser = {
    uid: 'uid_staff_demo_1',
    role: 'centre_staff',
    displayName: 'Dr. Farhana Yasmin',
    email: 'dr_farhana@ultrademo.ultra.report',
    username: 'dr_farhana',
    centreId: 'centre_demo_1',
    status: 'active',
    maxDevices: 2,
    registeredDeviceHashes: [],
    activeSessionTokens: [],
    createdAt: nowIso,
  };

  const centreDemo: DiagnosticCentre = {
    id: 'centre_demo_1',
    name: 'Metro Diagnostic & USG Centre',
    centreCode: 'ULTRADEMO',
    phone: '01811000222',
    adminUid: 'uid_centre_admin_demo',
    maxUsers: 4,
    activeUsersCount: 2, // 1 admin + 1 staff
    status: 'active',
    billingCycle: 'yearly',
    subscriptionEndsAt: yearEnd,
    pendingApproval: false,
    createdAt: nowIso,
  };

  const staffDemo: CentreStaffRecord = {
    uid: 'uid_staff_demo_1',
    centreId: 'centre_demo_1',
    username: 'dr_farhana',
    displayName: 'Dr. Farhana Yasmin',
    passwordHint: '123456',
    disabled: false,
    createdAt: nowIso,
  };

  const samplePayment: PaymentRequestRecord = {
    id: 'pay_demo_1',
    uid: 'uid_personal_demo',
    requesterName: 'Dr. Mahmudul Hasan',
    requesterEmail: 'dr.mahmudul@gmail.com',
    accountType: 'personal',
    requestType: 'renew',
    billingCycle: 'yearly',
    requestedSeats: 1,
    amountBdt: DEFAULT_PRICING_CONFIG.personalYearlyBdt,
    method: 'bKash',
    trxId: 'BKS9X42DEMO',
    senderPhone: '01711000111',
    status: 'pending',
    createdAt: nowIso,
  };

  return {
    mode: isFirebaseConfigured() ? 'firebase' : 'sandbox',
    enforceLoginGate: isFirebaseConfigured(),
    currentUser: null,
    currentCentre: null,
    currentDeviceHash: deviceHash,
    currentSessionToken: genId('sess'),
    pricing: { ...DEFAULT_PRICING_CONFIG },
    broadcastNotice: '',
    users: [superAdmin, personalDemo, centreAdminDemo, centreStaffDemoUser],
    centres: [centreDemo],
    staff: [staffDemo],
    paymentRequests: [samplePayment],
    activationCodes: [],
    trialDevices: [
      {
        deviceHash: 'dev_demo_personal_pc',
        firstUsedAt: nowIso,
        firstUid: 'uid_personal_demo',
        accountType: 'personal',
        blocked: false,
      },
    ],
  };
}

export function loadCommercialState(deviceHash: string): CommercialStateSnapshot {
  if (isFirebaseConfigured()) {
    return createSeededCommercialState(deviceHash);
  }
  try {
    const raw = localStorage.getItem(SANDBOX_STORAGE_KEY);
    if (!raw) {
      const seeded = createSeededCommercialState(deviceHash);
      saveCommercialState(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<CommercialStateSnapshot>;
    const seeded = createSeededCommercialState(deviceHash);
    const merged: CommercialStateSnapshot = {
      ...seeded,
      ...parsed,
      mode: 'sandbox',
      currentDeviceHash: deviceHash,
      pricing: { ...DEFAULT_PRICING_CONFIG, ...(parsed.pricing ?? {}) },
      users: Array.isArray(parsed.users) ? parsed.users : seeded.users,
      centres: Array.isArray(parsed.centres) ? parsed.centres : seeded.centres,
      staff: Array.isArray(parsed.staff) ? parsed.staff : seeded.staff,
      paymentRequests: Array.isArray(parsed.paymentRequests)
        ? parsed.paymentRequests
        : seeded.paymentRequests,
      activationCodes: Array.isArray(parsed.activationCodes) ? parsed.activationCodes : [],
      trialDevices: Array.isArray(parsed.trialDevices) ? parsed.trialDevices : seeded.trialDevices,
    };
    if (merged.currentUser) {
      merged.currentUser =
        merged.users.find((u) => u.uid === merged.currentUser?.uid) ?? merged.currentUser;
      merged.currentCentre = merged.currentUser.centreId
        ? merged.centres.find((c) => c.id === merged.currentUser?.centreId) ?? null
        : null;
    }
    return merged;
  } catch {
    return createSeededCommercialState(deviceHash);
  }
}

export function saveCommercialState(state: CommercialStateSnapshot): void {
  if (state.mode === 'firebase') return;
  try {
    localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function syncCurrentReferences(state: CommercialStateSnapshot): CommercialStateSnapshot {
  const currentUser = state.currentUser
    ? state.users.find((u) => u.uid === state.currentUser?.uid) ?? null
    : null;
  const currentCentre =
    currentUser?.centreId
      ? state.centres.find((c) => c.id === currentUser.centreId) ?? null
      : null;
  return {
    ...state,
    currentUser,
    currentCentre,
  };
}

export async function hydrateCommercialSessionAction(
  state: CommercialStateSnapshot,
  fb: { uid: string; email: string; displayName: string; emailVerified?: boolean }
): Promise<{
  nextState: CommercialStateSnapshot;
  needsOnboarding?: boolean;
}> {
  const profile = await fetchCommercialProfileFromFirestore(fb.uid);
  const pricing = profile.pricing ?? state.pricing;
  const isSuperAdminEmail = fb.email.toLowerCase() === SUPER_ADMIN_EMAIL;

  if (!profile.user && !isSuperAdminEmail) {
    const tempUser: CommercialUser = {
      uid: fb.uid,
      role: 'personal',
      displayName: fb.displayName,
      email: fb.email,
      status: 'expired',
      maxDevices: pricing.personalMaxDevices,
      registeredDeviceHashes: [state.currentDeviceHash],
      activeSessionTokens: [state.currentSessionToken],
      createdAt: new Date().toISOString(),
    };
    return {
      nextState: {
        ...state,
        currentUser: tempUser,
        currentCentre: null,
        pricing,
      },
      needsOnboarding: true,
    };
  }

  const resolvedUser: CommercialUser =
    profile.user ??
    {
      uid: fb.uid,
      role: 'super_admin',
      displayName: fb.displayName || 'Super Admin',
      email: fb.email,
      status: 'active',
      maxDevices: 10,
      registeredDeviceHashes: [state.currentDeviceHash],
      activeSessionTokens: [state.currentSessionToken],
      createdAt: new Date().toISOString(),
    };

  if (resolvedUser.role === 'super_admin' || isSuperAdminEmail) {
    const adminCollections = await fetchSuperAdminCollectionsFromFirestore({ pageSize: 50 });
    return {
      nextState: {
        ...state,
        users: adminCollections.users,
        centres: adminCollections.centres,
        paymentRequests: adminCollections.paymentRequests,
        activationCodes: adminCollections.activationCodes,
        trialDevices: adminCollections.trialDevices,
        pricing: adminCollections.pricing ?? pricing,
        currentUser: resolvedUser,
        currentCentre: null,
      },
    };
  }

  const access = computeLicenseAccessState(
    resolvedUser,
    profile.centre,
    Date.now(),
    pricing.graceDays
  );
  saveOfflineLicenseCache({
    uid: resolvedUser.uid,
    role: resolvedUser.role,
    centreId: resolvedUser.centreId,
    effectiveStatus: access.effectiveStatus,
    validUntilServerMs: Date.now() + 72 * 3600 * 1000,
    cachedAtMs: Date.now(),
  });

  return {
    nextState: {
      ...state,
      currentUser: resolvedUser,
      currentCentre: profile.centre,
      pricing,
    },
  };
}

export async function loadMoreSuperAdminRecordsAction(
  state: CommercialStateSnapshot,
  pageSize: number
): Promise<{ nextState: CommercialStateSnapshot; error?: string }> {
  if (state.mode !== 'firebase') {
    return { nextState: state };
  }
  try {
    const adminCollections = await fetchSuperAdminCollectionsFromFirestore({ pageSize });
    return {
      nextState: {
        ...state,
        users: adminCollections.users,
        centres: adminCollections.centres,
        paymentRequests: adminCollections.paymentRequests,
        activationCodes: adminCollections.activationCodes,
        trialDevices: adminCollections.trialDevices,
        pricing: adminCollections.pricing ?? state.pricing,
      },
    };
  } catch (err) {
    return { nextState: state, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function loginDoctorGoogleAction(
  state: CommercialStateSnapshot
): Promise<{ nextState: CommercialStateSnapshot; needsOnboarding?: boolean; error?: string }> {
  if (state.mode === 'firebase') {
    try {
      const fb = await signInWithGoogleFirebase();
      const hydrated = await hydrateCommercialSessionAction(state, fb);
      if (
        !hydrated.needsOnboarding &&
        getWorkerBaseUrl() &&
        hydrated.nextState.currentUser?.role !== 'super_admin'
      ) {
        try {
          await callWorkerApi('/api/session/heartbeat', {
            deviceHash: state.currentDeviceHash,
            sessionToken: state.currentSessionToken,
          });
        } catch (hbErr) {
          const msg = hbErr instanceof Error ? hbErr.message : String(hbErr);
          if (/device|limit|blocked|revoked|suspended/i.test(msg)) {
            return { nextState: state, error: msg };
          }
          // Ignore Worker Admin SDK not-configured / transient errors when Firestore session is already valid
        }
      }
      return hydrated;
    } catch (err) {
      return { nextState: state, error: err instanceof Error ? err.message : String(err) };
    }
  }

  return { nextState: state, needsOnboarding: true };
}

export async function loginDoctorEmailAction(
  state: CommercialStateSnapshot,
  params: { email: string; password: string; isSignUp: boolean; displayName?: string }
): Promise<{
  nextState: CommercialStateSnapshot;
  needsOnboarding?: boolean;
  notice?: string;
  error?: string;
}> {
  const email = params.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { nextState: state, error: 'Please enter a valid email address.' };
  }
  if (params.password.length < 6) {
    return { nextState: state, error: 'Password must be at least 6 characters.' };
  }

  if (state.mode === 'firebase') {
    try {
      if (params.isSignUp) {
        const created = await signUpWithEmailFirebase(email, params.password);
        const tempUser: CommercialUser = {
          uid: created.uid,
          role: 'personal',
          displayName: params.displayName?.trim() || email.split('@')[0],
          email: created.email,
          status: 'expired',
          maxDevices: state.pricing.personalMaxDevices,
          registeredDeviceHashes: [state.currentDeviceHash],
          activeSessionTokens: [state.currentSessionToken],
          createdAt: new Date().toISOString(),
        };
        return {
          nextState: { ...state, currentUser: tempUser, currentCentre: null },
          needsOnboarding: true,
          notice: 'Verification email sent. Choose Personal or Diagnostic Centre below.',
        };
      }
      const res = await signInWithEmailFirebase(email, params.password);
      if (!res.emailVerified) {
        return {
          nextState: state,
          error: 'Please verify your email inbox link before starting a trial or signing in.',
        };
      }
      return await hydrateCommercialSessionAction(state, res);
    } catch (err) {
      return { nextState: state, error: err instanceof Error ? err.message : String(err) };
    }
  }

  // Sandbox mode
  const existing = state.users.find((u) => u.email.toLowerCase() === email);
  if (params.isSignUp) {
    if (existing) {
      return { nextState: state, error: 'An account with this email already exists. Please Sign In.' };
    }
    const newUser: CommercialUser = {
      uid: genId('uid'),
      role: 'personal',
      displayName: params.displayName?.trim() || email.split('@')[0],
      email,
      status: 'expired',
      maxDevices: state.pricing.personalMaxDevices,
      registeredDeviceHashes: [state.currentDeviceHash],
      activeSessionTokens: [state.currentSessionToken],
      createdAt: new Date().toISOString(),
    };
    const nextState: CommercialStateSnapshot = {
      ...state,
      users: [...state.users, newUser],
      currentUser: newUser,
      currentCentre: null,
    };
    saveCommercialState(nextState);
    return { nextState, needsOnboarding: true };
  }

  if (!existing) {
    return { nextState: state, error: 'No account found with this email in Sandbox.' };
  }
  const regResult = registerDeviceOnUser(state, existing);
  if (regResult.error) return { nextState: state, error: regResult.error };
  saveCommercialState(regResult.nextState);
  return { nextState: regResult.nextState };
}

export async function loginCentreStaffAction(
  state: CommercialStateSnapshot,
  params: { centreCode: string; username: string; password: string }
): Promise<{ nextState: CommercialStateSnapshot; error?: string }> {
  const code = normalizeCentreCode(params.centreCode);
  const uname = normalizeStaffUsername(params.username);
  if (!code || !uname || !params.password) {
    return { nextState: state, error: 'Please fill in Centre Code, Username, and Password.' };
  }

  if (state.mode === 'firebase') {
    try {
      const internalEmail = `${uname}@${code.toLowerCase()}.ultra.report`;
      const res = await signInWithEmailFirebase(internalEmail, params.password);
      const profile = await fetchCommercialProfileFromFirestore(res.uid);
      if (!profile.user) {
        return { nextState: state, error: 'Staff profile missing. Contact your Centre Admin.' };
      }
      return {
        nextState: {
          ...state,
          currentUser: profile.user,
          currentCentre: profile.centre,
          pricing: profile.pricing ?? state.pricing,
        },
      };
    } catch (err) {
      return { nextState: state, error: err instanceof Error ? err.message : String(err) };
    }
  }

  const centre = state.centres.find((c) => c.centreCode.toUpperCase() === code);
  if (!centre) {
    return { nextState: state, error: `Diagnostic Centre "${code}" not found.` };
  }
  const staffRec = state.staff.find(
    (s) => s.centreId === centre.id && s.username.toLowerCase() === uname
  );
  if (!staffRec) {
    return { nextState: state, error: `Username "${uname}" not found for ${centre.name}.` };
  }
  if (staffRec.passwordHint && staffRec.passwordHint !== params.password) {
    return { nextState: state, error: 'Incorrect password.' };
  }
  const staffUser = state.users.find((u) => u.uid === staffRec.uid);
  if (!staffUser) {
    return { nextState: state, error: 'Staff account record missing.' };
  }
  if (staffRec.disabled || staffUser.disabled) {
    return { nextState: state, error: 'Your staff account has been disabled by the Centre Admin.' };
  }

  const nextState: CommercialStateSnapshot = {
    ...state,
    currentUser: staffUser,
    currentCentre: centre,
  };
  saveCommercialState(nextState);
  return { nextState };
}

function registerDeviceOnUser(
  state: CommercialStateSnapshot,
  user: CommercialUser,
  replaceOldest = false
): { nextState: CommercialStateSnapshot; error?: string } {
  const alreadyKnown = user.registeredDeviceHashes.includes(state.currentDeviceHash);
  if (user.role === 'personal' && !alreadyKnown) {
    if (user.registeredDeviceHashes.length >= user.maxDevices && !replaceOldest) {
      return {
        nextState: state,
        error: `Device limit (${user.maxDevices}) reached for ${user.displayName}. Ask Super Admin to Reset Device Lock or choose another account.`,
      };
    }
  }

  const updatedHashes = alreadyKnown
    ? user.registeredDeviceHashes
    : replaceOldest
      ? [...user.registeredDeviceHashes.slice(1), state.currentDeviceHash]
      : [...user.registeredDeviceHashes, state.currentDeviceHash];

  const updatedUser: CommercialUser = {
    ...user,
    registeredDeviceHashes: updatedHashes,
    activeSessionTokens: [state.currentSessionToken],
  };

  const nextUsers = state.users.map((u) => (u.uid === updatedUser.uid ? updatedUser : u));
  const nextState = syncCurrentReferences({
    ...state,
    users: nextUsers,
    currentUser: updatedUser,
  });
  return { nextState };
}

export async function claimTrialAction(
  state: CommercialStateSnapshot,
  params: {
    accountType: 'personal' | 'centre';
    displayName: string;
    email: string;
    phone: string;
    centreName?: string;
    requestedSeats?: number;
  }
): Promise<{ nextState: CommercialStateSnapshot; error?: string }> {
  if (state.mode === 'firebase') {
    const uid = state.currentUser?.uid;
    if (!uid) {
      return { nextState: state, error: 'Please sign in first.' };
    }
    try {
      if (getWorkerBaseUrl()) {
        try {
          const data = await callWorkerApi<{
            user: CommercialUser;
            centre: DiagnosticCentre | null;
          }>('/api/trial/claim', {
            ...params,
            deviceHash: state.currentDeviceHash,
            sessionToken: state.currentSessionToken,
          });
          return {
            nextState: {
              ...state,
              currentUser: data.user,
              currentCentre: data.centre,
            },
          };
        } catch (workerErr) {
          const msg = workerErr instanceof Error ? workerErr.message : String(workerErr);
          if (/already claimed|blocked/i.test(msg)) {
            return { nextState: state, error: msg };
          }
          // Fall back to direct Firestore trial creation if Worker Admin SDK secrets are not configured yet
        }
      }

      const data = await claimTrialDirectInFirestore({
        uid,
        accountType: params.accountType,
        displayName: params.displayName,
        email: params.email || state.currentUser?.email || '',
        phone: params.phone,
        centreName: params.centreName,
        requestedSeats: params.requestedSeats,
        deviceHash: state.currentDeviceHash,
        sessionToken: state.currentSessionToken,
        trialDays: state.pricing.trialDays,
        personalMaxDevices: state.pricing.personalMaxDevices,
        minCentreSeats: state.pricing.minCentreSeats,
      });
      return {
        nextState: {
          ...state,
          currentUser: data.user,
          currentCentre: data.centre,
        },
      };
    } catch (err) {
      return { nextState: state, error: err instanceof Error ? err.message : String(err) };
    }
  }

  // Sandbox anti-abuse check: block repeat free trial from the same deviceHash
  const existingDevice = state.trialDevices.find(
    (d) => d.deviceHash === state.currentDeviceHash
  );
  if (existingDevice) {
    return {
      nextState: state,
      error:
        'Same-device Free Trial blocked: a 30-day free trial was already claimed on this PC/browser. Please upgrade or contact Super Admin.',
    };
  }

  const nowIso = new Date().toISOString();
  const trialEnd = addDaysIsoFromNow(state.pricing.trialDays);
  const uid = state.currentUser?.uid || genId('uid');

  const deviceRecord: DeviceTrialRecord = {
    deviceHash: state.currentDeviceHash,
    firstUsedAt: nowIso,
    firstUid: uid,
    accountType: params.accountType,
    blocked: false,
  };

  if (params.accountType === 'personal') {
    const newUser: CommercialUser = {
      uid,
      role: 'personal',
      displayName: params.displayName.trim() || 'Doctor',
      email: params.email.trim().toLowerCase(),
      phone: params.phone.trim(),
      status: 'trial',
      trialStartedAt: nowIso,
      trialEndsAt: trialEnd,
      maxDevices: state.pricing.personalMaxDevices,
      registeredDeviceHashes: [state.currentDeviceHash],
      activeSessionTokens: [state.currentSessionToken],
      createdAt: nowIso,
    };
    const nextUsers = state.users.some((u) => u.uid === uid)
      ? state.users.map((u) => (u.uid === uid ? newUser : u))
      : [...state.users, newUser];
    const nextState: CommercialStateSnapshot = {
      ...state,
      users: nextUsers,
      trialDevices: [...state.trialDevices, deviceRecord],
      currentUser: newUser,
      currentCentre: null,
    };
    saveCommercialState(nextState);
    return { nextState };
  }

  const seats = Math.max(state.pricing.minCentreSeats, params.requestedSeats ?? 2);
  const centreId = genId('centre');
  const codeBase = normalizeCentreCode(params.centreName || 'ULTRA').slice(0, 6) || 'ULTRA';
  const centreCode = `${codeBase}${Math.floor(10 + Math.random() * 89)}`;

  const newCentre: DiagnosticCentre = {
    id: centreId,
    name: params.centreName?.trim() || 'Diagnostic Centre',
    centreCode,
    phone: params.phone.trim(),
    adminUid: uid,
    maxUsers: seats,
    activeUsersCount: 1,
    status: 'trial',
    trialStartedAt: nowIso,
    trialEndsAt: trialEnd,
    pendingApproval: true, // Hybrid rule: Diagnostic Centres wait 1-click Super Admin verification
    createdAt: nowIso,
  };

  const adminUser: CommercialUser = {
    uid,
    role: 'centre_admin',
    displayName: params.displayName.trim() || 'Centre Admin',
    email: params.email.trim().toLowerCase(),
    phone: params.phone.trim(),
    centreId,
    status: 'trial',
    trialStartedAt: nowIso,
    trialEndsAt: trialEnd,
    maxDevices: seats,
    registeredDeviceHashes: [state.currentDeviceHash],
    activeSessionTokens: [state.currentSessionToken],
    createdAt: nowIso,
  };

  const nextUsers = state.users.some((u) => u.uid === uid)
    ? state.users.map((u) => (u.uid === uid ? adminUser : u))
    : [...state.users, adminUser];

  const nextState: CommercialStateSnapshot = {
    ...state,
    users: nextUsers,
    centres: [...state.centres, newCentre],
    trialDevices: [...state.trialDevices, deviceRecord],
    currentUser: adminUser,
    currentCentre: newCentre,
  };
  saveCommercialState(nextState);
  return { nextState };
}

export function switchSandboxRole(
  state: CommercialStateSnapshot,
  uid: string | null
): CommercialStateSnapshot {
  if (uid === null) {
    const next = { ...state, currentUser: null, currentCentre: null };
    saveCommercialState(next);
    return next;
  }
  const user = state.users.find((u) => u.uid === uid) ?? null;
  const centre =
    user?.centreId ? state.centres.find((c) => c.id === user.centreId) ?? null : null;
  const next = { ...state, currentUser: user, currentCentre: centre };
  saveCommercialState(next);
  return next;
}

export async function logoutCommercialAction(
  state: CommercialStateSnapshot
): Promise<CommercialStateSnapshot> {
  clearOfflineLicenseCache();
  await signOutFirebase();
  const next = { ...state, currentUser: null, currentCentre: null };
  saveCommercialState(next);
  return next;
}

export async function createCentreStaffAction(
  state: CommercialStateSnapshot,
  params: { username: string; displayName: string; password: string }
): Promise<{ nextState: CommercialStateSnapshot; error?: string }> {
  const centre = state.currentCentre;
  if (!centre) return { nextState: state, error: 'No Diagnostic Centre selected.' };

  const uname = normalizeStaffUsername(params.username);
  if (uname.length < 3) {
    return { nextState: state, error: 'Username must be at least 3 letters/numbers.' };
  }
  if (params.password.length < 6) {
    return { nextState: state, error: 'Password must be at least 6 characters.' };
  }

  if (state.mode === 'firebase') {
    try {
      await callWorkerApi('/api/staff/create', {
        centreId: centre.id,
        username: uname,
        displayName: params.displayName.trim() || uname,
        password: params.password,
      });
      const profile = await fetchCommercialProfileFromFirestore(state.currentUser!.uid);
      return {
        nextState: {
          ...state,
          currentUser: profile.user,
          currentCentre: profile.centre,
        },
      };
    } catch (err) {
      return { nextState: state, error: err instanceof Error ? err.message : String(err) };
    }
  }

  const activeStaff = state.staff.filter((s) => s.centreId === centre.id && !s.disabled);
  // Centre Admin + active Staff combined cannot exceed centre.maxUsers
  const usedSeats = 1 + activeStaff.length;
  if (usedSeats >= centre.maxUsers) {
    return {
      nextState: state,
      error: `Seat limit reached (${usedSeats}/${centre.maxUsers}). Click "Add Extra Users" to expand capacity.`,
    };
  }

  if (state.staff.some((s) => s.centreId === centre.id && s.username === uname)) {
    return { nextState: state, error: `Username "${uname}" already exists in this centre.` };
  }

  const nowIso = new Date().toISOString();
  const staffUid = genId('staff');
  const newStaffUser: CommercialUser = {
    uid: staffUid,
    role: 'centre_staff',
    displayName: params.displayName.trim() || uname,
    email: `${uname}@${centre.centreCode.toLowerCase()}.ultra.report`,
    username: uname,
    centreId: centre.id,
    status: centre.status,
    subscriptionEndsAt: centre.subscriptionEndsAt,
    trialEndsAt: centre.trialEndsAt,
    maxDevices: 2,
    registeredDeviceHashes: [],
    activeSessionTokens: [],
    createdAt: nowIso,
  };
  const newStaffRecord: CentreStaffRecord = {
    uid: staffUid,
    centreId: centre.id,
    username: uname,
    displayName: newStaffUser.displayName,
    passwordHint: params.password,
    disabled: false,
    createdAt: nowIso,
  };
  const updatedCentre: DiagnosticCentre = {
    ...centre,
    activeUsersCount: usedSeats + 1,
  };
  const nextState = syncCurrentReferences({
    ...state,
    users: [...state.users, newStaffUser],
    staff: [...state.staff, newStaffRecord],
    centres: state.centres.map((c) => (c.id === centre.id ? updatedCentre : c)),
  });
  saveCommercialState(nextState);
  return { nextState };
}

export async function resetStaffPasswordAction(
  state: CommercialStateSnapshot,
  staffUid: string,
  newPassword: string
): Promise<{ nextState: CommercialStateSnapshot; error?: string }> {
  if (newPassword.length < 6) {
    return { nextState: state, error: 'Password must be at least 6 characters.' };
  }
  if (state.mode === 'firebase') {
    try {
      await callWorkerApi('/api/staff/reset-password', { staffUid, newPassword });
      return { nextState: state };
    } catch (err) {
      return { nextState: state, error: err instanceof Error ? err.message : String(err) };
    }
  }
  const nextState: CommercialStateSnapshot = {
    ...state,
    staff: state.staff.map((s) => (s.uid === staffUid ? { ...s, passwordHint: newPassword } : s)),
  };
  saveCommercialState(nextState);
  return { nextState };
}

export function toggleStaffDisabledAction(
  state: CommercialStateSnapshot,
  staffUid: string
): { nextState: CommercialStateSnapshot; error?: string } {
  const target = state.staff.find((s) => s.uid === staffUid);
  const centre = target ? state.centres.find((c) => c.id === target.centreId) : null;
  if (!target || !centre) return { nextState: state, error: 'Staff record not found.' };

  const nextDisabled = !target.disabled;
  const activeCountBefore =
    1 + state.staff.filter((s) => s.centreId === centre.id && !s.disabled).length;
  if (!nextDisabled && activeCountBefore >= centre.maxUsers) {
    return {
      nextState: state,
      error: `Cannot re-enable: ${activeCountBefore}/${centre.maxUsers} seats are already in use.`,
    };
  }

  const nextStaff = state.staff.map((s) =>
    s.uid === staffUid ? { ...s, disabled: nextDisabled } : s
  );
  const nextActiveCount =
    1 + nextStaff.filter((s) => s.centreId === centre.id && !s.disabled).length;
  const nextState = syncCurrentReferences({
    ...state,
    staff: nextStaff,
    users: state.users.map((u) => (u.uid === staffUid ? { ...u, disabled: nextDisabled } : u)),
    centres: state.centres.map((c) =>
      c.id === centre.id ? { ...c, activeUsersCount: nextActiveCount } : c
    ),
  });
  saveCommercialState(nextState);
  return { nextState };
}

export function submitPaymentRequestAction(
  state: CommercialStateSnapshot,
  params: {
    requestType: 'new' | 'renew' | 'add_seats';
    billingCycle: BillingCycle;
    requestedSeats: number;
    method: 'bKash' | 'Nagad';
    trxId: string;
    senderPhone: string;
  }
): { nextState: CommercialStateSnapshot; error?: string } {
  const user = state.currentUser;
  if (!user) return { nextState: state, error: 'Please sign in first.' };
  const cleanTrx = params.trxId.trim().toUpperCase();
  if (cleanTrx.length < 5) {
    return { nextState: state, error: 'Please enter a valid bKash/Nagad Transaction ID (TrxID).' };
  }

  const isCentre = user.role === 'centre_admin' || user.role === 'centre_staff';
  const centre = isCentre && user.centreId ? state.centres.find((c) => c.id === user.centreId) : null;

  let amountBdt = 0;
  if (!isCentre) {
    amountBdt = calculatePersonalPlanPriceBdt(params.billingCycle, state.pricing);
  } else if (params.requestType === 'add_seats' && centre) {
    const access = computeLicenseAccessState(user, centre, Date.now(), state.pricing.graceDays);
    amountBdt = calculateAddSeatProRataBdt(
      params.requestedSeats,
      Math.max(1, access.daysRemaining || 30),
      centre.billingCycle || params.billingCycle,
      state.pricing
    );
  } else {
    amountBdt = calculateCentrePlanPriceBdt(params.requestedSeats, params.billingCycle, state.pricing);
  }

  const req: PaymentRequestRecord = {
    id: genId('pay'),
    uid: user.uid,
    requesterName: user.displayName,
    requesterEmail: user.email,
    centreId: centre?.id,
    centreName: centre?.name,
    accountType: isCentre ? 'centre' : 'personal',
    requestType: params.requestType,
    billingCycle: params.billingCycle,
    requestedSeats: params.requestedSeats,
    amountBdt,
    method: params.method,
    trxId: cleanTrx,
    senderPhone: params.senderPhone.trim(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  const nextState: CommercialStateSnapshot = {
    ...state,
    paymentRequests: [req, ...state.paymentRequests],
  };
  saveCommercialState(nextState);
  persistToFirestore(state.mode, [['paymentRequests', req.id, req]]);
  return { nextState };
}

export function reviewPaymentRequestAction(
  state: CommercialStateSnapshot,
  requestId: string,
  approve: boolean
): CommercialStateSnapshot {
  const req = state.paymentRequests.find((r) => r.id === requestId);
  if (!req || req.status !== 'pending') return state;

  const nowIso = new Date().toISOString();
  const nextRequests = state.paymentRequests.map((r) =>
    r.id === requestId
      ? { ...r, status: approve ? ('approved' as const) : ('rejected' as const), reviewedAt: nowIso }
      : r
  );

  const updatedReq = nextRequests.find((r) => r.id === requestId)!;

  if (!approve) {
    const next = { ...state, paymentRequests: nextRequests };
    saveCommercialState(next);
    persistToFirestore(state.mode, [['paymentRequests', updatedReq.id, updatedReq]]);
    return next;
  }

  const addDays = req.billingCycle === 'yearly' ? 365 : 30;
  let nextUsers = state.users;
  let nextCentres = state.centres;

  if (req.accountType === 'centre' && req.centreId) {
    const centre = state.centres.find((c) => c.id === req.centreId);
    if (centre) {
      const baseMs =
        centre.subscriptionEndsAt && Date.parse(centre.subscriptionEndsAt) > Date.now()
          ? Date.parse(centre.subscriptionEndsAt)
          : Date.now();
      const newExpiry =
        req.requestType === 'add_seats' && centre.subscriptionEndsAt
          ? centre.subscriptionEndsAt
          : new Date(baseMs + addDays * MS_PER_DAY).toISOString();
      const nextMaxUsers =
        req.requestType === 'add_seats'
          ? centre.maxUsers + req.requestedSeats
          : Math.max(state.pricing.minCentreSeats, req.requestedSeats);

      nextCentres = state.centres.map((c) =>
        c.id === centre.id
          ? {
              ...c,
              status: 'active',
              pendingApproval: false,
              billingCycle: req.requestType === 'add_seats' ? c.billingCycle || req.billingCycle : req.billingCycle,
              maxUsers: nextMaxUsers,
              subscriptionEndsAt: newExpiry,
            }
          : c
      );
      nextUsers = state.users.map((u) =>
        u.centreId === centre.id
          ? { ...u, status: 'active', subscriptionEndsAt: newExpiry }
          : u
      );
    }
  } else {
    const targetUser = state.users.find((u) => u.uid === req.uid);
    if (targetUser) {
      const baseMs =
        targetUser.subscriptionEndsAt && Date.parse(targetUser.subscriptionEndsAt) > Date.now()
          ? Date.parse(targetUser.subscriptionEndsAt)
          : Date.now();
      const newExpiry = new Date(baseMs + addDays * MS_PER_DAY).toISOString();
      nextUsers = state.users.map((u) =>
        u.uid === req.uid
          ? {
              ...u,
              status: 'active',
              billingCycle: req.billingCycle,
              subscriptionEndsAt: newExpiry,
            }
          : u
      );
    }
  }

  const nextState = syncCurrentReferences({
    ...state,
    paymentRequests: nextRequests,
    users: nextUsers,
    centres: nextCentres,
  });
  saveCommercialState(nextState);
  const writes: Array<[string, string, unknown]> = [['paymentRequests', updatedReq.id, updatedReq]];
  if (req.accountType === 'centre' && req.centreId) {
    const updatedCentre = nextCentres.find((c) => c.id === req.centreId);
    if (updatedCentre) writes.push(['centres', updatedCentre.id, updatedCentre]);
    for (const u of nextUsers) {
      if (u.centreId === req.centreId) writes.push(['users', u.uid, u]);
    }
  } else {
    const updatedUser = nextUsers.find((u) => u.uid === req.uid);
    if (updatedUser) writes.push(['users', updatedUser.uid, updatedUser]);
  }
  persistToFirestore(state.mode, writes);
  return nextState;
}

export function redeemActivationCodeAction(
  state: CommercialStateSnapshot,
  rawCode: string
): { nextState: CommercialStateSnapshot; error?: string } {
  const user = state.currentUser;
  if (!user) return { nextState: state, error: 'Please sign in first.' };
  const cleanCode = rawCode.trim().toUpperCase();
  const codeRec = state.activationCodes.find((c) => c.code === cleanCode);
  if (!codeRec) {
    return { nextState: state, error: 'Activation code not found.' };
  }
  if (codeRec.usedByUid) {
    return { nextState: state, error: 'This activation code has already been redeemed.' };
  }

  const nowIso = new Date().toISOString();
  const expiry = addDaysIsoFromNow(codeRec.days);
  const nextCodes = state.activationCodes.map((c) =>
    c.code === cleanCode ? { ...c, usedByUid: user.uid, usedAt: nowIso } : c
  );

  let nextUsers = state.users;
  let nextCentres = state.centres;

  if (codeRec.accountType === 'centre' && user.centreId) {
    nextCentres = state.centres.map((c) =>
      c.id === user.centreId
        ? {
            ...c,
            status: 'active',
            pendingApproval: false,
            maxUsers: Math.max(c.maxUsers, codeRec.seats),
            subscriptionEndsAt: expiry,
          }
        : c
    );
    nextUsers = state.users.map((u) =>
      u.centreId === user.centreId ? { ...u, status: 'active', subscriptionEndsAt: expiry } : u
    );
  } else {
    nextUsers = state.users.map((u) =>
      u.uid === user.uid ? { ...u, status: 'active', subscriptionEndsAt: expiry } : u
    );
  }

  const nextState = syncCurrentReferences({
    ...state,
    activationCodes: nextCodes,
    users: nextUsers,
    centres: nextCentres,
  });
  saveCommercialState(nextState);
  return { nextState };
}

export function generateActivationCodeAction(
  state: CommercialStateSnapshot,
  params: { accountType: 'personal' | 'centre'; days: number; seats: number }
): { nextState: CommercialStateSnapshot; code: string } {
  const code = generateActivationCodeString('ULTRA');
  const rec: ActivationCodeRecord = {
    code,
    accountType: params.accountType,
    days: params.days,
    seats: params.accountType === 'centre' ? Math.max(state.pricing.minCentreSeats, params.seats) : 1,
    createdAt: new Date().toISOString(),
  };
  const nextState: CommercialStateSnapshot = {
    ...state,
    activationCodes: [rec, ...state.activationCodes],
  };
  saveCommercialState(nextState);
  persistToFirestore(state.mode, [['activationCodes', rec.code, rec]]);
  return { nextState, code };
}

export function superAdminApproveCentreTrialAction(
  state: CommercialStateSnapshot,
  centreId: string
): CommercialStateSnapshot {
  const trialEnd = addDaysIsoFromNow(state.pricing.trialDays);
  const nowIso = new Date().toISOString();
  const nextCentres = state.centres.map((c) =>
    c.id === centreId
      ? {
          ...c,
          status: 'trial' as const,
          pendingApproval: false,
          trialStartedAt: nowIso,
          trialEndsAt: trialEnd,
        }
      : c
  );
  const nextUsers = state.users.map((u) =>
    u.centreId === centreId
      ? { ...u, status: 'trial' as const, trialStartedAt: nowIso, trialEndsAt: trialEnd }
      : u
  );
  const nextState = syncCurrentReferences({
    ...state,
    centres: nextCentres,
    users: nextUsers,
  });
  saveCommercialState(nextState);
  const writes: Array<[string, string, unknown]> = [];
  const updatedCentre = nextCentres.find((c) => c.id === centreId);
  if (updatedCentre) writes.push(['centres', updatedCentre.id, updatedCentre]);
  for (const u of nextUsers) {
    if (u.centreId === centreId) writes.push(['users', u.uid, u]);
  }
  persistToFirestore(state.mode, writes);
  return nextState;
}

export function superAdminExtendOrUpdateAction(
  state: CommercialStateSnapshot,
  params: {
    targetKind: 'user' | 'centre';
    targetId: string;
    addDays?: number;
    setMaxSeats?: number;
    suspend?: boolean;
    resetDeviceLock?: boolean;
  }
): CommercialStateSnapshot {
  let nextUsers = state.users;
  let nextCentres = state.centres;

  if (params.targetKind === 'centre') {
    const centre = state.centres.find((c) => c.id === params.targetId);
    if (centre) {
      const baseMs =
        centre.subscriptionEndsAt && Date.parse(centre.subscriptionEndsAt) > Date.now()
          ? Date.parse(centre.subscriptionEndsAt)
          : centre.trialEndsAt && Date.parse(centre.trialEndsAt) > Date.now()
            ? Date.parse(centre.trialEndsAt)
            : Date.now();
      const newExpiry =
        params.addDays !== undefined
          ? new Date(baseMs + params.addDays * MS_PER_DAY).toISOString()
          : centre.subscriptionEndsAt;

      nextCentres = state.centres.map((c) =>
        c.id === centre.id
          ? {
              ...c,
              ...(params.addDays !== undefined
                ? { status: 'active' as const, pendingApproval: false, subscriptionEndsAt: newExpiry }
                : {}),
              ...(params.setMaxSeats !== undefined
                ? { maxUsers: Math.max(state.pricing.minCentreSeats, params.setMaxSeats) }
                : {}),
              ...(params.suspend !== undefined
                ? { status: params.suspend ? ('suspended' as const) : ('active' as const) }
                : {}),
            }
          : c
      );
      nextUsers = state.users.map((u) =>
        u.centreId === centre.id
          ? {
              ...u,
              ...(params.addDays !== undefined
                ? { status: 'active' as const, subscriptionEndsAt: newExpiry }
                : {}),
              ...(params.suspend !== undefined
                ? { status: params.suspend ? ('suspended' as const) : ('active' as const) }
                : {}),
            }
          : u
      );
    }
  } else {
    const target = state.users.find((u) => u.uid === params.targetId);
    if (target) {
      const baseMs =
        target.subscriptionEndsAt && Date.parse(target.subscriptionEndsAt) > Date.now()
          ? Date.parse(target.subscriptionEndsAt)
          : target.trialEndsAt && Date.parse(target.trialEndsAt) > Date.now()
            ? Date.parse(target.trialEndsAt)
            : Date.now();
      const newExpiry =
        params.addDays !== undefined
          ? new Date(baseMs + params.addDays * MS_PER_DAY).toISOString()
          : target.subscriptionEndsAt;

      nextUsers = state.users.map((u) =>
        u.uid === target.uid
          ? {
              ...u,
              ...(params.addDays !== undefined
                ? { status: 'active' as const, subscriptionEndsAt: newExpiry }
                : {}),
              ...(params.suspend !== undefined
                ? { status: params.suspend ? ('suspended' as const) : ('active' as const) }
                : {}),
              ...(params.resetDeviceLock ? { registeredDeviceHashes: [] } : {}),
            }
          : u
      );
    }
  }

  const nextState = syncCurrentReferences({
    ...state,
    users: nextUsers,
    centres: nextCentres,
  });
  saveCommercialState(nextState);
  const writes: Array<[string, string, unknown]> = [];
  if (params.targetKind === 'centre') {
    const updatedCentre = nextCentres.find((c) => c.id === params.targetId);
    if (updatedCentre) writes.push(['centres', updatedCentre.id, updatedCentre]);
    for (const u of nextUsers) {
      if (u.centreId === params.targetId) writes.push(['users', u.uid, u]);
    }
  } else {
    const updatedUser = nextUsers.find((u) => u.uid === params.targetId);
    if (updatedUser) writes.push(['users', updatedUser.uid, updatedUser]);
  }
  persistToFirestore(state.mode, writes);
  return nextState;
}

export function updatePricingConfigAction(
  state: CommercialStateSnapshot,
  patch: Partial<PricingConfig>
): CommercialStateSnapshot {
  const nextState: CommercialStateSnapshot = {
    ...state,
    pricing: { ...state.pricing, ...patch },
  };
  saveCommercialState(nextState);
  persistToFirestore(state.mode, [['pricingConfig', 'default', nextState.pricing]]);
  return nextState;
}

export function clearCurrentDeviceTrialForTestingAction(
  state: CommercialStateSnapshot
): CommercialStateSnapshot {
  const nextState: CommercialStateSnapshot = {
    ...state,
    trialDevices: state.trialDevices.filter((d) => d.deviceHash !== state.currentDeviceHash),
  };
  saveCommercialState(nextState);
  return nextState;
}
