export type ReportFormat = 'bd_classic' | 'rsna_structured' | 'compact_bullet';

export type PatientSex = 'Male' | 'Female' | 'Other';

export type AgeUnit = 'Yrs' | 'Mos' | 'Days';

export type TemplateKind =
  | 'general'
  | 'kub'
  | 'early_pregnancy'
  | 'pregnancy_profile'
  | 'postpartum'
  | 'breast'
  | 'soft_tissue';

export type DeliveryMode = 'Post-NVD' | 'Post-LSCS';

export type BreastSide = 'Bilateral' | 'Right Breast' | 'Left Breast';

export type BiradsCategory =
  | 'BI-RADS 1: Negative'
  | 'BI-RADS 2: Benign'
  | 'BI-RADS 3: Probably Benign'
  | 'BI-RADS 4: Suspicious'
  | 'BI-RADS 5: Highly Suggestive of Malignancy';

export interface PresetField {
  key: string;
  label: string;
  placeholder?: string;
  unit?: string;
  type: 'text' | 'number' | 'select';
  options?: string[];
  defaultValue?: string;
}

export interface AbnormalPreset {
  id: string;
  label: string;
  /** 'quick' shows as a 1-click Tier 1 chip; 'advanced' appears in the Tier 2 searchable dropdown */
  tier?: 'quick' | 'advanced';
  /** Optional extra clinical terms/abbreviations to assist Tier 2 search */
  keywords?: string[];
  /** Template string with {fieldKey} or {{fieldKey}} placeholders */
  findingTemplate: string;
  /** Impression line template with {fieldKey} or {{fieldKey}} placeholders */
  impressionTemplate: string;
  fields?: PresetField[];
  /** Optional RSNA sub-point key override (e.g. 'Parenchyma', 'Calculus') */
  rsnaKey?: string;
  /** For OBS presets that supersede the default "Single live intrauterine pregnancy" impression line (e.g. Missed Abortion, Ectopic, IUD) */
  suppressLiveSummary?: boolean;
  isCustom?: boolean;
}

export interface OrganSubPoint {
  label: string;
  normalText: string;
  isSizePoint?: boolean;
}

export interface OrganDefinition {
  id: string;
  label: string;
  sexFilter?: 'Male' | 'Female';
  /** For Postpartum template: show organ only for a specific delivery mode (e.g. 'Post-LSCS') */
  deliveryModeFilter?: DeliveryMode;
  /** Normal description used in BD Classic mode. May include {{sizeClause}} */
  normalClassic: string;
  /** Short normal text for Compact Bullet mode. May include {{sizeClause}} */
  normalCompact: string;
  /** Structured sub-points for RSNA style */
  rsnaPoints: OrganSubPoint[];
  /** Placeholder for the optional normal size input */
  sizePlaceholder?: string;
  /** Default unit hint (e.g. 'cm', 'mm', 'ml') */
  sizeUnitHint?: string;
  presets: AbnormalPreset[];
}

export interface ScanTemplate {
  id: string;
  name: string;
  shortTitle: string;
  category: string;
  kind: TemplateKind;
  normalImpression: string;
  organs: OrganDefinition[];
  isCustom?: boolean;
}

export interface PatientInfo {
  name: string;
  age: string;
  ageUnit: AgeUnit;
  sex: PatientSex;
  phone: string;
  patientId: string;
  referredBy: string;
  date: string; // YYYY-MM-DD
  indication: string;
}

export interface SelectedPresetInstance {
  presetId: string;
  values: Record<string, string>;
}

export interface OrganState {
  status: 'normal' | 'abnormal';
  measurement: string;
  selectedPresets: SelectedPresetInstance[];
  customFinding: string;
  customImpression: string;
  /** Optional direct manual edit of the rendered finding paragraph */
  manualFindingOverride?: string;
}

export interface KubPvrData {
  preVoidMl: string;
  postVoidMl: string;
}

export type EddMode = 'auto' | 'bpd' | 'fl' | 'lmp' | 'manual';

