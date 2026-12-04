import type {
  ActivationCodeRecord,
  CommercialUser,
  DeviceTrialRecord,
  DiagnosticCentre,
  PaymentRequestRecord,
  PricingConfig,
} from '../types/commercial';

const OFFLINE_LICENSE_KEY = 'ultra_report_offline_license_v1';

export interface OfflineLicenseCache {
  uid: string;
  role: string;
  centreId?: string;
  effectiveStatus: string;
  validUntilServerMs: number;
  cachedAtMs: number;
  signature?: string;
}

export function isFirebaseConfigured(): boolean {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return Boolean(
    env?.VITE_FIREBASE_API_KEY &&
      env?.VITE_FIREBASE_PROJECT_ID &&
      env?.VITE_FIREBASE_AUTH_DOMAIN
  );
}

export function getWorkerBaseUrl(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return String(env?.VITE_AUTH_WORKER_URL || '').replace(/\/+$/, '');
}

let cachedApp: unknown = null;

async function getFirebaseServices() {
  const [{ initializeApp, getApps }, { getAuth }, { getFirestore }] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);

  if (!cachedApp) {
    const existing = getApps();
    cachedApp =
      existing.length > 0
        ? existing[0]
        : initializeApp({
            apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
            authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
            projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
            storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
            messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
            appId: import.meta.env.VITE_FIREBASE_APP_ID,
          });
  }

  return {
    auth: getAuth(cachedApp as Parameters<typeof getAuth>[0]),
    db: getFirestore(cachedApp as Parameters<typeof getFirestore>[0]),
  };
}

export async function signInWithGoogleFirebase(): Promise<{
  uid: string;
  email: string;
  displayName: string;
  idToken: string;
}> {
  const { auth } = await getFirebaseServices();
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  const idToken = await cred.user.getIdToken(true);
  return {
    uid: cred.user.uid,
    email: cred.user.email || '',
    displayName: cred.user.displayName || cred.user.email || 'Doctor',
    idToken,
  };
}

export async function signInWithEmailFirebase(
  email: string,
  password: string
): Promise<{
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  idToken: string;
}> {
  const { auth } = await getFirebaseServices();
  const { signInWithEmailAndPassword } = await import('firebase/auth');
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const idToken = await cred.user.getIdToken(true);
  return {
    uid: cred.user.uid,
    email: cred.user.email || email,
    displayName: cred.user.displayName || email.split('@')[0],
    emailVerified: cred.user.emailVerified,
    idToken,
  };
}

export async function signUpWithEmailFirebase(
  email: string,
  password: string
): Promise<{
  uid: string;
  email: string;
  idToken: string;
}> {
  const { auth } = await getFirebaseServices();
  const { createUserWithEmailAndPassword, sendEmailVerification } = await import('firebase/auth');
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await sendEmailVerification(cred.user);
  const idToken = await cred.user.getIdToken(true);
  return {
    uid: cred.user.uid,
    email: cred.user.email || email,
    idToken,
  };
}

export async function signOutFirebase(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const { auth } = await getFirebaseServices();
  const { signOut } = await import('firebase/auth');
  await signOut(auth);
}

export async function getCurrentFirebaseIdToken(): Promise<string | null> {
  if (!isFirebaseConfigured()) return null;
  const { auth } = await getFirebaseServices();
  if (!auth.currentUser) return null;
  return auth.currentUser.getIdToken();
}

export async function callWorkerApi<T>(
  path: string,
  payload: Record<string, unknown>,
  idToken?: string
): Promise<T> {
  const base = getWorkerBaseUrl();
  if (!base) {
    throw new Error('VITE_AUTH_WORKER_URL is not configured yet.');
  }
  const token = idToken ?? (await getCurrentFirebaseIdToken());
  const resp = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = (await resp.json().catch(() => ({}))) as { error?: string } & T;
  if (!resp.ok) {
    throw new Error(data.error || `Worker request failed (${resp.status})`);
  }
  return data;
}

