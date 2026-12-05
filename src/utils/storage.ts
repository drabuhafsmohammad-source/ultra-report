import type {
  AppSettings,
  BackupPayload,
  CustomPresetRecord,
  ReportDraftState,
  SavedReportRecord,
  ScanTemplate,
} from '../types/usg';
import { INITIAL_SCAN_TEMPLATES } from '../data/templates';

const KEYS = {
  SETTINGS: 'sonodesk_bd_settings_v1',
  REPORTS: 'sonodesk_bd_reports_v1',
  ACTIVE_DRAFT: 'sonodesk_bd_active_draft_v1',
  CUSTOM_TEMPLATES: 'sonodesk_bd_custom_templates_v1',
  CUSTOM_PRESETS: 'sonodesk_bd_custom_presets_v1',
  SEEDED: 'sonodesk_bd_seeded_v1',
};

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const DEFAULT_SETTINGS: AppSettings = {
  profileMode: 'diagnostic_center',
  individualDoctor: {
    id: 'doc_individual',
    name: 'Dr. Mahmudul Hasan',
    degrees: 'MBBS, DMU (Ultrasound), CMU',
    designation: 'Consultant Sonologist',
    bmdcReg: 'BMDC Reg: A-58421',
    signatureDataUrl: '',
  },
  chambers: [
    {
      id: 'ch_1',
      name: 'Popular Consultation Chamber',
      subtitle: 'Digital 4D Ultrasound & Colour Doppler Unit',
      address: 'House 16, Road 2, Dhanmondi, Dhaka-1205',
      phone: '01711-000000, 02-9669480',
      logoDataUrl: '',
    },
    {
      id: 'ch_2',
      name: 'Uttara Diagnostic & Imaging Point',
      subtitle: 'High-Resolution Ultrasonography Department',
      address: 'Sector 7, Jashimuddin Avenue, Uttara, Dhaka-1230',
      phone: '01819-000000',
      logoDataUrl: '',
    },
  ],
  defaultChamberId: 'ch_1',
  centerHeader: {
    id: 'center_main',
    name: 'MEDINOVA DIAGNOSTIC & IMAGING CENTER',
    subtitle: 'Department of Radiology & Ultrasonography',
    address: 'House 71/A, Road 5/A, Dhanmondi R/A, Dhaka-1209, Bangladesh',
    phone: 'Hotline: 09612-000100 | Mobile: 01711-234567',
    logoDataUrl: '',
  },
  doctors: [
    {
      id: 'doc_1',
      name: 'Dr. Farhana Rahman',
      degrees: 'MBBS, FCPS (Radiology & Imaging), DMU',
      designation: 'Senior Consultant Radiologist & Sonologist',
      bmdcReg: 'BMDC Reg: A-49210',
      signatureDataUrl: '',
    },
    {
      id: 'doc_2',
      name: 'Dr. Tanvir Ahmed Chowdhury',
      degrees: 'MBBS, M.Phil (Radiology), CMU',
      designation: 'Consultant Sonologist',
      bmdcReg: 'BMDC Reg: A-61834',
      signatureDataUrl: '',
    },
  ],
  defaultDoctorId: 'doc_1',
  print: {
    mode: 'blank_a4',
    padTopMarginMm: 38,
    padBottomMarginMm: 22,
    autoCompact: true,
    fitToOnePage: true,
    showSignature: true,
    showPreparedDate: true,
  },
  defaultFormat: 'bd_classic',
  showPhoneField: false,
  showPerParameterEdd: false,
};

export const DEFAULT_ANOMALY_CHECKLIST_ITEMS: Array<{ key: string; label: string }> = [
  { key: 'calvarium', label: 'Calvarium / Brain' },
  { key: 'spine', label: 'Spine' },
  { key: 'heart', label: '4-Chamber Heart' },
  { key: 'stomach', label: 'Stomach' },
  { key: 'kidneys', label: 'Kidneys' },
  { key: 'bladder', label: 'Bladder' },
  { key: 'cord', label: 'Cord Insertion' },
  { key: 'extremities', label: 'Extremities' },
];

