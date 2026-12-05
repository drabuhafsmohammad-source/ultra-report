// Cloudflare Worker backend for Ultra Report (ultra.report)
// Handles:
// 1. Same-device anti-abuse 30-day free trial claims (/api/trial/claim)
// 2. Email-less Diagnostic Centre staff creation & password reset (/api/staff/create, /api/staff/reset-password)
// 3. Server-clock session heartbeat & 72-hour signed offline license token (/api/session/heartbeat)

export interface Env {
  FIREBASE_PROJECT_ID: string;
  FIREBASE_CLIENT_EMAIL: string;
  FIREBASE_PRIVATE_KEY: string; // PKCS8 PEM from Firebase Service Account JSON
  LICENSE_SIGNING_SECRET: string; // Random 32+ char secret for 72h offline JWT
  ALLOWED_ORIGIN?: string; // e.g. https://ultra.report
}

interface JwtHeader {
  alg?: string;
  kid?: string;
}

interface FirebaseTokenPayload {
  sub?: string;
  user_id?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  aud?: string;
  iss?: string;
  exp?: number;
}

function resolveAllowedOrigin(request: Request, env: Env): string {
  const reqOrigin = request.headers.get('Origin') || '';
  const configured = (env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    reqOrigin &&
    (configured.includes(reqOrigin) ||
      reqOrigin === 'https://ultra.report' ||
      reqOrigin === 'https://ultra-report.pages.dev' ||
      /^https:\/\/[a-z0-9-]+\.ultra-report\.pages\.dev$/i.test(reqOrigin) ||
      /^http:\/\/localhost:\d+$/.test(reqOrigin))
  ) {
    return reqOrigin;
  }
  return configured[0] || 'https://ultra-report.pages.dev';
}

function corsHeaders(origin?: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

function jsonResp(data: unknown, status = 200, origin?: string): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  });
}

