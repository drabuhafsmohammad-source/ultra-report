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
    fhrBpm: '146',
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
    templateId === 'pregnancy_profile' ||
    templateId === 'postpartum' ||
    templateId === 'breast';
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
    organs: {},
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
      fhrBpm: '148',
      eddMode: 'auto',
      manualEdd: '',
      manualGa: '',
      fetalNumber: 'Single',
      presentation: 'Cephalic',
      fetalMovements: 'Present / Active',
      placentaSite: 'Anterior',
      placentaGrade: 'Grade II',
      placentaLowerEdge: 'Away from internal os',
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
    },
    postpartum: createDefaultPostpartum(),
    breast: createDefaultBreast(),
    softTissue: createDefaultSoftTissue(),
    adviceList: ['Clinical correlation is advised.'],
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
      templateName: 'USG of Pregnancy Profile (2nd & 3rd Trimester)',
      impressionPreview: 'Single live intrauterine pregnancy of about 31 wks 1 day with cephalic presentation.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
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

function safeWriteJson<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(): AppSettings {
  const stored = safeReadJson<Partial<AppSettings>>(KEYS.SETTINGS, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    individualDoctor: {
      ...DEFAULT_SETTINGS.individualDoctor,
      ...(stored.individualDoctor ?? {}),
    },
    centerHeader: {
      ...DEFAULT_SETTINGS.centerHeader,
      ...(stored.centerHeader ?? {}),
    },
    print: {
      ...DEFAULT_SETTINGS.print,
      ...(stored.print ?? {}),
    },
    chambers:
      Array.isArray(stored.chambers) && stored.chambers.length > 0
        ? stored.chambers
        : DEFAULT_SETTINGS.chambers,
    doctors:
      Array.isArray(stored.doctors) && stored.doctors.length > 0
        ? stored.doctors
        : DEFAULT_SETTINGS.doctors,
  };
}

export function saveSettings(settings: AppSettings): void {
  safeWriteJson(KEYS.SETTINGS, settings);
}

export function loadReports(settings: AppSettings): SavedReportRecord[] {
  const existing = safeReadJson<SavedReportRecord[] | null>(KEYS.REPORTS, null);
  if (existing !== null) {
    return existing.map((rec) => {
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
    });
  }
  const alreadySeeded = localStorage.getItem(KEYS.SEEDED);
  if (!alreadySeeded) {
    const seeded = getSeedReports(settings);
    safeWriteJson(KEYS.REPORTS, seeded);
    try {
      localStorage.setItem(KEYS.SEEDED, '1');
    } catch {
      // ignore
    }
    return seeded;
  }
  return [];
}

export function saveReports(reports: SavedReportRecord[]): void {
  safeWriteJson(KEYS.REPORTS, reports);
}

export function loadActiveDraft(settings: AppSettings): ReportDraftState {
  const stored = safeReadJson<ReportDraftState | null>(KEYS.ACTIVE_DRAFT, null);
  if (stored && stored.templateId && stored.patient) {
    const fresh = createFreshDraft(settings, stored.templateId);
    return {
      ...fresh,
      ...stored,
      patient: {
        ...fresh.patient,
        ...stored.patient,
      },
      pregnancy: {
        ...fresh.pregnancy,
        ...(stored.pregnancy ?? {}),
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

export function saveActiveDraft(draft: ReportDraftState): void {
  safeWriteJson(KEYS.ACTIVE_DRAFT, draft);
}

export function loadCustomTemplates(): ScanTemplate[] {
  return safeReadJson<ScanTemplate[]>(KEYS.CUSTOM_TEMPLATES, []);
}

export function saveCustomTemplates(templates: ScanTemplate[]): void {
  safeWriteJson(KEYS.CUSTOM_TEMPLATES, templates);
}

export function loadCustomPresets(): CustomPresetRecord[] {
  return safeReadJson<CustomPresetRecord[]>(KEYS.CUSTOM_PRESETS, []);
}

export function saveCustomPresets(presets: CustomPresetRecord[]): void {
  safeWriteJson(KEYS.CUSTOM_PRESETS, presets);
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
    throw new Error('Invalid SonoDesk backup file format.');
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