export function createDefaultAnomalyChecklist(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const item of DEFAULT_ANOMALY_CHECKLIST_ITEMS) {
    map[item.key] = 'Appears normal';
  }
  return map;
}

export function createDefaultTwinB() {
  return {
    bpdMm: '',
    hcMm: '',
    acMm: '',
    flMm: '',
    fhrBpm: '',
    fhrRhythm: 'Regular' as const,
    presentation: 'Breech',
    fetalMovements: 'Present / Active',
    liquorVolume: 'Adequate',
    afiCm: '',
    sdpCm: '',
  };
}

export function createDefaultPostpartum() {
  return {
    deliveryMode: 'Post-NVD' as const,
    deliveryDate: '',
    postpartumDays: '',
  };
}

export function createDefaultBreast() {
  return {
    side: 'Bilateral' as const,
    birads: 'BI-RADS 1: Negative' as const,
  };
}

export function createDefaultSoftTissue() {
  return {
    site: '',
  };
}

export function createFreshDraft(
  settings: AppSettings,
  templateId = 'whole_abdomen'
): ReportDraftState {
  const isFemaleDefault =
    templateId === 'early_pregnancy' ||
    templateId === 'abortion_loss' ||
    templateId === 'follicular_monitoring' ||
    templateId === 'tvs_pelvis' ||
    templateId === 'obs_doppler_bpp' ||
    templateId === 'pregnancy_profile' ||
    templateId === 'whole_abdomen_early_pregnancy' ||
    templateId === 'whole_abdomen_pregnancy' ||
    templateId === 'postpartum' ||
    templateId === 'breast';
  const defaultOrgans: ReportDraftState['organs'] =
    templateId === 'pregnancy_profile'
      ? {
          pp_cervix: {
            status: 'normal',
            measurement: '',
            selectedPresets: [],
            customFinding: '',
            customImpression: '',
            excluded: true,
          },
          pp_anatomy: {
            status: 'normal',
            measurement: '',
            selectedPresets: [],
            customFinding: '',
            customImpression: '',
            excluded: true,
          },
        }
      : templateId === 'whole_abdomen_pregnancy'
        ? {
            pp_cervix: {
              status: 'normal',
              measurement: '',
              selectedPresets: [],
              customFinding: '',
              customImpression: '',
              excluded: true,
            },
            pp_anatomy: {
              status: 'normal',
              measurement: '',
              selectedPresets: [],
              customFinding: '',
              customImpression: '',
              excluded: true,
            },
          }
        : {};
  return {
    id: generateId('rpt'),
    templateId,
    format: settings.defaultFormat,
    patient: {
      name: '',
      age: '',
      ageUnit: 'Yrs',
      sex: isFemaleDefault ? 'Female' : 'Male',
      phone: '',
      patientId: `USG-${new Date().getFullYear().toString().slice(-2)}${String(
        Math.floor(1000 + Math.random() * 9000)
      )}`,
      referredBy: '',
      date: todayIso(),
      indication: '',
    },
    organs: defaultOrgans,
    kubPvr: {
      preVoidMl: '',
      postVoidMl: '',
    },
    pregnancy: {
      lmp: '',
      crlMm: '',
      gsdMm: '',
      bpdMm: '',
      hcMm: '',
      acMm: '',
      flMm: '',
      fhrBpm: '',
      fhrRhythm: 'Regular',
      eddMode: 'auto',
      manualEdd: '',
      manualGa: '',
      fetalNumber: 'Single',
      presentation: 'Cephalic',
      fetalMovements: 'Present / Active',
      placentaSite: 'Anterior',
      placentaGrade: '',
      placentaLowerEdge: '',
      liquorVolume: 'Adequate',
      afiCm: '',
      sdpCm: '',
      cardiacActivity: 'Present',
      yolkSac: 'Visualized, normal',
      cervixLengthMm: '',
      cervixLengthCm: '',
      isTwin: false,
      twinChorionicity: 'DCDA',
      twinB: createDefaultTwinB(),
      includeAnomalyChecklist: false,
      anomalyChecklist: createDefaultAnomalyChecklist(),
      biometryUnit: 'mm',
      liquorUnit: 'cm',
      cervixUnit: 'cm',
    },
    postpartum: createDefaultPostpartum(),
    breast: createDefaultBreast(),
    softTissue: createDefaultSoftTissue(),
    adviceList: [],
    customAdvice: '',
    impressionOverride: null,
    findingsManualOverride: null,
    activeDoctorId: settings.defaultDoctorId,
    activeChamberId: settings.defaultChamberId,
  };
}