export interface TwinFetusBiometry {
  bpdMm: string;
  hcMm: string;
  acMm: string;
  flMm: string;
  fhrBpm: string;
  presentation: string;
  fetalMovements: string;
  liquorVolume: string;
  afiCm: string;
  sdpCm: string;
}

export interface PostpartumData {
  deliveryMode: DeliveryMode;
  deliveryDate: string; // YYYY-MM-DD
  postpartumDays: string;
}

export interface BreastScanData {
  side: BreastSide;
  birads: BiradsCategory;
}

export interface SoftTissueScanData {
  site: string;
}

export interface PregnancyBiometryData {
  lmp: string; // YYYY-MM-DD
  crlMm: string;
  gsdMm: string; // Mean Sac Diameter (MSD) in mm
  bpdMm: string;
  hcMm: string;
  acMm: string;
  flMm: string;
  fhrBpm: string;
  eddMode: EddMode;
  manualEdd: string; // YYYY-MM-DD
  manualGa: string;
  fetalNumber: string;
  presentation: string;
  fetalMovements: string;
  placentaSite: string;
  placentaGrade: string;
  placentaLowerEdge: string;
  liquorVolume: string;
  afiCm: string;
  sdpCm: string;
  cardiacActivity: string;
  yolkSac: string;
  cervixLengthMm: string;
  cervixLengthCm: string;
  /** Twin / Multiple Pregnancy support */
  isTwin: boolean;
  twinChorionicity: string;
  twinB: TwinFetusBiometry;
  /** Optional Compact Basic Anomaly Survey checklist */
  includeAnomalyChecklist: boolean;
  anomalyChecklist: Record<string, string>;
}

export interface ReportDraftState {
  id: string;
  templateId: string;
  format: ReportFormat;
  patient: PatientInfo;
  organs: Record<string, OrganState>;
  kubPvr: KubPvrData;
  pregnancy: PregnancyBiometryData;
  postpartum: PostpartumData;
  breast: BreastScanData;
  softTissue: SoftTissueScanData;
  adviceList: string[];
  customAdvice: string;
  /** When non-null, user manually edited the Impression textarea */
  impressionOverride: string | null;
  /** When non-null, user manually edited the entire findings text block */
  findingsManualOverride: string | null;
  activeDoctorId: string;
  activeChamberId: string;
}

export interface SavedReportRecord extends ReportDraftState {
  status: 'draft' | 'completed';
  templateName: string;
  impressionPreview: string;
  createdAt: string;
  updatedAt: string;
}

export interface DoctorProfile {
  id: string;
  name: string;
  degrees: string;
  designation: string;
  bmdcReg: string;
  signatureDataUrl: string;
}

export interface ChamberHeader {
  id: string;
  name: string;
  subtitle: string;
  address: string;
  phone: string;
  logoDataUrl: string;
}

export type ProfileMode = 'individual' | 'diagnostic_center';
export type PrintMode = 'blank_a4' | 'preprinted_pad';

export interface PrintSettings {
  mode: PrintMode;
  padTopMarginMm: number;
  padBottomMarginMm: number;
  autoCompact: boolean;
  fitToOnePage: boolean;
  showSignature: boolean;
  showPreparedDate: boolean;
}

export interface AppSettings {
  profileMode: ProfileMode;
  /** Used in Individual Doctor Mode */
  individualDoctor: DoctorProfile;
  chambers: ChamberHeader[];
  defaultChamberId: string;
  /** Used in Diagnostic Center Mode */
  centerHeader: ChamberHeader;
  doctors: DoctorProfile[];
  defaultDoctorId: string;
  print: PrintSettings;
  defaultFormat: ReportFormat;
}

export interface CustomPresetRecord {
  id: string;
  templateId: string;
  organId: string;
  label: string;
  findingText: string;
  impressionText: string;
  createdAt: string;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  settings: AppSettings;
  reports: SavedReportRecord[];
  customTemplates: ScanTemplate[];
  customPresets: CustomPresetRecord[];
}