export async function fetchCommercialProfileFromFirestore(uid: string): Promise<{
  user: CommercialUser | null;
  centre: DiagnosticCentre | null;
  pricing: PricingConfig | null;
}> {
  const { db } = await getFirebaseServices();
  const { doc, getDoc } = await import('firebase/firestore');

  const userSnap = await getDoc(doc(db, 'users', uid));
  const user = userSnap.exists() ? (userSnap.data() as CommercialUser) : null;

  let centre: DiagnosticCentre | null = null;
  if (user?.centreId) {
    const centreSnap = await getDoc(doc(db, 'centres', user.centreId));
    centre = centreSnap.exists() ? (centreSnap.data() as DiagnosticCentre) : null;
  }

  const pricingSnap = await getDoc(doc(db, 'pricingConfig', 'default'));
  const pricing = pricingSnap.exists() ? (pricingSnap.data() as PricingConfig) : null;

  return { user, centre, pricing };
}

export async function upsertFirestoreDoc(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>
): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const { db } = await getFirebaseServices();
  const { doc, setDoc } = await import('firebase/firestore');
  await setDoc(doc(db, collectionName, docId), data, { merge: true });
}

export async function fetchSuperAdminCollectionsFromFirestore(): Promise<{
  users: CommercialUser[];
  centres: DiagnosticCentre[];
  paymentRequests: PaymentRequestRecord[];
  activationCodes: ActivationCodeRecord[];
  trialDevices: DeviceTrialRecord[];
  pricing: PricingConfig | null;
}> {
  const { db } = await getFirebaseServices();
  const { collection, doc, getDoc, getDocs } = await import('firebase/firestore');
  const [usersSnap, centresSnap, paySnap, codesSnap, devSnap, pricingSnap] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'centres')),
    getDocs(collection(db, 'paymentRequests')),
    getDocs(collection(db, 'activationCodes')),
    getDocs(collection(db, 'trialDevices')),
    getDoc(doc(db, 'pricingConfig', 'default')),
  ]);
  return {
    users: usersSnap.docs.map((d) => d.data() as CommercialUser),
    centres: centresSnap.docs.map((d) => d.data() as DiagnosticCentre),
    paymentRequests: paySnap.docs.map((d) => d.data() as PaymentRequestRecord),
    activationCodes: codesSnap.docs.map((d) => d.data() as ActivationCodeRecord),
    trialDevices: devSnap.docs.map((d) => d.data() as DeviceTrialRecord),
    pricing: pricingSnap.exists() ? (pricingSnap.data() as PricingConfig) : null,
  };
}

export async function subscribeFirebaseAuthUser(
  onUser: (user: { uid: string; email: string; displayName: string; emailVerified: boolean } | null) => void
): Promise<() => void> {
  if (!isFirebaseConfigured()) return () => {};
  const { auth } = await getFirebaseServices();
  const { onAuthStateChanged } = await import('firebase/auth');
  return onAuthStateChanged(auth, (u) => {
    if (!u) {
      onUser(null);
      return;
    }
    onUser({
      uid: u.uid,
      email: u.email || '',
      displayName: u.displayName || u.email || 'Doctor',
      emailVerified: u.emailVerified,
    });
  });
}

export function saveOfflineLicenseCache(cache: OfflineLicenseCache): void {
  try {
    localStorage.setItem(OFFLINE_LICENSE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

export function loadOfflineLicenseCache(): OfflineLicenseCache | null {
  try {
    const raw = localStorage.getItem(OFFLINE_LICENSE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineLicenseCache;
    // Valid offline up to 72 hours from last server check
    if (Date.now() - parsed.cachedAtMs > 72 * 3600 * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearOfflineLicenseCache(): void {
  try {
    localStorage.removeItem(OFFLINE_LICENSE_KEY);
  } catch {
    // ignore
  }
}