function base64UrlToUint8Array(b64u: string): Uint8Array<ArrayBuffer> {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function verifyFirebaseIdToken(
  token: string,
  projectId: string
): Promise<FirebaseTokenPayload> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed token');
  const header = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[0]))) as JwtHeader;
  const payload = JSON.parse(
    new TextDecoder().decode(base64UrlToUint8Array(parts[1]))
  ) as FirebaseTokenPayload;

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp < nowSec) throw new Error('Token expired');
  if (payload.aud !== projectId) throw new Error('Invalid token audience');
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Invalid token issuer');
  }

  const jwkUrl =
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
  let jwkBody: { keys: Array<JsonWebKey & { kid?: string }> };
  const cacheStorage = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  const cachedResp = cacheStorage ? await cacheStorage.match(jwkUrl) : undefined;
  if (cachedResp) {
    jwkBody = (await cachedResp.json()) as { keys: Array<JsonWebKey & { kid?: string }> };
  } else {
    const jwkResp = await fetch(jwkUrl);
    const rawText = await jwkResp.text();
    jwkBody = JSON.parse(rawText) as { keys: Array<JsonWebKey & { kid?: string }> };
    if (cacheStorage && jwkResp.ok) {
      await cacheStorage.put(
        jwkUrl,
        new Response(rawText, {
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
        })
      );
    }
  }
  const matched = jwkBody.keys.find((k) => k.kid === header.kid);
  if (!matched) throw new Error('Signing key not found');

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    matched,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    base64UrlToUint8Array(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`) as BufferSource
  );
  if (!ok) throw new Error('Invalid token signature');
  return payload;
}

async function getGoogleAdminAccessToken(env: Env): Promise<string> {
  if (!env.FIREBASE_PRIVATE_KEY || !env.FIREBASE_CLIENT_EMAIL) {
    throw new Error('Worker Admin SDK secret not configured.');
  }
  const pem = env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\s+/g, '');
  const rawBin = atob(pem);
  const pkcs8Bytes = new Uint8Array(new ArrayBuffer(rawBin.length));
  for (let i = 0; i < rawBin.length; i++) pkcs8Bytes[i] = rawBin.charCodeAt(i);
  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    pkcs8Bytes,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const now = Math.floor(Date.now() / 1000);
  const hdr = uint8ArrayToBase64Url(
    new TextEncoder().encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  );
  const claim = uint8ArrayToBase64Url(
    new TextEncoder().encode(
      JSON.stringify({
        iss: env.FIREBASE_CLIENT_EMAIL,
        scope:
          'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit',
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      })
    )
  );
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    privateKey,
    new TextEncoder().encode(`${hdr}.${claim}`) as BufferSource
  );
  const jwt = `${hdr}.${claim}.${uint8ArrayToBase64Url(new Uint8Array(sig))}`;

  const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  const tokenJson = (await tokenResp.json()) as { access_token?: string };
  if (!tokenJson.access_token) throw new Error('Failed to get Google Admin access token');
  return tokenJson.access_token;
}

function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((v) => toFirestoreValue(v)) } };
  }
  const fields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return { mapValue: { fields } };
}

function fromFirestoreFields(fields: Record<string, Record<string, unknown>>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields || {})) {
    if ('stringValue' in v) out[k] = v.stringValue;
    else if ('integerValue' in v) out[k] = Number(v.integerValue);
    else if ('doubleValue' in v) out[k] = Number(v.doubleValue);
    else if ('booleanValue' in v) out[k] = v.booleanValue;
    else if ('nullValue' in v) out[k] = null;
    else if ('arrayValue' in v) {
      const vals = (v.arrayValue as { values?: Array<Record<string, unknown>> }).values || [];
      out[k] = vals.map((item) => fromFirestoreFields({ x: item }).x);
    }
  }
  return out;
}

async function firestoreGet(
  projectId: string,
  accessToken: string,
  docPath: string
): Promise<Record<string, unknown> | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${docPath}`;
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (resp.status === 404) return null;
  if (!resp.ok) throw new Error(`Firestore read failed (${resp.status})`);
  const json = (await resp.json()) as { fields?: Record<string, Record<string, unknown>> };
  return fromFirestoreFields(json.fields || {});
}