function getSeedReports(settings: AppSettings): SavedReportRecord[] {
  const today = todayIso();
  const base1 = createFreshDraft(settings, 'whole_abdomen');
  base1.id = 'rpt_seed_1';
  base1.patient = {
    name: 'Md. Abdul Karim',
    age: '54',
    ageUnit: 'Yrs',
    sex: 'Male',
    phone: '01715-882410',
    patientId: 'USG-261042',
    referredBy: 'Dr. Kamrul Islam (Medicine)',
    date: today,
    indication: 'Right upper quadrant discomfort',
  };
  base1.organs = {
    liver: {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'liver_fatty', values: { grade: 'Grade I' } }],
      customFinding: '',
      customImpression: '',
    },
    gall_bladder: {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'gb_stone', values: { count: 'single', size: '11' } }],
      customFinding: '',
      customImpression: '',
    },
  };

  const base2 = createFreshDraft(settings, 'pregnancy_profile');
  base2.id = 'rpt_seed_2';
  base2.patient = {
    name: 'Nusrat Jahan',
    age: '26',
    ageUnit: 'Yrs',
    sex: 'Female',
    phone: '01911-345920',
    patientId: 'USG-261043',
    referredBy: 'Prof. Dr. Salma Akter (Obs & Gynae)',
    date: today,
    indication: 'Routine 3rd trimester growth scan',
  };
  base2.pregnancy = {
    ...base2.pregnancy,
    bpdMm: '78',
    hcMm: '284',
    acMm: '268',
    flMm: '60',
    fhrBpm: '144',
    afiCm: '13.2',
  };

  const nowIso = new Date().toISOString();
  return [
    {
      ...base1,
      status: 'completed',
      templateName: 'USG of Whole Abdomen',
      impressionPreview: '1. Grade I fatty infiltration of the liver.\n2. Cholelithiasis.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      ...base2,
      status: 'completed',
      templateName: 'USG of Pregnancy Profile',
      impressionPreview: 'Single live intrauterine pregnancy of about 31 wks 1 day with cephalic presentation.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export interface StorageWriteResult {
  ok: boolean;
  quotaExceeded: boolean;
  error?: string;
}

const IDB_NAME = 'sonodesk_bd_idb_v1';
const IDB_VERSION = 1;
const IDB_STORE_MEDIA = 'media';
const IDB_STORE_RECORDS = 'records';
const IDB_MEDIA_MARKER = '__idb__';

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const domErr = err as { name?: string; code?: number; message?: string };
  return (
    domErr.name === 'QuotaExceededError' ||
    domErr.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    domErr.code === 22 ||
    domErr.code === 1014 ||
    (typeof domErr.message === 'string' && /quota/i.test(domErr.message))
  );
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openSonoDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_MEDIA)) {
          db.createObjectStore(IDB_STORE_MEDIA);
        }
        if (!db.objectStoreNames.contains(IDB_STORE_RECORDS)) {
          db.createObjectStore(IDB_STORE_RECORDS);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openSonoDb();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

async function idbPut<T>(
  storeName: string,
  key: string,
  value: T
): Promise<StorageWriteResult> {
  const db = await openSonoDb();
  if (!db) return { ok: false, quotaExceeded: false, error: 'IndexedDB unavailable' };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(value, key);
      req.onerror = () => {
        resolve({
          ok: false,
          quotaExceeded: isQuotaExceededError(req.error),
          error: req.error?.message,
        });
      };
      tx.oncomplete = () => resolve({ ok: true, quotaExceeded: false });
      tx.onerror = () => {
        resolve({
          ok: false,
          quotaExceeded: isQuotaExceededError(tx.error),
          error: tx.error?.message,
        });
      };
    } catch (err) {
      resolve({
        ok: false,
        quotaExceeded: isQuotaExceededError(err),
        error: err instanceof Error ? err.message : undefined,
      });
    }
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openSonoDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): StorageWriteResult {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return { ok: true, quotaExceeded: false };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      error: err instanceof Error ? err.message : 'Storage write failed',
    };
  }
}

