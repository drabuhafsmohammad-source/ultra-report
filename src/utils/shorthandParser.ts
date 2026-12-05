import type {
  BreastScanData,
  KubPvrData,
  OrganDefinition,
  PatientSex,
  PregnancyBiometryData,
  ScanTemplate,
  SoftTissueScanData,
} from '../types/usg';
import { crlMmToGaDays, formatGaDays } from './biometry';

export interface ParsedPresetSelection {
  organId: string;
  presetId: string;
  values: Record<string, string>;
  label: string;
}

export interface ParsedOrganUpdate {
  organId: string;
  status: 'normal' | 'abnormal';
  measurement?: string;
  preset?: ParsedPresetSelection;
  customFinding?: string;
  customImpression?: string;
}

export interface LocalParseResult {
  matched: boolean;
  confident: boolean;
  isResetNormal: boolean;
  organUpdates: ParsedOrganUpdate[];
  kubPvrUpdate?: Partial<KubPvrData>;
  pregnancyUpdate?: Partial<PregnancyBiometryData>;
  breastUpdate?: Partial<BreastScanData>;
  softTissueUpdate?: Partial<SoftTissueScanData>;
  suggestedSex?: PatientSex;
  suggestedAdvice: string[];
  summaryParts: string[];
  unmatchedClauses: string[];
}

function extractFirstNumber(text: string): string | null {
  const cleaned = text.replace(
    /\b(?:g(?:r(?:ade)?)?[\s.-]*(?:[123]|i{1,3})\b|(?:1st|2nd|3rd|i{1,3})\s*grade\b|tr[1-5]\b|(?:fl|rpd|bph)[\s.-]*[123]\b)/gi,
    ' '
  );
  const m = cleaned.match(/(\d+(?:\.\d+)?)/);
  return m ? m[1] : null;
}

function extractGrade(text: string, format: 'Grade I' | 'I' | 'Mild'): string | null {
  if (format === 'Mild') {
    if (/\b(severe|gross|marked|g(?:r(?:ade)?)?[\s.-]*(?:iii|3))\b/i.test(text)) {
      return 'Severe';
    }
    if (/\b(mod(?:erate)?|g(?:r(?:ade)?)?[\s.-]*(?:ii|2))\b/i.test(text)) {
      return 'Moderate';
    }
    if (/\b(mild|minimal|g(?:r(?:ade)?)?[\s.-]*(?:i|1))\b/i.test(text)) {
      return 'Mild';
    }
    return null;
  }

  const isRoman = format === 'I';
  if (
    /\b(?:g(?:r(?:ade)?)?[\s.-]*(?:iii|3)|(?:iii|3)(?:rd)?\s*grade|severe)\b/i.test(text) ||
    /\b(?:fl|rpd|bph)[\s.-]*3\b/i.test(text)
  ) {
    return isRoman ? 'III' : 'Grade III';
  }
  if (
    /\b(?:g(?:r(?:ade)?)?[\s.-]*(?:ii|2)|(?:ii|2)(?:nd)?\s*grade|mod(?:erate)?)\b/i.test(text) ||
    /\b(?:fl|rpd|bph)[\s.-]*2\b/i.test(text)
  ) {
    return isRoman ? 'II' : 'Grade II';
  }
  if (
    /\b(?:g(?:r(?:ade)?)?[\s.-]*(?:i|1)|(?:i|1)(?:st)?\s*grade|mild)\b/i.test(text) ||
    /\b(?:fl|rpd|bph)[\s.-]*1\b/i.test(text)
  ) {
    return isRoman ? 'I' : 'Grade I';
  }
  return null;
}

function extractSide(
  text: string,
  allowBilateral = true
): 'Right' | 'Left' | 'Bilateral' | null {
  if (allowBilateral && /\b(b\/l|bilat(?:eral)?|both)\b/i.test(text)) {
    return 'Bilateral';
  }
  if (/\b(rt|right|r\.?)\b/i.test(text) || /^r\s+(?:kidney|renal|ovary|testis|hydrocele|varicocele|hdn|cyst|stone)/i.test(text)) {
    return 'Right';
  }
  if (/\b(lt|left|l\.?)\b/i.test(text) || /^l\s+(?:kidney|renal|ovary|testis|hydrocele|varicocele|hdn|cyst|stone)/i.test(text)) {
    return 'Left';
  }
  return null;
}

function extractPole(text: string): 'upper' | 'mid' | 'lower' | null {
  if (/\bupper\b/i.test(text)) return 'upper';
  if (/\bmid(?:dle)?\b/i.test(text)) return 'mid';
  if (/\blower\b/i.test(text)) return 'lower';
  return null;
}

function extractLobe(text: string): 'right' | 'left' | null {
  if (/\b(rt|right)\b/i.test(text)) return 'right';
  if (/\b(lt|left)\b/i.test(text)) return 'left';
  return null;
}

function splitClauses(raw: string): string[] {
  // Split on commas, semicolons, plus, newlines, or "and"/"with" connectors
  const primary = raw
    .split(/[\n,;+&]+|\band\b|\bwith\b/gi)
    .map((c) => c.trim())
    .filter(Boolean);

  // Also split common unpunctuated multi-shorthand sequences like "fl2 gs12" or "fl2 bph"
  // Keep side/grade modifiers (right, left, mild, moderate, grade 2, gr2, g2, etc.) attached to their pathology keyword.
  const expanded: string[] = [];
  const modifierWords =
    '(?:rt|lt|r|l|right|left|bilateral|bilat|both|mild|minimal|moderate|mod|severe|gross|marked|acute|chronic|single|multiple|few|simple|early|complete|marginal|low[\\s-]*lying|(?:ir)?regular|g(?:r(?:ade)?)?[\\s.-]*(?:[123]|i{1,3})|(?:1st|2nd|3rd|i{1,3})\\s*grade)';
  const pathologyStarts =
    '(?:fl\\s*[123]?\\b|fatty\\s+liver|steatosis|hepatomegaly|hm\\s+\\d|cld|cirrhosis|liver\\s+(?:cyst|abscess|hemangioma)|gs\\s*\\d+|gall\\s*stone|cholelithiasis|gb\\s+(?:stone|sludge|polyp)|sludge|cholecystitis|splenomegaly|sm\\s+\\d|renal\\s+(?:stone|cyst|calcul)|kidney\\s+(?:stone|cyst|calcul)|cortical\\s+cyst|hdn|hydronephrosis|hun|rpd|cystitis|vesical|bladder\\s+stone|pvr|pre\\s*(?:void|\\d+)|bph|prostatomegaly|prostate|fibroid|myoma|adenomyosis|bulky\\s+uterus|ovarian\\s+cyst|pcod|pcos|ascites|pleural\\s+effusion|appendicitis|pod\\s+fluid|crl|msd|gsd|bpd|hc|ac|fl\\s+\\d{2}|fhr|afi|sdp|oligo(?:hydramnios)?|poly(?:hydramnios)?|previa|nuchal\\s+cord|iugr|fgr|(?:missed|complete|incomplete|inevitable|septic|threatened)\\s+(?:abortion|miscarriage)|blighted\\s+ovum|anembryonic|open\\s+(?:internal\\s+)?os|dilated\\s+os|sch|subchorionic|rpoc|ectopic|molar|mng|thyroiditis|hashimoto|colloid\\s+cyst|thyroid\\s+nodule|fibroadenoma|fibrocystic|mastitis|gynecomastia|hydrocele|varicocele|epididymo|torsion|lipoma|sebaceous|ganglion)';
  const tokenBoundary = new RegExp(
    `(?<!\\b${modifierWords}\\s+)(?=\\b(?:${modifierWords}\\s+)*${pathologyStarts}\\b)`,
    'gi'
  );

  for (const part of primary) {
    // Only split space-separated tokens if there are multiple recognized clinical starts and no complex sentence prose
    const splits = part
      .split(tokenBoundary)
      .map((s) => s.trim())
      .filter(Boolean);
    if (splits.length > 1 && part.split(/\s+/).length <= 10) {
      expanded.push(...splits);
    } else {
      expanded.push(part);
    }
  }
  return expanded;
}

function isFillerClause(clause: string): boolean {
  return /^(?:rest\s+(?:is\s+)?(?:all\s+)?(?:normal|nl|unremarkable|nad|ok|clear)|others?\s+(?:are\s+)?(?:normal|nl)|other\s+organs?\s+normal|nad|unremarkable|normal\s+wall)$/i.test(
    clause.trim()
  );
}

function isNormalPregnancyInput(raw: string): boolean {
  return /^(?:(?:single\s+)?(?:live\s+)?normal\s+(?:intrauterine\s+)?pregnancy(?:\s+profile|\s+scan|\s+study)?|normal\s+(?:obs|obstetric(?:s)?|early\s+pregnancy|pregnancy\s+scan|pregnancy\s+study)|live\s+normal\s+pregnancy|normal\s+single\s+live\s+pregnancy)$/i.test(
    raw.trim()
  );
}

function isAllNormalInput(raw: string): boolean {
  return /^(?:all\s+)?(?:normal|nl|nad|normal\s+(?:study|scan|report|abdomen|whole\s+abdomen|kub|pelvis|thyroid|breast|scrotum|postpartum)|all\s+clear|unremarkable|reset)$/i.test(
    raw.trim()
  );
}