async function firestoreSet(
  projectId: string,
  accessToken: string,
  docPath: string,
  data: Record<string, unknown>
): Promise<void> {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${docPath}`;
  const fields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  const resp = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  if (!resp.ok) throw new Error(`Firestore write failed (${resp.status})`);
}

async function signOfflineToken(payload: Record<string, unknown>, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret) as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const body = uint8ArrayToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body) as BufferSource);
  return `${body}.${uint8ArrayToBase64Url(new Uint8Array(sig))}`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = resolveAllowedOrigin(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method !== 'POST') {
      return jsonResp({ error: 'Method not allowed' }, 405, origin);
    }

    try {
      const authHeader = request.headers.get('Authorization') || '';
      const idToken = authHeader.replace(/^Bearer\s+/i, '').trim();
      if (!idToken) return jsonResp({ error: 'Missing Authorization token' }, 401, origin);

      const verified = await verifyFirebaseIdToken(idToken, env.FIREBASE_PROJECT_ID);
      const uid = verified.sub || verified.user_id;
      if (!uid) return jsonResp({ error: 'Invalid user ID in token' }, 401, origin);

      const url = new URL(request.url);
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const adminToken = await getGoogleAdminAccessToken(env);

      // 1) Claim 30-day Free Trial (Anti-Repeat Device Check)
      if (url.pathname === '/api/trial/claim') {
        const deviceHash = String(body.deviceHash || '').trim();
        if (deviceHash.length < 12) {
          return jsonResp({ error: 'Valid device fingerprint is required.' }, 400, origin);
        }

        const existingDevice = await firestoreGet(
          env.FIREBASE_PROJECT_ID,
          adminToken,
          `trialDevices/${deviceHash}`
        );
        if (existingDevice) {
          return jsonResp(
            {
              error:
                'Same-device Free Trial blocked: this PC/device already claimed a 30-day trial.',
            },
            403,
            origin
          );
        }

        const nowIso = new Date().toISOString();
        const trialEnd = new Date(Date.now() + 30 * 86400000).toISOString();
        const accountType = body.accountType === 'centre' ? 'centre' : 'personal';

        await firestoreSet(env.FIREBASE_PROJECT_ID, adminToken, `trialDevices/${deviceHash}`, {
          deviceHash,
          firstUsedAt: nowIso,
          firstUid: uid,
          accountType,
          blocked: false,
        });

        if (accountType === 'personal') {
          const userDoc = {
            uid,
            role: 'personal',
            displayName: String(body.displayName || verified.name || 'Doctor'),
            email: String(verified.email || body.email || ''),
            phone: String(body.phone || ''),
            status: 'trial',
            trialStartedAt: nowIso,
            trialEndsAt: trialEnd,
            maxDevices: 2,
            registeredDeviceHashes: [deviceHash],
            activeSessionTokens: [String(body.sessionToken || '')],
            createdAt: nowIso,
          };
          await firestoreSet(env.FIREBASE_PROJECT_ID, adminToken, `users/${uid}`, userDoc);
          return jsonResp({ user: userDoc, centre: null }, 200, origin);
        }

        const seats = Math.max(2, Number(body.requestedSeats) || 2);
        const centreId = `ctr_${uid.slice(0, 8)}_${Date.now().toString(36)}`;
        const rawCode = String(body.centreName || 'ULTRA')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 6) || 'ULTRA';
        const centreCode = `${rawCode}${Math.floor(10 + Math.random() * 89)}`;

        const centreDoc = {
          id: centreId,
          name: String(body.centreName || 'Diagnostic Centre'),
          centreCode,
          phone: String(body.phone || ''),
          adminUid: uid,
          maxUsers: seats,
          activeUsersCount: 1,
          status: 'trial',
          trialStartedAt: nowIso,
          trialEndsAt: trialEnd,
          pendingApproval: true,
          createdAt: nowIso,
        };
        const adminDoc = {
          uid,
          role: 'centre_admin',
          displayName: String(body.displayName || 'Centre Admin'),
          email: String(verified.email || body.email || ''),
          phone: String(body.phone || ''),
          centreId,
          status: 'trial',
          trialStartedAt: nowIso,
          trialEndsAt: trialEnd,
          maxDevices: seats,
          registeredDeviceHashes: [deviceHash],
          activeSessionTokens: [String(body.sessionToken || '')],
          createdAt: nowIso,
        };
        await firestoreSet(env.FIREBASE_PROJECT_ID, adminToken, `centres/${centreId}`, centreDoc);
        await firestoreSet(env.FIREBASE_PROJECT_ID, adminToken, `users/${uid}`, adminDoc);
        return jsonResp({ user: adminDoc, centre: centreDoc }, 200, origin);
      }

      // 2) Session Heartbeat & 72h Offline Signed License Token
      if (url.pathname === '/api/session/heartbeat') {
        const userDoc = await firestoreGet(env.FIREBASE_PROJECT_ID, adminToken, `users/${uid}`);
        if (!userDoc) return jsonResp({ error: 'Account not onboarded yet.' }, 404, origin);

        const validUntilServerMs = Date.now() + 72 * 3600 * 1000;
        const offlineToken = await signOfflineToken(
          {
            uid,
            role: userDoc.role,
            centreId: userDoc.centreId || null,
            validUntilServerMs,
          },
          env.LICENSE_SIGNING_SECRET
        );
        return jsonResp({ ok: true, serverNowMs: Date.now(), offlineToken }, 200, origin);
      }

      // 3) Create Email-less Diagnostic Centre Staff Account
      if (url.pathname === '/api/staff/create') {
        const caller = await firestoreGet(env.FIREBASE_PROJECT_ID, adminToken, `users/${uid}`);
        if (!caller || caller.role !== 'centre_admin') {
          return jsonResp({ error: 'Only Centre Admin can create staff users.' }, 403, origin);
        }
        const centreId = String(caller.centreId || '');
        const centre = await firestoreGet(
          env.FIREBASE_PROJECT_ID,
          adminToken,
          `centres/${centreId}`
        );
        if (!centre) return jsonResp({ error: 'Centre not found.' }, 404, origin);

        const activeCount = Number(centre.activeUsersCount || 1);
        const maxUsers = Number(centre.maxUsers || 2);
        if (activeCount >= maxUsers) {
          return jsonResp(
            { error: `Seat limit reached (${activeCount}/${maxUsers}). Add more seats first.` },
            403,
            origin
          );
        }

        const username = String(body.username || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9._-]/g, '');
        const password = String(body.password || '');
        if (username.length < 3 || password.length < 6) {
          return jsonResp({ error: 'Invalid username or password length.' }, 400, origin);
        }

        const internalEmail = `${username}@${String(centre.centreCode || '').toLowerCase()}.ultra.report`;
        const createAuthResp = await fetch(
          `https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${adminToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email: internalEmail,
              password,
              displayName: String(body.displayName || username),
              emailVerified: true,
            }),
          }
        );
        const createdAuth = (await createAuthResp.json()) as { localId?: string; error?: { message?: string } };
        if (!createAuthResp.ok || !createdAuth.localId) {
          return jsonResp(
            { error: createdAuth.error?.message || 'Unable to create staff login.' },
            400,
            origin
          );
        }

        const nowIso = new Date().toISOString();
        const staffUid = createdAuth.localId;
        await firestoreSet(env.FIREBASE_PROJECT_ID, adminToken, `users/${staffUid}`, {
          uid: staffUid,
          role: 'centre_staff',
          displayName: String(body.displayName || username),
          email: internalEmail,
          username,
          centreId,
          status: String(centre.status || 'trial'),
          subscriptionEndsAt: centre.subscriptionEndsAt || null,
          trialEndsAt: centre.trialEndsAt || null,
          maxDevices: 2,
          registeredDeviceHashes: [],
          activeSessionTokens: [],
          createdAt: nowIso,
        });
        await firestoreSet(env.FIREBASE_PROJECT_ID, adminToken, `centres/${centreId}`, {
          ...centre,
          activeUsersCount: activeCount + 1,
        });

        return jsonResp({ ok: true, staffUid, username }, 200, origin);
      }

      // 4) Reset Centre Staff Password
      if (url.pathname === '/api/staff/reset-password') {
        const caller = await firestoreGet(env.FIREBASE_PROJECT_ID, adminToken, `users/${uid}`);
        const staffUid = String(body.staffUid || '');
        const staffDoc = staffUid
          ? await firestoreGet(env.FIREBASE_PROJECT_ID, adminToken, `users/${staffUid}`)
          : null;
        if (
          !caller ||
          caller.role !== 'centre_admin' ||
          !staffDoc ||
          staffDoc.centreId !== caller.centreId
        ) {
          return jsonResp({ error: 'Unauthorized password reset.' }, 403, origin);
        }

        const newPassword = String(body.newPassword || '');
        if (newPassword.length < 6) {
          return jsonResp({ error: 'Password must be at least 6 characters.' }, 400, origin);
        }

        const updateResp = await fetch(
          `https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:update`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${adminToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              localId: staffUid,
              password: newPassword,
            }),
          }
        );
        if (!updateResp.ok) {
          return jsonResp({ error: 'Failed to update staff password.' }, 500, origin);
        }
        return jsonResp({ ok: true }, 200, origin);
      }

      return jsonResp({ error: 'Unknown endpoint' }, 404, origin);
    } catch (err) {
      return jsonResp(
        { error: err instanceof Error ? err.message : 'Internal worker error' },
        500,
        origin
      );
    }
  },
};