function stripMarker(val: string | undefined): string {
  if (!val || val === IDB_MEDIA_MARKER) return '';
  return val;
}

export function loadSettings(): AppSettings {
  const stored = safeReadJson<Partial<AppSettings>>(KEYS.SETTINGS, {});
  const individualDoctor = {
    ...DEFAULT_SETTINGS.individualDoctor,
    ...(stored.individualDoctor ?? {}),
  };
  individualDoctor.signatureDataUrl = stripMarker(individualDoctor.signatureDataUrl);

  const centerHeader = {
    ...DEFAULT_SETTINGS.centerHeader,
    ...(stored.centerHeader ?? {}),
  };
  centerHeader.logoDataUrl = stripMarker(centerHeader.logoDataUrl);

  const chambers =
    Array.isArray(stored.chambers) && stored.chambers.length > 0
      ? stored.chambers.map((c) => ({ ...c, logoDataUrl: stripMarker(c.logoDataUrl) }))
      : DEFAULT_SETTINGS.chambers;

  const doctors =
    Array.isArray(stored.doctors) && stored.doctors.length > 0
      ? stored.doctors.map((d) => ({ ...d, signatureDataUrl: stripMarker(d.signatureDataUrl) }))
      : DEFAULT_SETTINGS.doctors;

  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    individualDoctor,
    centerHeader,
    print: {
      ...DEFAULT_SETTINGS.print,
      ...(stored.print ?? {}),
    },
    chambers,
    doctors,
    showPhoneField: Boolean(stored.showPhoneField ?? DEFAULT_SETTINGS.showPhoneField),
    showPerParameterEdd: Boolean(
      stored.showPerParameterEdd ?? DEFAULT_SETTINGS.showPerParameterEdd
    ),
  };
}

export function saveSettings(settings: AppSettings): StorageWriteResult {
  if (!hasIndexedDb()) {
    return safeWriteJson(KEYS.SETTINGS, settings);
  }

  // Offload heavy base64 logos & signatures to IndexedDB so localStorage never hits 5MB quota
  const mediaOps: Array<Promise<unknown>> = [];
  const syncMediaKey = (key: string, dataUrl: string) => {
    if (dataUrl && dataUrl !== IDB_MEDIA_MARKER) {
      mediaOps.push(idbPut(IDB_STORE_MEDIA, key, dataUrl));
    } else if (!dataUrl) {
      mediaOps.push(idbDelete(IDB_STORE_MEDIA, key));
    }
  };

  syncMediaKey('individualDoctor_sig', settings.individualDoctor.signatureDataUrl);
  syncMediaKey('centerHeader_logo', settings.centerHeader.logoDataUrl);
  for (const doc of settings.doctors) {
    syncMediaKey(`doctor_${doc.id}_sig`, doc.signatureDataUrl);
  }
  for (const ch of settings.chambers) {
    syncMediaKey(`chamber_${ch.id}_logo`, ch.logoDataUrl);
  }
  void Promise.all(mediaOps);

  const lightweightSettings: AppSettings = {
    ...settings,
    individualDoctor: {
      ...settings.individualDoctor,
      signatureDataUrl: settings.individualDoctor.signatureDataUrl ? IDB_MEDIA_MARKER : '',
    },
    centerHeader: {
      ...settings.centerHeader,
      logoDataUrl: settings.centerHeader.logoDataUrl ? IDB_MEDIA_MARKER : '',
    },
    doctors: settings.doctors.map((d) => ({
      ...d,
      signatureDataUrl: d.signatureDataUrl ? IDB_MEDIA_MARKER : '',
    })),
    chambers: settings.chambers.map((c) => ({
      ...c,
      logoDataUrl: c.logoDataUrl ? IDB_MEDIA_MARKER : '',
    })),
  };

  return safeWriteJson(KEYS.SETTINGS, lightweightSettings);
}