function buildPresetDefaults(
  template: ScanTemplate,
  organId: string,
  presetId: string,
  overrides: Record<string, string>
): { organId: string; presetId: string; label: string; values: Record<string, string> } | null {
  const organ = template.organs.find((o) => o.id === organId);
  const preset = organ?.presets.find((p) => p.id === presetId);
  if (!organ || !preset) return null;

  const values: Record<string, string> = {};
  for (const field of preset.fields ?? []) {
    values[field.key] = field.defaultValue ?? '';
  }
  for (const [k, v] of Object.entries(overrides)) {
    if (v !== undefined && v !== '') {
      values[k] = v;
    }
  }
  return {
    organId,
    presetId,
    label: preset.label,
    values,
  };
}

export function parseLocalShorthand(params: {
  input: string;
  template: ScanTemplate;
  visibleOrgans: OrganDefinition[];
  patientSex: PatientSex;
  scanDate: string;
}): LocalParseResult {
  const { input, template } = params;
  const trimmed = input.trim();

  const emptyResult: LocalParseResult = {
    matched: false,
    confident: false,
    isResetNormal: false,
    organUpdates: [],
    suggestedAdvice: [],
    summaryParts: [],
    unmatchedClauses: [],
  };

  if (!trimmed) return emptyResult;

  const isPregTemplate =
    template.kind === 'early_pregnancy' ||
    template.kind === 'whole_abdomen_early_pregnancy' ||
    template.kind === 'pregnancy_profile' ||
    template.kind === 'whole_abdomen_pregnancy';

  if (isNormalPregnancyInput(trimmed)) {
    return {
      matched: true,
      confident: true,
      isResetNormal: true,
      organUpdates: [],
      pregnancyUpdate: isPregTemplate
        ? {
            cardiacActivity: 'Present',
            fhrRhythm: 'Regular',
            fetalMovements: 'Present / Active',
            liquorVolume: 'Adequate',
          }
        : undefined,
      suggestedSex: 'Female',
      suggestedAdvice: [],
      summaryParts: [
        isPregTemplate
          ? `Normal pregnancy (${template.shortTitle} reset to Normal)`
          : `All ${template.shortTitle} organs reset to Normal`,
      ],
      unmatchedClauses: [],
    };
  }

  if (isAllNormalInput(trimmed)) {
    return {
      matched: true,
      confident: true,
      isResetNormal: true,
      organUpdates: [],
      suggestedAdvice: [],
      summaryParts: [`All ${template.shortTitle} organs reset to Normal`],
      unmatchedClauses: [],
    };
  }

  const clauses = splitClauses(trimmed);
  const organUpdates: ParsedOrganUpdate[] = [];
  const kubPvrUpdate: Partial<KubPvrData> = {};
  const pregnancyUpdate: Partial<PregnancyBiometryData> = {};
  const breastUpdate: Partial<BreastScanData> = {};
  const softTissueUpdate: Partial<SoftTissueScanData> = {};
  const suggestedAdvice = new Set<string>();
  const summaryParts: string[] = [];
  const unmatchedClauses: string[] = [];
  let suggestedSex: PatientSex | undefined;
  let isResetNormal = false;

  const hasOrgan = (id: string) => template.organs.some((o) => o.id === id);

  const pushPreset = (
    organId: string,
    presetId: string,
    overrides: Record<string, string>,
    summaryLabel: string
  ): boolean => {
    const built = buildPresetDefaults(template, organId, presetId, overrides);
    if (!built) return false;
    organUpdates.push({
      organId,
      status: 'abnormal',
      preset: built,
    });
    summaryParts.push(summaryLabel);
    return true;
  };

  for (const rawClause of clauses) {
    const c = rawClause.trim();
    if (!c) continue;
    if (isFillerClause(c)) {
      continue;
    }
    if (isAllNormalInput(c) || isNormalPregnancyInput(c)) {
      isResetNormal = true;
      if (isNormalPregnancyInput(c) && isPregTemplate) {
        pregnancyUpdate.cardiacActivity = 'Present';
        pregnancyUpdate.fhrRhythm = 'Regular';
        pregnancyUpdate.fetalMovements = 'Present / Active';
        pregnancyUpdate.liquorVolume = 'Adequate';
        summaryParts.push('Normal Pregnancy');
      }
      continue;
    }

    const lower = c.toLowerCase();
    let handled = false;

    // --- 1. LIVER (Whole Abdomen) ---
    if (
      hasOrgan('liver') &&
      /^(?:fl\s*[123]?|fl[123]|fatty\s+liver.*|.*fatty\s+(?:liver|infiltration).*|.*steatosis.*)$/i.test(lower)
    ) {
      const grade = extractGrade(lower, 'Grade I') ?? 'Grade I';
      const liverSize = /\b(?:enlarged|hepatomegaly|mildly\s+enlarged)\b/i.test(lower)
        ? 'mildly enlarged'
        : 'normal in size';
      handled = pushPreset('liver', 'liver_fatty', { grade, liverSize }, `Fatty Liver (${grade})`);
      suggestedAdvice.add('Correlate with LFT and fasting lipid profile.');
    } else if (
      hasOrgan('liver') &&
      /\b(?:hepatomegaly|enlarged\s+liver|hm)\b/i.test(lower)
    ) {
      const num = extractFirstNumber(lower);
      handled = pushPreset(
        'liver',
        'liver_hepatomegaly',
        num ? { size: num } : {},
        `Hepatomegaly${num ? ` (${num} cm)` : ''}`
      );
      suggestedAdvice.add('Correlate with LFT and fasting lipid profile.');
    } else if (
      hasOrgan('liver') &&
      /\b(?:cld|cirrhosis|coarse\s+liver)\b/i.test(lower)
    ) {
      handled = pushPreset('liver', 'liver_cld', {}, 'Chronic Liver Disease (CLD)');
      suggestedAdvice.add('Correlate with LFT and fasting lipid profile.');
    } else if (
      hasOrgan('liver') &&
      /\b(?:liver|hepatic)\s+(?:simple\s+)?cyst\b/i.test(lower)
    ) {
      const num = extractFirstNumber(lower);
      const lobe = extractLobe(lower) ?? 'right';
      handled = pushPreset(
        'liver',
        'liver_cyst',
        { ...(num ? { size: num } : {}), lobe },
        `Simple Hepatic Cyst${num ? ` (${num} mm)` : ''}`
      );
    } else if (hasOrgan('liver') && /\bhemangioma\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      const lobe = extractLobe(lower) ?? 'right';
      handled = pushPreset(
        'liver',
        'liver_hemangioma',
        { ...(num ? { size: num } : {}), lobe },
        `Hepatic Hemangioma${num ? ` (${num} mm)` : ''}`
      );
    } else if (hasOrgan('liver') && /\b(?:liver|hepatic)\s+abscess\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      const lobe = extractLobe(lower) ?? 'right';
      handled = pushPreset(
        'liver',
        'liver_abscess',
        { ...(num ? { size: num } : {}), lobe },
        `Liver Abscess${num ? ` (${num} cm)` : ''}`
      );
    } else if (hasOrgan('liver') && /\bihbr\b/i.test(lower)) {
      const grade = /\bmod/i.test(lower) ? 'Moderate' : 'Mild';
      handled = pushPreset('liver', 'liver_ihbr', { grade }, `${grade} IHBR Dilatation`);
    }

    // --- 2. GALLBLADDER ---
    else if (
      hasOrgan('gall_bladder') &&
      (/^(?:gs\s*\d*|multi(?:ple)?\s+gs.*)$/i.test(lower) ||
        /\b(?:gall\s*stones?|gb\s+(?:stone|calcul(?:us|i))|cholelithiasis)\b/i.test(lower))
    ) {
      const count = /\b(?:multi(?:ple)?|few|several|stones|calculi)\b/i.test(lower)
        ? 'multiple'
        : 'single';
      const num = extractFirstNumber(lower);
      handled = pushPreset(
        'gall_bladder',
        'gb_stone',
        { count, ...(num ? { size: num } : {}) },
        `Cholelithiasis (${count}${num ? `, ${num} mm` : ''})`
      );
    } else if (hasOrgan('gall_bladder') && /\b(?:gb\s+sludge|sludge|biliary\s+sludge)\b/i.test(lower)) {
      handled = pushPreset('gall_bladder', 'gb_sludge', {}, 'Gallbladder Sludge');
    } else if (hasOrgan('gall_bladder') && /\b(?:gb|gallbladder)\s+polyp\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      handled = pushPreset('gall_bladder', 'gb_polyp', num ? { size: num } : {}, `GB Polyp`);
    } else if (hasOrgan('gall_bladder') && /\b(?:acute\s+)?cholecystitis\b/i.test(lower)) {
      const isChronic = /\bchronic\b/i.test(lower);
      const num = extractFirstNumber(lower);
      handled = pushPreset(
        'gall_bladder',
        isChronic ? 'gb_chronic_cholecystitis' : 'gb_cholecystitis',
        num ? { size: num } : {},
        isChronic ? 'Chronic Cholecystitis' : 'Acute Cholecystitis'
      );
    } else if (hasOrgan('gall_bladder') && /\b(?:post[\s-]*chole(?:cystectomy)?|absent\s+gb|gb\s+absent)\b/i.test(lower)) {
      handled = pushPreset('gall_bladder', 'gb_post_chole', {}, 'Post-Cholecystectomy Status');
    } else if (hasOrgan('gall_bladder') && /\bcbd\s+stone\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      handled = pushPreset(
        'gall_bladder',
        'gb_cbd_stone',
        num ? { stone_size: num } : {},
        'Choledocholithiasis (CBD Stone)'
      );
    }

    // --- 3. PANCREAS & SPLEEN ---
    else if (
      hasOrgan('pancreas') &&
      /\b(?:pancreas\s+(?:gas|obscured|not\s+visualized)|obscured\s+pancreas|bowel\s+gas)\b/i.test(lower)
    ) {
      const degree = /\bcomplete/i.test(lower) ? 'completely' : 'partially';
      handled = pushPreset('pancreas', 'pancreas_obscured', { degree }, 'Pancreas Obscured by Gas');
    } else if (hasOrgan('pancreas') && /\bpancreatitis\b/i.test(lower)) {
      const isChronic = /\bchronic\b/i.test(lower);
      handled = pushPreset(
        'pancreas',
        isChronic ? 'pancreas_chronic' : 'pancreas_acute',
        {},
        isChronic ? 'Chronic Pancreatitis' : 'Acute Pancreatitis'
      );
    } else if (
      hasOrgan('spleen') &&
      /\b(?:splenomegaly|enlarged\s+spleen|sm)\b/i.test(lower) &&
      !/\bsmall\b/i.test(lower)
    ) {
      const num = extractFirstNumber(lower);
      handled = pushPreset(
        'spleen',
        'spleen_enlarged',
        num ? { size: num } : {},
        `Splenomegaly${num ? ` (${num} cm)` : ''}`
      );
    }

    // --- 4. KIDNEYS & URETERS (Whole Abdomen OR KUB with PVR) ---
    else if (
      /\b(?:renal\s+(?:stone|calcul(?:us|i))|kidney\s+(?:stone|calcul(?:us|i))|nephrolithiasis|rk\s+stone|lk\s+stone)\b/i.test(
        lower
      )
    ) {
      const side = extractSide(lower, true) ?? 'Right';
      const pole = extractPole(lower);
      const num = extractFirstNumber(lower);

      if (hasOrgan('kidneys')) {
        handled = pushPreset(
          'kidneys',
          'kid_stone',
          { side, ...(pole ? { pole } : {}), ...(num ? { size: num } : {}) },
          `${side} Renal Calculus${num ? ` (${num} mm)` : ''}`
        );
      } else if (hasOrgan('right_kidney') && hasOrgan('left_kidney')) {
        const kubPole = pole ? `${pole} pole` : 'lower pole';
        const kubSize = num ?? undefined;
        if (side === 'Left') {
          handled = pushPreset(
            'left_kidney',
            'lk_stone',
            { pole: kubPole, ...(kubSize ? { size: kubSize } : {}) },
            `Left Renal Calculus`
          );
        } else if (side === 'Bilateral') {
          const r = pushPreset(
            'right_kidney',
            'rk_stone',
            { pole: kubPole, ...(kubSize ? { size: kubSize } : {}) },
            'Right Renal Calculus'
          );
          const l = pushPreset(
            'left_kidney',
            'lk_stone',
            { pole: kubPole, ...(kubSize ? { size: kubSize } : {}) },
            'Left Renal Calculus'
          );
          handled = r && l;
        } else {
          handled = pushPreset(
            'right_kidney',
            'rk_stone',
            { pole: kubPole, ...(kubSize ? { size: kubSize } : {}) },
            'Right Renal Calculus'
          );
        }
      }
    } else if (/\b(?:hdn|hydronephrosis|pcs\s+dilatation)\b/i.test(lower)) {
      const grade = extractGrade(lower, 'Mild') ?? 'Mild';
      const side = extractSide(lower, true) ?? 'Right';
      if (hasOrgan('kidneys')) {
        handled = pushPreset(
          'kidneys',
          'kid_hdn',
          { grade, side },
          `${grade} ${side} Hydronephrosis`
        );
      } else if (hasOrgan('right_kidney') && hasOrgan('left_kidney')) {
        if (side === 'Left') {
          handled = pushPreset('left_kidney', 'lk_hdn', { grade }, `${grade} Left Hydronephrosis`);
        } else if (side === 'Bilateral') {
          handled =
            pushPreset('right_kidney', 'rk_hdn', { grade }, `${grade} Right Hydronephrosis`) &&
            pushPreset('left_kidney', 'lk_hdn', { grade }, `${grade} Left Hydronephrosis`);
        } else {
          handled = pushPreset('right_kidney', 'rk_hdn', { grade }, `${grade} Right Hydronephrosis`);
        }
      }
    } else if (/\b(?:hun|hdun|hydroureteronephrosis)\b/i.test(lower)) {
      const grade = extractGrade(lower, 'Mild') ?? 'Mild';
      const side = extractSide(lower, true) ?? 'Right';
      const num = extractFirstNumber(lower);
      if (hasOrgan('kidneys')) {
        handled = pushPreset(
          'kidneys',
          'kid_hun',
          { grade, side, ...(num ? { size: num } : {}) },
          `${grade} ${side} Hydroureteronephrosis`
        );
      } else if (hasOrgan('right_kidney') && hasOrgan('left_kidney')) {
        if (side === 'Left') {
          handled = pushPreset('left_kidney', 'lk_hun', { grade, ...(num ? { size: num } : {}) }, `${grade} Left Hydroureteronephrosis`);
        } else if (side === 'Bilateral') {
          handled =
            pushPreset('right_kidney', 'rk_hun', { grade, ...(num ? { size: num } : {}) }, `${grade} Right Hydroureteronephrosis`) &&
            pushPreset('left_kidney', 'lk_hun', { grade, ...(num ? { size: num } : {}) }, `${grade} Left Hydroureteronephrosis`);
        } else {
          handled = pushPreset('right_kidney', 'rk_hun', { grade, ...(num ? { size: num } : {}) }, `${grade} Right Hydroureteronephrosis`);
        }
      }
    } else if (/\b(?:rpd|renal\s+parenchymal|ckd)\b/i.test(lower)) {
      const grade = extractGrade(lower, 'Grade I') ?? 'Grade I';
      const side = extractSide(lower, true) ?? 'Bilateral';
      if (hasOrgan('kidneys')) {
        handled = pushPreset('kidneys', 'kid_rpd', { grade, side }, `${grade} RPD`);
      } else if (hasOrgan('right_kidney') && hasOrgan('left_kidney')) {
        if (side === 'Right') {
          handled = pushPreset('right_kidney', 'rk_rpd', { grade }, `${grade} Right RPD`);
        } else if (side === 'Left') {
          handled = pushPreset('left_kidney', 'lk_rpd', { grade }, `${grade} Left RPD`);
        } else {
          handled =
            pushPreset('right_kidney', 'rk_rpd', { grade }, `${grade} Right RPD`) &&
            pushPreset('left_kidney', 'lk_rpd', { grade }, `${grade} Left RPD`);
        }
      }
      if (handled) suggestedAdvice.add('Correlate with renal function tests (RFT).');
    } else if (/\b(?:aml|angiomyolipoma)\b/i.test(lower)) {
      const side = extractSide(lower, true) ?? 'Right';
      const num = extractFirstNumber(lower);
      if (hasOrgan('kidneys')) {
        handled = pushPreset('kidneys', 'kid_aml', { side, ...(num ? { size: num } : {}) }, `${side} Renal AML`);
      } else if (hasOrgan('right_kidney') && hasOrgan('left_kidney')) {
        const target = side === 'Left' ? 'left_kidney' : 'right_kidney';
        const presetId = side === 'Left' ? 'lk_aml' : 'rk_aml';
        handled = pushPreset(target, presetId, num ? { size: num } : {}, `${side === 'Left' ? 'Left' : 'Right'} Renal AML`);
      }
    } else if (/\b(?:ectopic\s+kidney|pelvic\s+kidney)\b/i.test(lower)) {
      const side = extractSide(lower, false) ?? 'Right';
      if (hasOrgan('kidneys')) {
        handled = pushPreset('kidneys', 'kid_ectopic', { side }, `${side} Ectopic Kidney`);
      } else if (hasOrgan('right_kidney') && hasOrgan('left_kidney')) {
        const target = side === 'Left' ? 'left_kidney' : 'right_kidney';
        const presetId = side === 'Left' ? 'lk_ectopic' : 'rk_ectopic';
        handled = pushPreset(target, presetId, {}, `${side} Ectopic Kidney`);
      }
    } else if (/\b(?:contracted\s+kidney|shrunken\s+kidney)\b/i.test(lower)) {
      const side = extractSide(lower, true) ?? 'Right';
      const num = extractFirstNumber(lower);
      if (hasOrgan('kidneys')) {
        handled = pushPreset('kidneys', 'kid_contracted', { side, ...(num ? { size: num } : {}) }, `${side} Contracted Kidney`);
      } else if (hasOrgan('right_kidney') && hasOrgan('left_kidney')) {
        const target = side === 'Left' ? 'left_kidney' : 'right_kidney';
        const presetId = side === 'Left' ? 'lk_contracted' : 'rk_contracted';
        handled = pushPreset(target, presetId, num ? { size: num } : {}, `${side === 'Left' ? 'Left' : 'Right'} Contracted Kidney`);
      }
    } else if (/\b(?:renal\s+mass|renal\s+sol|rcc)\b/i.test(lower)) {
      const side = extractSide(lower, false) ?? 'Right';
      const num = extractFirstNumber(lower);
      if (hasOrgan('kidneys')) {
        handled = pushPreset('kidneys', 'kid_mass', { side, ...(num ? { size: num } : {}) }, `${side} Renal Mass`);
      } else if (hasOrgan('right_kidney') && hasOrgan('left_kidney')) {
        const target = side === 'Left' ? 'left_kidney' : 'right_kidney';
        const presetId = side === 'Left' ? 'lk_mass' : 'rk_mass';
        handled = pushPreset(target, presetId, num ? { size: num } : {}, `${side} Renal Mass`);
      }
    } else if (/\b(?:renal|kidney|cortical)\s+(?:simple\s+)?cyst\b/i.test(lower)) {
      const side = extractSide(lower, true) ?? 'Right';
      const pole = extractPole(lower);
      const num = extractFirstNumber(lower);
      if (hasOrgan('kidneys')) {
        handled = pushPreset(
          'kidneys',
          'kid_cyst',
          { side, ...(pole ? { pole } : {}), ...(num ? { size: num } : {}) },
          `${side} Renal Cyst${num ? ` (${num} mm)` : ''}`
        );
      } else if (hasOrgan('right_kidney') && hasOrgan('left_kidney')) {
        const target = side === 'Left' ? 'left_kidney' : 'right_kidney';
        const presetId = side === 'Left' ? 'lk_cyst' : 'rk_cyst';
        handled = pushPreset(
          target,
          presetId,
          num ? { size: num } : {},
          `${side === 'Left' ? 'Left' : 'Right'} Renal Cyst`
        );
      }
    }

    // --- 5. URINARY BLADDER & PVR ---
    else if (/\bcystitis\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('urinary_bladder')) {
        handled = pushPreset('urinary_bladder', 'ub_cystitis', num ? { size: num } : {}, 'Cystitis');
      } else if (hasOrgan('kub_bladder')) {
        handled = pushPreset('kub_bladder', 'kub_cystitis', {}, 'Cystitis');
      } else if (hasOrgan('la_bladder')) {
        handled = pushPreset('la_bladder', 'la_cystitis', {}, 'Cystitis');
      }
      if (handled) suggestedAdvice.add('Urine R/M/E & C/S correlation is advised.');
    } else if (/\b(?:vesical|bladder)\s+(?:stone|calcul(?:us|i))\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('urinary_bladder')) {
        handled = pushPreset('urinary_bladder', 'ub_stone', num ? { size: num } : {}, 'Vesical Calculus');
      } else if (hasOrgan('kub_bladder')) {
        handled = pushPreset('kub_bladder', 'kub_vesical_stone', num ? { size: num } : {}, 'Vesical Calculus');
      } else if (hasOrgan('la_bladder')) {
        handled = pushPreset('la_bladder', 'la_stone', num ? { size: num } : {}, 'Vesical Calculus');
      }
    } else if (/\b(?:bladder\s+(?:mass|polyp|growth|tumor)|tcc)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('urinary_bladder')) {
        handled = pushPreset('urinary_bladder', 'ub_mass', num ? { size: num } : {}, 'Bladder Mass');
      } else if (hasOrgan('kub_bladder')) {
        handled = pushPreset('kub_bladder', 'kub_mass', num ? { size: num } : {}, 'Bladder Mass');
      } else if (hasOrgan('la_bladder')) {
        handled = pushPreset('la_bladder', 'la_mass', num ? { size: num } : {}, 'Bladder Mass');
      }
    } else if (/\b(?:foley|catheter\s+in[\s-]*situ)\b/i.test(lower)) {
      if (hasOrgan('urinary_bladder')) {
        handled = pushPreset('urinary_bladder', 'ub_foley', {}, "Foley's Catheter In-Situ");
      } else if (hasOrgan('kub_bladder')) {
        handled = pushPreset('kub_bladder', 'kub_foley', {}, "Foley's Catheter In-Situ");
      } else if (hasOrgan('la_bladder')) {
        handled = pushPreset('la_bladder', 'la_foley', {}, "Foley's Catheter In-Situ");
      }
    } else if (/\b(?:trabeculated\s+bladder|bladder\s+diverticulum|diverticulum)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('urinary_bladder')) {
        handled = pushPreset('urinary_bladder', 'ub_diverticulum', num ? { size: num } : {}, 'Trabeculated Bladder / Diverticulum');
      } else if (hasOrgan('kub_bladder')) {
        handled = pushPreset('kub_bladder', 'kub_diverticulum', num ? { size: num } : {}, 'Trabeculated Bladder / Diverticulum');
      } else if (hasOrgan('la_bladder')) {
        handled = pushPreset('la_bladder', 'la_diverticulum', num ? { size: num } : {}, 'Trabeculated Bladder / Diverticulum');
      }
    } else if (/\b(?:pvr|post[\s-]*void(?:\s+residual)?|residual\s+urine)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (template.kind === 'kub') {
        kubPvrUpdate.postVoidMl = num ?? '85';
        summaryParts.push(`PVR ${kubPvrUpdate.postVoidMl} ml`);
        handled = true;
      } else if (hasOrgan('urinary_bladder')) {
        handled = pushPreset(
          'urinary_bladder',
          'ub_pvr',
          num ? { size: num } : {},
          `Significant PVR${num ? ` (${num} ml)` : ''}`
        );
      } else if (hasOrgan('la_bladder')) {
        handled = pushPreset(
          'la_bladder',
          'la_pvr',
          num ? { size: num } : {},
          `Significant PVR${num ? ` (${num} ml)` : ''}`
        );
      }
      if (handled) suggestedAdvice.add('Urine R/M/E & C/S correlation is advised.');
    } else if (template.kind === 'kub' && /\bpre[\s-]*void\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (num) {
        kubPvrUpdate.preVoidMl = num;
        summaryParts.push(`Pre-void ${num} ml`);
        handled = true;
      }
    }

    // --- 6. PROSTATE / BPH ---
    else if (/\b(?:prostatic\s+calcif(?:ic|ication|ications)?|prostate\s+calcif(?:ic|ication|ications)?|corpora\s+amylacea)\b/i.test(lower)) {
      suggestedSex = 'Male';
      if (hasOrgan('prostate')) {
        handled = pushPreset('prostate', 'pros_calcification', {}, 'Prostatic Calcification');
      } else if (hasOrgan('kub_prostate')) {
        handled = pushPreset('kub_prostate', 'kub_pros_calc', {}, 'Prostatic Calcification');
      } else if (hasOrgan('la_prostate')) {
        handled = pushPreset('la_prostate', 'la_pros_calc', {}, 'Prostatic Calcification');
      }
    } else if (/\b(?:post[\s-]*turp|turp)\b/i.test(lower)) {
      suggestedSex = 'Male';
      if (hasOrgan('prostate')) {
        handled = pushPreset('prostate', 'pros_post_turp', {}, 'Post-TURP Status');
      } else if (hasOrgan('kub_prostate')) {
        handled = pushPreset('kub_prostate', 'kub_pros_post_turp', {}, 'Post-TURP Status');
      } else if (hasOrgan('la_prostate')) {
        handled = pushPreset('la_prostate', 'la_pros_post_turp', {}, 'Post-TURP Status');
      }
    } else if (
      /\b(?:bph|bph[123]|beg|prostatomegaly|enlarged\s+prostate|prostate)\b/i.test(lower)
    ) {
      const grade = extractGrade(lower, 'Grade I') ?? 'Grade I';
      const num = extractFirstNumber(lower);
      if (hasOrgan('prostate')) {
        suggestedSex = 'Male';
        handled = pushPreset(
          'prostate',
          'pros_prostatomegaly',
          { grade, ...(num ? { size: num } : {}) },
          `Prostatomegaly (${grade}${num ? `, ${num} gm` : ''})`
        );
      } else if (hasOrgan('kub_prostate')) {
        suggestedSex = 'Male';
        const kubPreset =
          grade === 'Grade III' ? 'kub_pros_g3' : grade === 'Grade II' ? 'kub_pros_g2' : 'kub_pros_g1';
        handled = pushPreset(
          'kub_prostate',
          kubPreset,
          num ? { weight: num } : {},
          `${grade} Prostatomegaly`
        );
      } else if (hasOrgan('la_prostate')) {
        suggestedSex = 'Male';
        handled = pushPreset(
          'la_prostate',
          'la_bph',
          { grade, ...(num ? { weight: num } : {}) },
          `${grade} Prostatomegaly`
        );
      }
    }

    // --- 7. UTERUS & OVARIES & PERITONEUM ---
    else if (/\b(?:fibroid|myoma|leiomyoma)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('uterus')) {
        suggestedSex = 'Female';
        handled = pushPreset('uterus', 'ut_fibroid', num ? { size: num } : {}, 'Uterine Fibroid');
      } else if (hasOrgan('la_uterus')) {
        suggestedSex = 'Female';
        handled = pushPreset('la_uterus', 'la_fibroid', num ? { size: num } : {}, 'Uterine Fibroid');
      }
    } else if (/\badenomyosis\b/i.test(lower)) {
      if (hasOrgan('uterus')) {
        suggestedSex = 'Female';
        handled = pushPreset('uterus', 'ut_adenomyosis', {}, 'Adenomyosis');
      } else if (hasOrgan('la_uterus')) {
        suggestedSex = 'Female';
        handled = pushPreset('la_uterus', 'la_adenomyosis', {}, 'Adenomyosis');
      }
    } else if (/\bbulky\s+uterus\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('uterus')) {
        suggestedSex = 'Female';
        handled = pushPreset('uterus', 'ut_bulky', num ? { size: num } : {}, 'Bulky Uterus');
      } else if (hasOrgan('la_uterus')) {
        suggestedSex = 'Female';
        handled = pushPreset('la_uterus', 'la_bulky', num ? { size: num } : {}, 'Bulky Uterus');
      }
    } else if (/\b(?:post[\s-]*hysterectomy|hysterectomy|absent\s+uterus|tah)\b/i.test(lower)) {
      suggestedSex = 'Female';
      if (hasOrgan('uterus')) {
        handled = pushPreset('uterus', 'ut_post_hyst', {}, 'Post-Hysterectomy Status');
      } else if (hasOrgan('la_uterus')) {
        handled = pushPreset('la_uterus', 'la_post_hyst', {}, 'Post-Hysterectomy Status');
      }
    } else if (/\b(?:prolaps(?:e|ed)?\s+uterus|uterine\s+prolapse|uv\s+prolapse|procidentia|low[\s-]*lying\s+uterus|uterine\s+descent)\b/i.test(lower)) {
      suggestedSex = 'Female';
      const grade = /\b(?:3|iii|procidentia|complete)\b/i.test(lower)
        ? 'Grade III uterovaginal prolapse (procidentia)'
        : /\b(?:2|ii)\b/i.test(lower)
          ? 'Grade II uterovaginal prolapse'
          : /\b(?:1|i)\b/i.test(lower)
            ? 'Grade I uterovaginal prolapse'
            : 'Low-lying uterus (mild pelvic descent)';
      if (hasOrgan('uterus')) {
        handled = pushPreset('uterus', 'ut_prolapse', { grade }, 'Low-Lying / Prolapsed Uterus');
      } else if (hasOrgan('la_uterus')) {
        handled = pushPreset('la_uterus', 'la_prolapse', { grade }, 'Low-Lying / Prolapsed Uterus');
      }
    } else if (/\b(?:retroverted\s+uterus|rvf|retroflexed)\b/i.test(lower)) {
      suggestedSex = 'Female';
      if (hasOrgan('uterus')) {
        handled = pushPreset('uterus', 'ut_retroverted', {}, 'Retroverted Uterus');
      } else if (hasOrgan('la_uterus')) {
        handled = pushPreset('la_uterus', 'la_retroverted', {}, 'Retroverted Uterus');
      }
    } else if (/\bendometrial\s+polyp\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      suggestedSex = 'Female';
      if (hasOrgan('uterus')) {
        handled = pushPreset('uterus', 'ut_endo_polyp', num ? { size: num } : {}, 'Endometrial Polyp');
      } else if (hasOrgan('la_uterus')) {
        handled = pushPreset('la_uterus', 'la_endo_polyp', num ? { size: num } : {}, 'Endometrial Polyp');
      }
    } else if (/\b(?:endometrial\s+hyperplasia|thickened\s+endometrium|thick\s+endometrium)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      suggestedSex = 'Female';
      if (hasOrgan('uterus')) {
        handled = pushPreset('uterus', 'ut_endo_thick', num ? { size: num } : {}, 'Thickened Endometrium');
      } else if (hasOrgan('la_uterus')) {
        handled = pushPreset('la_uterus', 'la_endo_thick', num ? { size: num } : {}, 'Thickened Endometrium');
      }
    } else if (/\b(?:iucd|cu[\s-]*t|copper\s+t|iud\s+in\s+situ)\b/i.test(lower)) {
      suggestedSex = 'Female';
      const position = /\blow[\s-]*lying|displaced\b/i.test(lower)
        ? 'low-lying (displaced toward the lower uterine segment)'
        : 'normally sited in the upper endometrial cavity';
      if (hasOrgan('uterus')) {
        handled = pushPreset('uterus', 'ut_iucd', { position }, 'IUCD In-Situ');
      } else if (hasOrgan('la_uterus')) {
        handled = pushPreset('la_uterus', 'la_iucd', { position }, 'IUCD In-Situ');
      }
    } else if (/\b(?:bicornuate|septate|arcuate)\b/i.test(lower)) {
      suggestedSex = 'Female';
      const variant = /\bseptate\b/i.test(lower) ? 'septate' : /\barcuate\b/i.test(lower) ? 'arcuate' : 'bicornuate';
      if (hasOrgan('uterus')) {
        handled = pushPreset('uterus', 'ut_anomaly', { variant }, `Congenital Uterine Anomaly (${variant})`);
      } else if (hasOrgan('la_uterus')) {
        handled = pushPreset('la_uterus', 'la_anomaly', { variant }, `Congenital Uterine Anomaly (${variant})`);
      }
    } else if (/\bnabothian\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      suggestedSex = 'Female';
      if (hasOrgan('uterus')) {
        handled = pushPreset('uterus', 'ut_nabothian', num ? { size: num } : {}, 'Nabothian Cyst(s)');
      } else if (hasOrgan('la_uterus')) {
        handled = pushPreset('la_uterus', 'la_nabothian', num ? { size: num } : {}, 'Nabothian Cyst(s)');
      }
    } else if (/\b(?:pyometra|hematometra)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      suggestedSex = 'Female';
      const collectionType = /\bhematometra\b/i.test(lower)
        ? 'anechoic fluid collection (hematometra)'
        : 'echogenic fluid with debris (pyometra)';
      if (hasOrgan('uterus')) {
        handled = pushPreset('uterus', 'ut_pyometra', { collectionType, ...(num ? { size: num } : {}) }, 'Pyometra / Hematometra');
      } else if (hasOrgan('la_uterus')) {
        handled = pushPreset('la_uterus', 'la_pyometra', { collectionType, ...(num ? { size: num } : {}) }, 'Pyometra / Hematometra');
      }
    } else if (/\b(?:pcod|pcos|polycystic)\b/i.test(lower)) {
      if (hasOrgan('ovaries_adnexa')) {
        suggestedSex = 'Female';
        handled = pushPreset('ovaries_adnexa', 'ov_pcod', {}, 'PCOD');
      } else if (hasOrgan('la_right_ovary') && hasOrgan('la_left_ovary')) {
        suggestedSex = 'Female';
        handled =
          pushPreset('la_right_ovary', 'la_ro_pco', {}, 'Right PCO') &&
          pushPreset('la_left_ovary', 'la_lo_pco', {}, 'Left PCO');
      }
    } else if (
      /\b(?:ovarian\s+cyst|ovary\s+cyst|hemorrhagic\s+cyst|endometrioma|chocolate\s+cyst|dermoid)\b/i.test(
        lower
      )
    ) {
      const side = extractSide(lower, true) ?? 'Right';
      const num = extractFirstNumber(lower);
      if (hasOrgan('ovaries_adnexa')) {
        suggestedSex = 'Female';
        const presetId = /\bhemorrhagic\b/i.test(lower)
          ? 'ov_hemorrhagic_cyst'
          : /\b(?:endometrioma|chocolate)\b/i.test(lower)
            ? 'ov_endometrioma'
            : /\bdermoid\b/i.test(lower)
              ? 'ov_dermoid'
              : 'ov_cyst';
        handled = pushPreset(
          'ovaries_adnexa',
          presetId,
          { side, ...(num ? { size: num } : {}) },
          `${side} Ovarian Cyst`
        );
      } else if (hasOrgan('la_right_ovary') && hasOrgan('la_left_ovary')) {
        suggestedSex = 'Female';
        const target = side === 'Left' ? 'la_left_ovary' : 'la_right_ovary';
        const prefix = side === 'Left' ? 'la_lo' : 'la_ro';
        if (/\bhemorrhagic\b/i.test(lower)) {
          handled = pushPreset(target, `${prefix}_hemorrhagic`, num ? { size: num } : {}, `${side === 'Left' ? 'Left' : 'Right'} Hemorrhagic Cyst`);
        } else if (/\b(?:endometrioma|chocolate)\b/i.test(lower)) {
          handled = pushPreset(target, `${prefix}_endometrioma`, num ? { size: num } : {}, `${side === 'Left' ? 'Left' : 'Right'} Endometrioma`);
        } else if (/\bdermoid\b/i.test(lower)) {
          handled = pushPreset(target, `${prefix}_dermoid`, num ? { size: num } : {}, `${side === 'Left' ? 'Left' : 'Right'} Dermoid Cyst`);
        } else {
          handled = pushPreset(
            target,
            `${prefix}_cyst`,
            { type: 'simple', ...(num ? { size: num } : {}) },
            `${side === 'Left' ? 'Left' : 'Right'} Ovarian Cyst`
          );
        }
      }
    } else if (/\b(?:hydrosalpinx|pyosalpinx)\b/i.test(lower)) {
      const side = extractSide(lower, true) ?? 'Right';
      const num = extractFirstNumber(lower);
      const type = /\bpyosalpinx\b/i.test(lower) ? 'pyosalpinx' : 'hydrosalpinx';
      suggestedSex = 'Female';
      if (hasOrgan('ovaries_adnexa')) {
        handled = pushPreset('ovaries_adnexa', 'ov_hydrosalpinx', { side, type, ...(num ? { size: num } : {}) }, `${side} ${type}`);
      } else if (hasOrgan('la_right_ovary') && hasOrgan('la_left_ovary')) {
        const target = side === 'Left' ? 'la_left_ovary' : 'la_right_ovary';
        const prefix = side === 'Left' ? 'la_lo' : 'la_ro';
        handled = pushPreset(target, `${prefix}_hydrosalpinx`, { type, ...(num ? { size: num } : {}) }, `${side === 'Left' ? 'Left' : 'Right'} ${type}`);
      }
    } else if (/\b(?:tubo[\s-]*ovarian|toa)\b/i.test(lower)) {
      const side = extractSide(lower, true) ?? 'Right';
      const num = extractFirstNumber(lower);
      suggestedSex = 'Female';
      if (hasOrgan('ovaries_adnexa')) {
        handled = pushPreset('ovaries_adnexa', 'ov_toa', { side, ...(num ? { size: num } : {}) }, `${side} Tubo-Ovarian Abscess`);
      } else if (hasOrgan('la_right_ovary') && hasOrgan('la_left_ovary')) {
        const target = side === 'Left' ? 'la_left_ovary' : 'la_right_ovary';
        const prefix = side === 'Left' ? 'la_lo' : 'la_ro';
        handled = pushPreset(target, `${prefix}_toa`, num ? { size: num } : {}, `${side === 'Left' ? 'Left' : 'Right'} Tubo-Ovarian Abscess`);
      }
    } else if (/\bovarian\s+torsion\b/i.test(lower)) {
      const side = extractSide(lower, false) ?? 'Right';
      suggestedSex = 'Female';
      if (hasOrgan('ovaries_adnexa')) {
        handled = pushPreset('ovaries_adnexa', 'ov_torsion', { side }, `${side} Ovarian Torsion`);
      } else if (hasOrgan('la_right_ovary') && hasOrgan('la_left_ovary')) {
        const target = side === 'Left' ? 'la_left_ovary' : 'la_right_ovary';
        const prefix = side === 'Left' ? 'la_lo' : 'la_ro';
        handled = pushPreset(target, `${prefix}_torsion`, {}, `${side} Ovarian Torsion`);
      }
    } else if (hasOrgan('peritoneum') && /\bascites\b/i.test(lower)) {
      const grade = /\b(?:gross|severe|marked)\b/i.test(lower)
        ? 'Gross'
        : /\bmod/i.test(lower)
          ? 'Moderate'
          : 'Mild';
      handled = pushPreset('peritoneum', 'perit_ascites', { grade }, `${grade} Ascites`);
    } else if (hasOrgan('peritoneum') && /\bpleural\s+effusion\b/i.test(lower)) {
      const grade = /\b(?:gross|severe|marked)\b/i.test(lower)
        ? 'Gross'
        : /\bmod/i.test(lower)
          ? 'Moderate'
          : 'Mild';
      const side = extractSide(lower, true) ?? 'Right';
      handled = pushPreset(
        'peritoneum',
        'perit_pleural',
        { grade, side },
        `${grade} ${side} Pleural Effusion`
      );
    } else if (/\bappendicitis\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('peritoneum')) {
        handled = pushPreset('peritoneum', 'perit_appendicitis', num ? { size: num } : {}, 'Acute Appendicitis');
      } else if (hasOrgan('la_pod_rif')) {
        handled = pushPreset(
          'la_pod_rif',
          'la_appendicitis',
          num ? { diam: num } : {},
          'Acute Appendicitis'
        );
      }
    } else if (/\b(?:pod\s+fluid|free\s+fluid\s+in\s+pod)\b/i.test(lower)) {
      const grade = /\bmod/i.test(lower) ? 'Moderate' : 'Mild';
      if (hasOrgan('peritoneum')) {
        handled = pushPreset('peritoneum', 'perit_pod_fluid', { grade }, 'Free Fluid in POD');
      } else if (hasOrgan('la_pod_rif')) {
        handled = pushPreset('la_pod_rif', 'la_pod_fluid', { grade }, 'Free Fluid in POD');
      } else if (hasOrgan('ep_adnexa')) {
        handled = pushPreset('ep_adnexa', 'ep_pod_fluid', { grade }, 'Free Fluid in POD');
      } else if (hasOrgan('ab_adnexa')) {
        handled = pushPreset('ab_adnexa', 'ab_pod_fluid', { grade }, 'Free Fluid in POD');
      }
    } else if (/\b(?:mesenteric\s+lymphaden(?:itis|opathy)?|mln)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('peritoneum')) {
        handled = pushPreset(
          'peritoneum',
          'perit_mesenteric_ln',
          num ? { size: num } : {},
          'Mesenteric Lymphadenitis'
        );
      } else if (hasOrgan('la_pod_rif')) {
        handled = pushPreset(
          'la_pod_rif',
          'la_mesenteric_ln',
          num ? { size: num } : {},
          'Mesenteric Lymphadenitis'
        );
      }
    } else if (/\bpelvic\s+(?:abscess|collection)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('peritoneum')) {
        handled = pushPreset('peritoneum', 'perit_pelvic_abscess', num ? { size: num } : {}, 'Pelvic Abscess');
      } else if (hasOrgan('la_pod_rif')) {
        handled = pushPreset('la_pod_rif', 'la_pelvic_abscess', num ? { size: num } : {}, 'Pelvic Abscess');
      }
    }

    // --- 8. OBSTETRICS BIOMETRY & PATHOLOGIES ---
    else if (
      isPregTemplate &&
      /^(?:(?:ir)?regular\s+fhr(?:\s*[:=]?\s*\d+(?:\.\d+)?)?|fhr(?:\s*[:=]?\s*\d+(?:\.\d+)?)?\s+(?:ir)?regular)\b/i.test(
        lower
      )
    ) {
      const isIrregular = /\birregular\b/i.test(lower);
      const num = extractFirstNumber(lower);
      pregnancyUpdate.cardiacActivity = 'Present';
      pregnancyUpdate.fhrRhythm = isIrregular ? 'Irregular' : 'Regular';
      if (num) pregnancyUpdate.fhrBpm = num;
      summaryParts.push(
        num
          ? `FHR ${num} bpm (${isIrregular ? 'Irregular' : 'Regular'})`
          : `FHR ${isIrregular ? 'Irregular' : 'Regular'}`
      );
      handled = true;
    } else if (
      (template.kind === 'early_pregnancy' ||
        template.kind === 'whole_abdomen_early_pregnancy' ||
        template.kind === 'pregnancy_profile' ||
        template.kind === 'whole_abdomen_pregnancy') &&
      /^(?:crl|msd|gsd|bpd|hc|ac|fl|fhr|afi|sdp|cervix)\s*[:=]?\s*\d+(?:\.\d+)?/i.test(lower)
    ) {
      const num = extractFirstNumber(lower);
      if (num) {
        if (/^crl/i.test(lower)) pregnancyUpdate.crlMm = num;
        else if (/^(?:msd|gsd)/i.test(lower)) pregnancyUpdate.gsdMm = num;
        else if (/^bpd/i.test(lower)) pregnancyUpdate.bpdMm = num;
        else if (/^hc/i.test(lower)) pregnancyUpdate.hcMm = num;
        else if (/^ac/i.test(lower)) pregnancyUpdate.acMm = num;
        else if (/^fl/i.test(lower)) pregnancyUpdate.flMm = num;
        else if (/^fhr/i.test(lower)) {
          if (parseFloat(num) === 0) {
            pregnancyUpdate.fhrBpm = '';
            pregnancyUpdate.cardiacActivity = 'Absent';
            pregnancyUpdate.fetalMovements = 'Absent';
          } else {
            pregnancyUpdate.fhrBpm = num;
            pregnancyUpdate.cardiacActivity = 'Present';
          }
        }
        else if (/^afi/i.test(lower)) pregnancyUpdate.afiCm = num;
        else if (/^sdp/i.test(lower)) pregnancyUpdate.sdpCm = num;
        else if (/^cervix/i.test(lower)) pregnancyUpdate.cervixLengthCm = num;
        summaryParts.push(
          /^fhr/i.test(lower) && parseFloat(num) === 0 ? 'FHR Absent' : c.toUpperCase()
        );
        handled = true;
      }
    } else if (hasOrgan('ep_embryo') && /\b(?:no\s+fetal\s+pole|fetal\s+pole\s+not\s+(?:seen|visualized))\b/i.test(lower)) {
      handled = pushPreset('ep_embryo', 'ep_no_fetal_pole', {}, 'Fetal Pole Not Seen (Repeat Scan)');
      suggestedAdvice.add('Follow-up scan after 2 weeks.');
    } else if (hasOrgan('ep_embryo') && /\b(?:no\s+cardiac|cardiac(?:\s+activity)?\s+not\s+(?:seen|detected)|indeterminate\s+viability)\b/i.test(lower)) {
      handled = pushPreset('ep_embryo', 'ep_no_cardiac_early', {}, 'Cardiac Activity Not Seen (Indeterminate)');
      suggestedAdvice.add('Follow-up scan after 2 weeks.');
    } else if ((hasOrgan('ab_uterus') || hasOrgan('ep_abortion') || hasOrgan('ep_gsac')) && /\bmissed\s+(?:abortion|miscarriage)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      const gaDays = num ? crlMmToGaDays(parseFloat(num)) : null;
      const gaStr = gaDays !== null ? formatGaDays(gaDays) : '';
      if (hasOrgan('ab_uterus')) {
        handled = pushPreset(
          'ab_uterus',
          'ab_missed',
          { ...(num ? { size: num } : {}), ...(gaStr ? { ga: gaStr } : {}) },
          'Missed Abortion'
        );
      } else {
        if (num) pregnancyUpdate.crlMm = num;
        pregnancyUpdate.cardiacActivity = 'Absent';
        pregnancyUpdate.fhrBpm = '';
        const abortionOrgan = hasOrgan('ep_abortion') ? 'ep_abortion' : 'ep_gsac';
        handled = pushPreset(
          abortionOrgan,
          'ep_missed',
          { ...(num ? { size: num } : {}), ...(gaStr ? { ga: gaStr } : {}) },
          'Missed Abortion'
        );
      }
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if ((hasOrgan('ab_uterus') || hasOrgan('ep_abortion') || hasOrgan('ep_gsac')) && /\b(?:blighted\s+ovum|anembryonic)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('ab_uterus')) {
        handled = pushPreset('ab_uterus', 'ab_blighted', num ? { size: num } : {}, 'Blighted Ovum');
      } else {
        if (num) pregnancyUpdate.gsdMm = num;
        pregnancyUpdate.cardiacActivity = 'Absent';
        pregnancyUpdate.fhrBpm = '';
        const abortionOrgan = hasOrgan('ep_abortion') ? 'ep_abortion' : 'ep_gsac';
        handled = pushPreset(abortionOrgan, 'ep_blighted', num ? { size: num } : {}, 'Blighted Ovum');
      }
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if ((hasOrgan('ab_uterus') || hasOrgan('ep_abortion')) && /\bcomplete\s+(?:abortion|miscarriage)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('ab_uterus')) {
        handled = pushPreset('ab_uterus', 'ab_complete', num ? { size: num } : {}, 'Complete Abortion');
      } else {
        pregnancyUpdate.cardiacActivity = 'Absent';
        pregnancyUpdate.fhrBpm = '';
        handled = pushPreset('ep_abortion', 'ep_complete_abortion', num ? { size: num } : {}, 'Complete Abortion');
      }
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if ((hasOrgan('ab_uterus') || hasOrgan('ep_abortion')) && /\binevitable\s+(?:abortion|miscarriage)\b/i.test(lower)) {
      if (hasOrgan('ab_uterus')) {
        handled = pushPreset('ab_uterus', 'ab_inevitable', {}, 'Inevitable Abortion');
      } else {
        pregnancyUpdate.cardiacActivity = 'Absent';
        pregnancyUpdate.fhrBpm = '';
        handled = pushPreset('ep_abortion', 'ep_inevitable_abortion', {}, 'Inevitable Abortion');
      }
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if (hasOrgan('ab_uterus') && /\bincomplete\s+(?:abortion|miscarriage)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      handled = pushPreset('ab_uterus', 'ab_rpoc', num ? { size: num } : {}, 'Incomplete Abortion (RPOC)');
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if (hasOrgan('ab_uterus') && /\bthreatened\s+(?:abortion|miscarriage)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      handled = pushPreset('ab_uterus', 'ab_threatened', num ? { size: num } : {}, 'Threatened Abortion');
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if (hasOrgan('ab_uterus') && /\bseptic\s+(?:abortion|miscarriage)\b/i.test(lower)) {
      handled = pushPreset('ab_uterus', 'ab_septic', {}, 'Septic Abortion');
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if (hasOrgan('ab_uterus') && /\bmolar\b/i.test(lower)) {
      handled = pushPreset('ab_uterus', 'ab_molar', {}, 'Molar Pregnancy');
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if (hasOrgan('ab_cervix') && /\b(?:open|dilated)\s+(?:internal\s+)?os\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      handled = pushPreset('ab_cervix', 'ab_os_open', num ? { size: num } : {}, 'Open Internal Os');
    } else if ((hasOrgan('ep_gsac') || hasOrgan('ab_uterus')) && /\b(?:sch|subchorionic)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('ab_uterus')) {
        handled = pushPreset('ab_uterus', 'ab_threatened', num ? { size: num } : {}, 'Threatened Abortion (SCH)');
      } else {
        handled = pushPreset('ep_gsac', 'ep_sch', num ? { size: num } : {}, 'Subchorionic Hemorrhage');
      }
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if (/\brpoc\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('ab_uterus')) {
        handled = pushPreset('ab_uterus', 'ab_rpoc', num ? { size: num } : {}, 'RPOC');
      } else if (hasOrgan('ep_abortion')) {
        pregnancyUpdate.cardiacActivity = 'Absent';
        pregnancyUpdate.fhrBpm = '';
        handled = pushPreset('ep_abortion', 'ep_rpoc', num ? { size: num } : {}, 'RPOC');
      } else if (hasOrgan('ep_gsac')) {
        pregnancyUpdate.cardiacActivity = 'Absent';
        pregnancyUpdate.fhrBpm = '';
        handled = pushPreset('ep_gsac', 'ep_rpoc', num ? { size: num } : {}, 'RPOC');
      } else if (hasOrgan('post_endometrium')) {
        handled = pushPreset('post_endometrium', 'post_rpoc', num ? { size: num } : {}, 'RPOC');
      }
      if (handled) suggestedAdvice.add('Obstetrician review is advised.');
    } else if ((hasOrgan('ab_adnexa') || hasOrgan('ep_gsac')) && /\bectopic\b/i.test(lower)) {
      const side = extractSide(lower, false) ?? 'Right';
      const num = extractFirstNumber(lower);
      if (hasOrgan('ab_adnexa')) {
        handled = pushPreset(
          'ab_adnexa',
          'ab_ectopic',
          { side, ...(num ? { size: num } : {}) },
          `${side} Ectopic Pregnancy`
        );
      } else {
        pregnancyUpdate.cardiacActivity = 'Absent';
        pregnancyUpdate.fhrBpm = '';
        handled = pushPreset(
          'ep_gsac',
          'ep_ectopic',
          { side, ...(num ? { size: num } : {}) },
          `${side} Ectopic Pregnancy`
        );
      }
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if (hasOrgan('pp_liquor') && /\boligo(?:hydramnios)?\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      const grade = extractGrade(lower, 'Mild') ?? 'Moderate';
      if (num) pregnancyUpdate.afiCm = num;
      handled = pushPreset(
        'pp_liquor',
        'pp_oligo',
        { grade, ...(num ? { afi: num } : {}) },
        `${grade} Oligohydramnios`
      );
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if (hasOrgan('pp_liquor') && /\bpoly(?:hydramnios)?\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      const grade = extractGrade(lower, 'Mild') ?? 'Mild';
      if (num) pregnancyUpdate.afiCm = num;
      handled = pushPreset(
        'pp_liquor',
        'pp_poly',
        { grade, ...(num ? { afi: num } : {}) },
        `${grade} Polyhydramnios`
      );
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if (hasOrgan('pp_placenta') && /\b(?:placenta\s+)?previa\b|low[\s-]*lying/i.test(lower)) {
      const type = /\bcomplete\b/i.test(lower)
        ? 'Complete'
        : /\bmarginal\b/i.test(lower)
          ? 'Marginal'
          : 'Low-lying';
      const num = extractFirstNumber(lower);
      handled = pushPreset(
        'pp_placenta',
        'pp_previa',
        { type, ...(num ? { distance: num } : {}) },
        `Placenta Previa (${type})`
      );
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if (hasOrgan('pp_fetus') && /\b(?:nuchal\s+cord|cord\s+around\s+neck)\b/i.test(lower)) {
      const count = /\b(?:double|2)\b/i.test(lower)
        ? 'Double'
        : /\bmulti/i.test(lower)
          ? 'Multiple'
          : 'Single';
      handled = pushPreset('pp_fetus', 'pp_nuchal_cord', { count }, `Nuchal Cord (${count})`);
    } else if (hasOrgan('pp_fetus') && /\b(?:iugr|fgr)\b/i.test(lower)) {
      handled = pushPreset('pp_fetus', 'pp_iugr', {}, 'IUGR / FGR');
      suggestedAdvice.add('Obstetrician review is advised.');
    } else if (hasOrgan('pp_fetus') && /\biud\b/i.test(lower)) {
      pregnancyUpdate.cardiacActivity = 'Absent';
      pregnancyUpdate.fhrBpm = '';
      pregnancyUpdate.fetalMovements = 'Absent';
      handled = pushPreset('pp_fetus', 'pp_iud', {}, 'IUD');
      suggestedAdvice.add('Obstetrician review is advised.');
    }

    // --- 9. SMALL PARTS (Thyroid, Breast, Scrotum, Soft Tissue) ---
    else if (hasOrgan('th_right') && /\b(?:mng|multinodular\s+goiter)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      const side = extractSide(lower, false) ?? 'Right';
      handled = pushPreset('th_right', 'th_mng', { side, ...(num ? { size: num } : {}) }, 'Multinodular Goiter');
      suggestedAdvice.add('Correlate with thyroid function tests (TSH, FT4).');
    } else if (hasOrgan('th_right') && /\b(?:thyroiditis|hashimoto)\b/i.test(lower)) {
      handled = pushPreset('th_right', 'th_thyroiditis', {}, 'Diffuse Thyroiditis');
      suggestedAdvice.add('Correlate with thyroid function tests (TSH, FT4).');
    } else if (hasOrgan('th_right') && /\bcolloid\s+cyst\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      const side = extractSide(lower, false) ?? 'Right';
      const organId = side === 'Left' ? 'th_left' : 'th_right';
      const presetId = side === 'Left' ? 'th_l_colloid_cyst' : 'th_colloid_cyst';
      handled = pushPreset(organId, presetId, { side, ...(num ? { size: num } : {}) }, `${side} Colloid Cyst`);
    } else if (hasOrgan('th_right') && /\b(?:thyroid\s+nodule|tr[1-5])\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      const side = extractSide(lower, false) ?? 'Right';
      const trMatch = lower.match(/\b(tr[1-5])\b/i);
      const tirads = trMatch ? trMatch[1].toUpperCase() : 'TR3';
      const organId = side === 'Left' ? 'th_left' : 'th_right';
      const presetId = side === 'Left' ? 'th_l_nodule' : 'th_nodule';
      handled = pushPreset(
        organId,
        presetId,
        { side, tirads, ...(num ? { size: num } : {}) },
        `${side} Thyroid Nodule (${tirads})`
      );
    } else if (hasOrgan('th_nodes') && /\b(?:cervical\s+lymph|neck\s+nodes?)\b/i.test(lower)) {
      const side = extractSide(lower, true) ?? 'Right';
      const num = extractFirstNumber(lower);
      handled = pushPreset(
        'th_nodes',
        'th_nodes_cervical',
        { side, ...(num ? { size: num } : {}) },
        `${side} Cervical Lymphadenopathy`
      );
    } else if (hasOrgan('br_parenchyma') && /\bfibroadenoma\b/i.test(lower)) {
      const side = extractSide(lower, false) ?? 'Right';
      const num = extractFirstNumber(lower);
      breastUpdate.birads = 'BI-RADS 2: Benign';
      handled = pushPreset(
        'br_parenchyma',
        'br_fibroadenoma',
        { side, ...(num ? { size: num } : {}) },
        `${side} Fibroadenoma`
      );
    } else if (hasOrgan('br_parenchyma') && /\bfibrocystic\b/i.test(lower)) {
      const side = extractSide(lower, true) ?? 'Bilateral';
      breastUpdate.birads = 'BI-RADS 2: Benign';
      handled = pushPreset('br_parenchyma', 'br_fibrocystic', { side }, 'Fibrocystic Change');
    } else if (hasOrgan('br_parenchyma') && /\b(?:mastitis|breast\s+abscess)\b/i.test(lower)) {
      const side = extractSide(lower, false) ?? 'Right';
      const num = extractFirstNumber(lower);
      handled = pushPreset(
        'br_parenchyma',
        'br_mastitis',
        { side, ...(num ? { size: num } : {}) },
        `${side} Breast Mastitis/Abscess`
      );
    } else if (hasOrgan('scr_sac') && /\bhydrocele\b/i.test(lower)) {
      const side = extractSide(lower, true) ?? 'Right';
      const grade = /\bgross\b/i.test(lower) ? 'Gross' : /\bmild\b/i.test(lower) ? 'Mild' : 'Moderate';
      handled = pushPreset('scr_sac', 'scr_hydrocele', { side, grade }, `${grade} ${side} Hydrocele`);
    } else if (hasOrgan('scr_sac') && /\bvaricocele\b/i.test(lower)) {
      const side = extractSide(lower, true) ?? 'Left';
      const num = extractFirstNumber(lower);
      const grade = extractGrade(lower, 'I') ?? 'II';
      handled = pushPreset(
        'scr_sac',
        'scr_varicocele',
        { side, grade, ...(num ? { size: num } : {}) },
        `${side} Varicocele (Gr ${grade})`
      );
    } else if (hasOrgan('scr_testes') && /\b(?:epididymo|orchitis|epididymitis)\b/i.test(lower)) {
      const side = extractSide(lower, true) ?? 'Right';
      handled = pushPreset(
        'scr_testes',
        'scr_epididymo_orchitis',
        { side },
        `${side} Epididymo-orchitis`
      );
    } else if (hasOrgan('scr_testes') && /\btorsion\b/i.test(lower)) {
      const side = extractSide(lower, false) ?? 'Right';
      handled = pushPreset('scr_testes', 'scr_torsion', { side }, `${side} Testicular Torsion`);
    } else if (hasOrgan('st_findings') && /\blipoma\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      handled = pushPreset('st_findings', 'st_lipoma', num ? { size: num } : {}, 'Lipoma');
    } else if (hasOrgan('st_findings') && /\b(?:sebaceous|epidermoid)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      handled = pushPreset('st_findings', 'st_sebaceous', num ? { size: num } : {}, 'Sebaceous Cyst');
    } else if (hasOrgan('st_findings') && /\bganglion\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      handled = pushPreset('st_findings', 'st_ganglion', num ? { size: num } : {}, 'Ganglion Cyst');
    } else if (hasOrgan('st_findings') && /\b(?:abscess|collection)\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      handled = pushPreset('st_findings', 'st_abscess', num ? { size: num } : {}, 'Subcutaneous Abscess');
    } else if (hasOrgan('st_findings') && /\bhernia\b/i.test(lower)) {
      const num = extractFirstNumber(lower);
      handled = pushPreset('st_findings', 'st_hernia', num ? { size: num } : {}, 'Hernia');
    }

    // --- 10. STANDALONE "cyst" CONTEXTUAL FALLBACK ---
    else if (/^(?:simple\s+)?cyst(?:\s+\d+(?:\.\d+)?\s*(?:mm|cm)?)?$/i.test(lower)) {
      const num = extractFirstNumber(lower);
      if (hasOrgan('kidneys')) {
        handled = pushPreset('kidneys', 'kid_cyst', num ? { size: num } : {}, `Renal Cortical Cyst`);
      } else if (hasOrgan('right_kidney')) {
        handled = pushPreset('right_kidney', 'rk_cyst', num ? { size: num } : {}, 'Right Renal Cyst');
      } else if (hasOrgan('la_right_ovary')) {
        suggestedSex = 'Female';
        handled = pushPreset('la_right_ovary', 'la_ro_cyst', num ? { size: num } : {}, 'Right Ovarian Cyst');
      } else if (hasOrgan('th_right')) {
        handled = pushPreset('th_right', 'th_colloid_cyst', num ? { size: num } : {}, 'Colloid Cyst');
      } else if (hasOrgan('br_parenchyma')) {
        breastUpdate.birads = 'BI-RADS 2: Benign';
        handled = pushPreset('br_parenchyma', 'br_simple_cyst', num ? { size: num } : {}, 'Simple Breast Cyst');
      } else if (hasOrgan('scr_epididymis')) {
        handled = pushPreset('scr_epididymis', 'scr_epi_cyst', num ? { size: num } : {}, 'Epididymal Cyst');
      } else if (hasOrgan('ep_adnexa')) {
        handled = pushPreset('ep_adnexa', 'ep_corpus_luteum', num ? { size: num } : {}, 'Corpus Luteum Cyst');
      }
    }

    if (!handled) {
      unmatchedClauses.push(c);
    }
  }

  const matchedAny =
    isResetNormal ||
    organUpdates.length > 0 ||
    Object.keys(kubPvrUpdate).length > 0 ||
    Object.keys(pregnancyUpdate).length > 0 ||
    Object.keys(breastUpdate).length > 0 ||
    Object.keys(softTissueUpdate).length > 0;

  return {
    matched: matchedAny,
    confident: matchedAny && unmatchedClauses.length === 0,
    isResetNormal,
    organUpdates,
    kubPvrUpdate: Object.keys(kubPvrUpdate).length > 0 ? kubPvrUpdate : undefined,
    pregnancyUpdate: Object.keys(pregnancyUpdate).length > 0 ? pregnancyUpdate : undefined,
    breastUpdate: Object.keys(breastUpdate).length > 0 ? breastUpdate : undefined,
    softTissueUpdate: Object.keys(softTissueUpdate).length > 0 ? softTissueUpdate : undefined,
    suggestedSex,
    suggestedAdvice: Array.from(suggestedAdvice),
    summaryParts,
    unmatchedClauses,
  };
}