export async function hydrateSettingsMediaFromIdb(
  baseSettings: AppSettings
): Promise<AppSettings> {
  if (!hasIndexedDb()) return baseSettings;

  const [indSig, centerLogo, docSigs, chLogos] = await Promise.all([
    idbGet<string>(IDB_STORE_MEDIA, 'individualDoctor_sig'),
    idbGet<string>(IDB_STORE_MEDIA, 'centerHeader_logo'),
    Promise.all(
      baseSettings.doctors.map(async (d) => ({
        id: d.id,
        url: await idbGet<string>(IDB_STORE_MEDIA, `doctor_${d.id}_sig`),
      }))
    ),
    Promise.all(
      baseSettings.chambers.map(async (c) => ({
        id: c.id,
        url: await idbGet<string>(IDB_STORE_MEDIA, `chamber_${c.id}_logo`),
      }))
    ),
  ]);

  const docSigMap = new Map(docSigs.map((x) => [x.id, x.url]));
  const chLogoMap = new Map(chLogos.map((x) => [x.id, x.url]));

  return {
    ...baseSettings,
    individualDoctor: {
      ...baseSettings.individualDoctor,
      signatureDataUrl: baseSettings.individualDoctor.signatureDataUrl || indSig || '',
    },
    centerHeader: {
      ...baseSettings.centerHeader,
      logoDataUrl: baseSettings.centerHeader.logoDataUrl || centerLogo || '',
    },
    doctors: baseSettings.doctors.map((d) => ({
      ...d,
      signatureDataUrl: d.signatureDataUrl || docSigMap.get(d.id) || '',
    })),
    chambers: baseSettings.chambers.map((c) => ({
      ...c,
      logoDataUrl: c.logoDataUrl || chLogoMap.get(c.id) || '',
    })),
  };
}

function normalizeReportRecord(
  settings: AppSettings,
  rec: SavedReportRecord
): SavedReportRecord {
  const fresh = createFreshDraft(settings, rec.templateId || 'whole_abdomen');
  return {
    ...fresh,
    ...rec,
    pregnancy: {
      ...fresh.pregnancy,
      ...(rec.pregnancy ?? {}),
      twinB: {
        ...fresh.pregnancy.twinB,
        ...(rec.pregnancy?.twinB ?? {}),
      },
      anomalyChecklist: {
        ...fresh.pregnancy.anomalyChecklist,
        ...(rec.pregnancy?.anomalyChecklist ?? {}),
      },
    },
    postpartum: {
      ...fresh.postpartum,
      ...(rec.postpartum ?? {}),
    },
    breast: {
      ...fresh.breast,
      ...(rec.breast ?? {}),
    },
    softTissue: {
      ...fresh.softTissue,
      ...(rec.softTissue ?? {}),
    },
  };
}

export function loadReports(settings: AppSettings): SavedReportRecord[] {
  const existing = safeReadJson<SavedReportRecord[] | null>(KEYS.REPORTS, null);
  if (existing !== null) {
    return existing.map((rec) => normalizeReportRecord(settings, rec));
  }
  const alreadySeeded = localStorage.getItem(KEYS.SEEDED);
  if (!alreadySeeded) {
    const seeded = getSeedReports(settings);
    safeWriteJson(KEYS.REPORTS, seeded);
    if (hasIndexedDb()) {
      void idbPut(IDB_STORE_RECORDS, 'reports_v1', seeded);
    }
    try {
      localStorage.setItem(KEYS.SEEDED, '1');
    } catch {
      // ignore
    }
    return seeded;
  }
  return [];
}

export async function hydrateReportsFromIdb(
  settings: AppSettings
): Promise<SavedReportRecord[] | null> {
  if (!hasIndexedDb()) return null;
  const stored = await idbGet<SavedReportRecord[]>(IDB_STORE_RECORDS, 'reports_v1');
  if (!Array.isArray(stored)) return null;
  return stored.map((rec) => normalizeReportRecord(settings, rec));
}

export function saveReports(reports: SavedReportRecord[]): StorageWriteResult {
  if (hasIndexedDb()) {
    void idbPut(IDB_STORE_RECORDS, 'reports_v1', reports);
  }
  const lsRes = safeWriteJson(KEYS.REPORTS, reports);
  if (!lsRes.ok && lsRes.quotaExceeded && hasIndexedDb()) {
    // Keep localStorage under quota by caching only the latest 10 reports synchronously while IndexedDB holds full archive
    safeWriteJson(KEYS.REPORTS, reports.slice(0, 10));
    return {
      ok: true,
      quotaExceeded: false,
    };
  }
  return lsRes;
}

export function loadActiveDraft(settings: AppSettings): ReportDraftState {
  const stored = safeReadJson<ReportDraftState | null>(KEYS.ACTIVE_DRAFT, null);
  if (stored && stored.templateId && stored.patient) {
    const fresh = createFreshDraft(settings, stored.templateId);
    const currentToday = todayIso();
    const dateChanged = stored.patient.date !== currentToday;
    const storedPreg = stored.pregnancy ?? fresh.pregnancy;
    const shouldClearStaleManualGa =
      dateChanged && storedPreg.eddMode === 'manual' && Boolean(storedPreg.manualEdd);
    return {
      ...fresh,
      ...stored,
      patient: {
        ...fresh.patient,
        ...stored.patient,
        // Always default report date to today's calendar date when opening the app
        date: currentToday,
      },
      pregnancy: {
        ...fresh.pregnancy,
        ...storedPreg,
        ...(shouldClearStaleManualGa ? { manualGa: '' } : {}),
        twinB: {
          ...fresh.pregnancy.twinB,
          ...(stored.pregnancy?.twinB ?? {}),
        },
        anomalyChecklist: {
          ...fresh.pregnancy.anomalyChecklist,
          ...(stored.pregnancy?.anomalyChecklist ?? {}),
        },
      },
      postpartum: {
        ...fresh.postpartum,
        ...(stored.postpartum ?? {}),
      },
      breast: {
        ...fresh.breast,
        ...(stored.breast ?? {}),
      },
      softTissue: {
        ...fresh.softTissue,
        ...(stored.softTissue ?? {}),
      },
    };
  }
  return createFreshDraft(settings, 'whole_abdomen');
}

export function saveActiveDraft(draft: ReportDraftState): StorageWriteResult {
  return safeWriteJson(KEYS.ACTIVE_DRAFT, draft);
}

export function loadCustomTemplates(): ScanTemplate[] {
  return safeReadJson<ScanTemplate[]>(KEYS.CUSTOM_TEMPLATES, []);
}

export function saveCustomTemplates(templates: ScanTemplate[]): StorageWriteResult {
  return safeWriteJson(KEYS.CUSTOM_TEMPLATES, templates);
}

export function loadCustomPresets(): CustomPresetRecord[] {
  return safeReadJson<CustomPresetRecord[]>(KEYS.CUSTOM_PRESETS, []);
}

export function saveCustomPresets(presets: CustomPresetRecord[]): StorageWriteResult {
  return safeWriteJson(KEYS.CUSTOM_PRESETS, presets);
}

export function getAllTemplates(customTemplates: ScanTemplate[]): ScanTemplate[] {
  return [...INITIAL_SCAN_TEMPLATES, ...customTemplates];
}

export function exportAllDataToJson(params: {
  settings: AppSettings;
  reports: SavedReportRecord[];
  customTemplates: ScanTemplate[];
  customPresets: CustomPresetRecord[];
}): string {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    ...params,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(rawText: string): BackupPayload {
  const parsed = JSON.parse(rawText) as Partial<BackupPayload>;
  if (!parsed || typeof parsed !== 'object' || !parsed.settings || !Array.isArray(parsed.reports)) {
    throw new Error('Invalid Ultra Report backup file format.');
  }
  return {
    version: parsed.version ?? 1,
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    settings: {
      ...DEFAULT_SETTINGS,
      ...parsed.settings,
      print: { ...DEFAULT_SETTINGS.print, ...(parsed.settings.print ?? {}) },
    },
    reports: parsed.reports,
    customTemplates: Array.isArray(parsed.customTemplates) ? parsed.customTemplates : [],
    customPresets: Array.isArray(parsed.customPresets) ? parsed.customPresets : [],
  };
}
