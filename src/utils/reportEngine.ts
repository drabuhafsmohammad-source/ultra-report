import type {
  AbnormalPreset,
  BreastScanData,
  CustomPresetRecord,
  DeliveryMode,
  KubPvrData,
  OrganDefinition,
  OrganState,
  PatientSex,
  PregnancyBiometryData,
  ScanTemplate,
  SelectedPresetInstance,
  SoftTissueScanData,
} from '../types/usg';
import {
  calculatePregnancyBiometry,
  calculatePvr,
  calculateTwinBiometry,
  crlMmToGaDays,
  formatGaDays,
  msdMmToGaDays,
} from './biometry';

export function getVisibleOrgans(
  template: ScanTemplate,
  patientSex: PatientSex,
  deliveryMode?: DeliveryMode
): OrganDefinition[] {
  return template.organs.filter((organ) => {
    if (organ.sexFilter && patientSex !== 'Other' && organ.sexFilter !== patientSex) {
      return false;
    }
    if (organ.deliveryModeFilter && deliveryMode && organ.deliveryModeFilter !== deliveryMode) {
      return false;
    }
    return true;
  });
}

export function formatNormalSizeClause(measurement: string): string {
  const trimmed = measurement.trim();
  if (!trimmed) {
    return 'Normal in size';
  }
  return `Normal in size (measuring ${trimmed})`;
}

function getEffectiveNormalMeasurement(
  organ: OrganDefinition,
  state: OrganState,
  breastSide?: BreastScanData['side']
): string {
  const isPaired =
    Boolean(organ.isPairedMeasurement) ||
    (organ.id === 'br_parenchyma' && (!breastSide || breastSide === 'Bilateral'));
  if (isPaired) {
    const r = state.rightMeasurement?.trim() || '';
    const l = state.leftMeasurement?.trim() || '';
    if (r && l) return `Right: ${r}, Left: ${l}`;
    if (r) return `Right: ${r}`;
    if (l) return `Left: ${l}`;
  }
  return state.measurement.trim();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripEmptyMeasurementPhrases(
  template: string,
  values: Record<string, string>
): string {
  let out = template;
  const isEmpty = (key: string) => !(values[key]?.trim());

  // 1. Compound / contextual multi-token phrases
  if (isEmpty('clock')) {
    out = out.replace(
      /\bat\s+the\s+\{\{?clock\}?\}\s+position\s+of\s+the\s+/gi,
      'in the '
    );
  }

  if (isEmpty('size') && isEmpty('ga')) {
    out = out.replace(/\s*\(CRL:\s*\{\{?size\}?\}\s*mm,\s*~?\{\{?ga\}?\}\)/gi, '');
  } else if (isEmpty('size')) {
    out = out.replace(/CRL:\s*\{\{?size\}?\}\s*mm,\s*/gi, '');
  } else if (isEmpty('ga')) {
    out = out.replace(/,\s*~?\{\{?ga\}?\}/gi, '');
  }

  if (isEmpty('ga') && isEmpty('efw')) {
    out = out.replace(/\s*\(\s*\{\{?ga\}?\}\s*;\s*EFW:\s*\{\{?efw\}?\}\s*(?:gm|g)?\s*\)/gi, '');
  } else if (isEmpty('ga')) {
    out = out.replace(/\{\{?ga\}?\}\s*;\s*/gi, '');
  } else if (isEmpty('efw')) {
    out = out.replace(/;\s*EFW:\s*\{\{?efw\}?\}\s*(?:gm|g)?/gi, '');
  }

  if (isEmpty('ga')) {
    out = out.replace(/\s+corresponding\s+to\s+\{\{?ga\}?\}/gi, '');
  }

  if (isEmpty('size')) {
    out = out.replace(/,\s*measuring\s+approx\.\s*\{\{?size\}?\}\s*(?:gm|g)\b/gi, '');
    out = out.replace(/\s*\(largest\s+measuring\s+\{\{?size\}?\}\s*mm\s+in\s+the\s+\{\{?side\}?\}\s+lobe\)/gi, '');
    out = out.replace(/\(\s*max\s+diameter\s+\{\{?size\}?\}\s*mm\s+on\s+Valsalva\)/gi, '(on Valsalva)');
    out = out.replace(/\{\{?size\}?\}\s*(?:mm|cm)\s*,\s*/gi, '');
  }

  if (isEmpty('weight')) {
    out = out.replace(/,\s*approx\.\s*\{\{?weight\}?\}\s*(?:gm|g)\b/gi, '');
  }

  // 2. Generic per-key blank-measurement phrase stripping for every token in template
  const tokenMatches = Array.from(out.matchAll(/\{\{?(\w+)\}?\}/g)).map((m) => m[1]);
  const uniqueKeys = Array.from(new Set(tokenMatches));
  const unitRe = '(?:\\s*(?:mm|cm|gm|g|ml|bpm))?';

  for (const key of uniqueKeys) {
    if (!isEmpty(key)) continue;
    const tok = `\\{\\{?${escapeRegExp(key)}\\}?\\}`;
    out = out
      .replace(
        new RegExp(
          `\\s*\\(\\s*(?:span|caliber|MSD\\/GSD|MSD|CRL|EFW|defect|largest(?:\\s+measuring)?|measuring(?:\\s+up\\s+to)?|approx\\.(?:\\s+volume)?)?\\s*:\\s*${tok}${unitRe}\\s*\\)`,
          'gi'
        ),
        ''
      )
      .replace(
        new RegExp(
          `\\s*\\(\\s*(?:largest(?:\\s+measuring)?|measuring(?:\\s+up\\s+to)?|approx\\.(?:\\s+volume)?)\\s+${tok}${unitRe}\\s*\\)`,
          'gi'
        ),
        ''
      )
      .replace(new RegExp(`\\s*\\(\\s*${tok}${unitRe}\\s*\\)`, 'gi'), '')
      .replace(
        new RegExp(
          `\\s+measuring\\s+(?:approx\\.\\s+)?${tok}${unitRe}(?:\\s+in\\s+(?:outer\\s+diameter|AP\\s+dimension))?`,
          'gi'
        ),
        ''
      )
      .replace(new RegExp(`\\s+at\\s+a\\s+depth\\s+of\\s+${tok}${unitRe}`, 'gi'), '')
      .replace(new RegExp(`,?\\s*~\\s*${tok}`, 'gi'), '')
      .replace(new RegExp(`\\s*${tok}${unitRe}`, 'gi'), '');
  }

  return out;
}

export function interpolateTemplate(
  template: string,
  values: Record<string, string>
): string {
  if (!template) return '';
  const stripped = stripEmptyMeasurementPhrases(template, values);
  return stripped
    .replace(
      /\{\{?(\w+)\}?\}(\s*(?:mm|cm|gm|g|ml)\b)?/gi,
      (_match, key: string, trailingUnit?: string) => {
        const rawVal = values[key]?.trim();
        if (!rawVal) {
          return '';
        }
        if (trailingUnit) {
          const unitWord = trailingUnit.trim();
          const hasUnitAlready = new RegExp(`(?:^|\\s|\\d)${unitWord}\\.?$`, 'i').test(rawVal);
          if (hasUnitAlready) {
            return rawVal;
          }
          return `${rawVal}${trailingUnit}`;
        }
        return rawVal;
      }
    )
    .replace(/\(\s*\)/g, '')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s+\./g, '.')
    .replace(/\s+,/g, ',')
    .replace(/\s+\(/g, ' (')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const LEGACY_PRESET_MAP: Record<
  string,
  { presetId: string; defaultOverrides?: Record<string, string> }
> = {
  liver_fatty_1: { presetId: 'liver_fatty', defaultOverrides: { grade: 'Grade I' } },
  liver_fatty_2: { presetId: 'liver_fatty', defaultOverrides: { grade: 'Grade II' } },
  liver_fatty_3: { presetId: 'liver_fatty', defaultOverrides: { grade: 'Grade III' } },
  kid_hdn_mild: { presetId: 'kid_hdn', defaultOverrides: { grade: 'Mild' } },
  kid_hdn_mod: { presetId: 'kid_hdn', defaultOverrides: { grade: 'Moderate' } },
  kid_hdn_sev: { presetId: 'kid_hdn', defaultOverrides: { grade: 'Severe' } },
  pros_g1: { presetId: 'pros_prostatomegaly', defaultOverrides: { grade: 'Grade I' } },
  pros_g2: { presetId: 'pros_prostatomegaly', defaultOverrides: { grade: 'Grade II' } },
  pros_g3: { presetId: 'pros_prostatomegaly', defaultOverrides: { grade: 'Grade III' } },
  pp_low_lying: { presetId: 'pp_previa', defaultOverrides: { type: 'Low-lying' } },
  pp_cord_neck: { presetId: 'pp_nuchal_cord' },
  th_r_nodule: { presetId: 'th_nodule', defaultOverrides: { side: 'Right', composition: 'Mixed', echogenicity: 'Isoechoic' } },
  th_r_cyst: { presetId: 'th_colloid_cyst', defaultOverrides: { side: 'Right' } },
  th_r_thyroiditis: { presetId: 'th_thyroiditis' },
  th_reactive_nodes: { presetId: 'th_nodes_cervical', defaultOverrides: { level: 'II', hilum: 'preserved fatty hilum' } },
};

function resolvePresetSelection(
  presetId: string,
  values: Record<string, string>,
  allPresets: AbnormalPreset[]
): { preset: AbnormalPreset; resolvedValues: Record<string, string> } | null {
  const direct = allPresets.find((p) => p.id === presetId);
  if (direct) {
    const normalized: Record<string, string> = { ...values };
    if (!normalized.size && normalized.wall) normalized.size = normalized.wall;
    if (!normalized.size && normalized.weight) normalized.size = normalized.weight;
    if (!normalized.size && normalized.len) normalized.size = normalized.len;
    if (!normalized.distance && normalized.dist) normalized.distance = normalized.dist;
    if (!normalized.count && normalized.loops) normalized.count = normalized.loops;
    return { preset: direct, resolvedValues: normalized };
  }
  const legacy = LEGACY_PRESET_MAP[presetId];
  if (!legacy) return null;
  const mapped = allPresets.find((p) => p.id === legacy.presetId);
  if (!mapped) return null;
  const normalized: Record<string, string> = {
    ...(legacy.defaultOverrides ?? {}),
    ...values,
  };
  if (!normalized.size && normalized.weight) normalized.size = normalized.weight;
  if (!normalized.distance && normalized.dist) normalized.distance = normalized.dist;
  if (!normalized.count && normalized.loops) normalized.count = normalized.loops;
  return { preset: mapped, resolvedValues: normalized };
}

export interface RenderedOrganEntry {
  organId: string;
  label: string;
  isAbnormal: boolean;
  suppressLiveSummary?: boolean;
  classicText: string;
  compactBullets: string[];
  rsnaPoints: Array<{ key: string; value: string }>;
  impressionItems: string[];
}

export function getMergedPresetsForOrgan(
  templateId: string,
  organ: OrganDefinition,
  customPresets: CustomPresetRecord[]
): AbnormalPreset[] {
  const userSaved: AbnormalPreset[] = customPresets
    .filter((cp) => cp.templateId === templateId && cp.organId === organ.id)
    .map((cp) => ({
      id: cp.id,
      label: cp.label,
      findingTemplate: cp.findingText,
      impressionTemplate: cp.impressionText || cp.label,
      isCustom: true,
    }));
  return [...organ.presets, ...userSaved];
}

function getEffectiveSide(
  preset: AbnormalPreset | undefined,
  values: Record<string, string>
): 'Right' | 'Left' | 'Bilateral' | null {
  const raw = (
    values.side ||
    preset?.fields?.find((f) => f.key === 'side')?.defaultValue ||
    ''
  )
    .trim()
    .toLowerCase();
  if (raw === 'right') return 'Right';
  if (raw === 'left') return 'Left';
  if (raw === 'bilateral') return 'Bilateral';
  return null;
}

function sidesOverlap(
  a: 'Right' | 'Left' | 'Bilateral' | null,
  b: 'Right' | 'Left' | 'Bilateral' | null
): boolean {
  if (!a || !b) return true;
  if (a === 'Bilateral' || b === 'Bilateral') return true;
  return a === b;
}

function presetsConflict(
  aInst: SelectedPresetInstance,
  aDef: AbnormalPreset | undefined,
  bInst: SelectedPresetInstance,
  bDef: AbnormalPreset | undefined
): boolean {
  if (!aDef || !bDef || aDef.id === bDef.id) return false;

  const groupMatch = Boolean(
    aDef.exclusiveGroup &&
      bDef.exclusiveGroup &&
      aDef.exclusiveGroup === bDef.exclusiveGroup
  );
  const directIncompatible = Boolean(
    aDef.incompatibleWith?.includes(bDef.id) ||
      bDef.incompatibleWith?.includes(aDef.id)
  );

  if (!groupMatch && !directIncompatible) return false;

  if (aDef.sideExclusive || bDef.sideExclusive) {
    return sidesOverlap(
      getEffectiveSide(aDef, aInst.values),
      getEffectiveSide(bDef, bInst.values)
    );
  }
  return true;
}

/**
 * Merges an incoming preset selection into an organ's selectedPresets list while
 * automatically removing any clinically conflicting or mutually exclusive presets.
 */
export function mergePresetWithConflicts(
  currentSelections: SelectedPresetInstance[],
  incoming: SelectedPresetInstance,
  allPresets: AbnormalPreset[]
): SelectedPresetInstance[] {
  const incomingDef = allPresets.find((p) => p.id === incoming.presetId);
  const existingIdx = currentSelections.findIndex((p) => p.presetId === incoming.presetId);

  const mergedIncoming: SelectedPresetInstance =
    existingIdx >= 0
      ? {
          presetId: incoming.presetId,
          values: {
            ...currentSelections[existingIdx].values,
            ...incoming.values,
          },
        }
      : {
          presetId: incoming.presetId,
          values: { ...incoming.values },
        };

  const filtered = currentSelections.filter((existing) => {
    if (existing.presetId === mergedIncoming.presetId) return false;
    const existingDef = allPresets.find((p) => p.id === existing.presetId);
    return !presetsConflict(mergedIncoming, incomingDef, existing, existingDef);
  });

  if (existingIdx >= 0) {
    // Preserve relative order when updating an already-selected preset
    const result: SelectedPresetInstance[] = [];
    for (const existing of currentSelections) {
      if (existing.presetId === mergedIncoming.presetId) {
        result.push(mergedIncoming);
      } else {
        const existingDef = allPresets.find((p) => p.id === existing.presetId);
        if (!presetsConflict(mergedIncoming, incomingDef, existing, existingDef)) {
          result.push(existing);
        }
      }
    }
    return result;
  }

  return [...filtered, mergedIncoming];
}

function interpolateSizeClause(templateText: string, sizeClause: string): string {
  const idx = templateText.indexOf('{{sizeClause}}');
  if (idx === -1) return templateText;
  const effectiveClause =
    idx > 0 ? sizeClause.charAt(0).toLowerCase() + sizeClause.slice(1) : sizeClause;
  return templateText.replace('{{sizeClause}}', effectiveClause);
}

function formatValueWithUnit(raw: string | undefined, unit: string): string {
  const trimmed = raw?.trim() || '';
  if (!trimmed) return `— ${unit}`;
  const hasUnit = new RegExp(`(?:^|\\s|\\d)${unit}\\.?$`, 'i').test(trimmed);
  return hasUnit ? trimmed : `${trimmed} ${unit}`;
}

function getFattyLiverDescription(grade: string): string {
  if (grade === 'Grade III') {
    return 'marked increase in hepatic echogenicity with poor or absent visualization of intrahepatic vessel borders, diaphragm, and posterior hepatic aspect due to deep acoustic beam attenuation.';
  }
  if (grade === 'Grade II') {
    return 'moderate diffuse increase in hepatic echogenicity with mildly impaired visualization of intrahepatic vessel walls and the diaphragm.';
  }
  return 'mild diffuse increase in hepatic echogenicity with normal visualization of the diaphragm and intrahepatic vessel borders.';
}

const NON_LIVE_EP_PRESETS = new Set([
  'ep_blighted',
  'ep_rpoc',
  'ep_complete_abortion',
  'ep_inevitable_abortion',
  'ep_ectopic',
  'ep_molar',
  'ep_pul',
]);

const LEGACY_EP_ABORTION_PRESETS: Record<string, AbnormalPreset> = {
  ep_missed: {
    id: 'ep_missed',
    label: 'Missed Abortion (Embryonic Demise)',
    rsnaKey: 'Embryo / Viability',
    suppressLiveSummary: true,
    findingTemplate: 'Single intrauterine gestational sac with fetal pole{crlSummary}. Fetal cardiac activity is absent.',
    impressionTemplate: 'Missed abortion (early embryonic demise{gaSuffix}).',
  },
  ep_blighted: {
    id: 'ep_blighted',
    label: 'Blighted Ovum (Anembryonic)',
    rsnaKey: 'Gestational Sac',
    suppressLiveSummary: true,
    fields: [{ key: 'size', label: 'MSD/GSD', placeholder: '26', unit: 'mm', type: 'text', defaultValue: '' }],
    findingTemplate: 'A single empty intrauterine gestational sac (MSD/GSD: {size} mm) is seen without any definite yolk sac or fetal pole.',
    impressionTemplate: 'Anembryonic pregnancy (Blighted ovum).',
  },
  ep_rpoc: {
    id: 'ep_rpoc',
    label: 'Incomplete Abortion (RPOC)',
    rsnaKey: 'Endometrial Cavity',
    suppressLiveSummary: true,
    fields: [{ key: 'size', label: 'Thickness', placeholder: '22', unit: 'mm', type: 'text', defaultValue: '' }],
    findingTemplate: 'Endometrial cavity is distended with heterogeneous echogenic contents and clots measuring {size} mm, suggestive of retained products of conception.',
    impressionTemplate: 'Incomplete abortion with retained products of conception (RPOC).',
  },
  ep_complete_abortion: {
    id: 'ep_complete_abortion',
    label: 'Complete Abortion',
    rsnaKey: 'Endometrial Cavity',
    suppressLiveSummary: true,
    fields: [{ key: 'size', label: 'ET', placeholder: '6', unit: 'mm', type: 'text', defaultValue: '' }],
    findingTemplate: 'Uterus is mildly bulky with empty, thin linear endometrial cavity ({size} mm). No retained products seen.',
    impressionTemplate: 'Complete abortion.',
  },
};

function getActivePresetInstances(state: OrganState | undefined): Array<{ presetId: string; values: Record<string, string> }> {
  if (!state || state.status !== 'abnormal') return [];
  return state.selectedPresets;
}

function buildAbnormalResidualNormal(
  organId: string,
  resolvedPresets: Array<{ presetId: string; values: Record<string, string> }>,
  breastSide?: BreastScanData['side']
): string {
  if (resolvedPresets.length === 0) return '';
  const ids = new Set(resolvedPresets.map((p) => p.presetId));

  if (organId === 'liver') {
    const hasDiffuseOrSize =
      ids.has('liver_fatty') || ids.has('liver_hepatomegaly') || ids.has('liver_cld');
    const hasFocal =
      ids.has('liver_cyst') ||
      ids.has('liver_hemangioma') ||
      ids.has('liver_abscess') ||
      ids.has('liver_sol') ||
      ids.has('liver_granuloma');
    const hasIhbr = ids.has('liver_ihbr');
    const hasPhtn = ids.has('liver_portal_htn');

    const parts: string[] = [];
    if (!hasDiffuseOrSize && hasFocal) {
      parts.push('Rest of the liver is normal in size with homogeneous background echotexture.');
    }
    if (!hasFocal) {
      parts.push('No focal lesion is seen.');
    }
    if (!hasIhbr && !hasPhtn) {
      parts.push('Intrahepatic biliary radicles and portal vein are normal in caliber.');
    } else if (!hasIhbr && hasPhtn) {
      parts.push('Intrahepatic biliary radicles are not dilated.');
    } else if (hasIhbr && !hasPhtn) {
      parts.push('Portal vein is normal in caliber.');
    }
    return parts.join(' ');
  }

  if (organId === 'gall_bladder') {
    if (ids.has('gb_post_chole')) return '';
    const hasWall =
      ids.has('gb_cholecystitis') ||
      ids.has('gb_chronic_cholecystitis') ||
      ids.has('gb_adenomyomatosis');
    const hasStone = ids.has('gb_stone');
    const hasSludge = ids.has('gb_sludge');
    const hasCbd = ids.has('gb_cbd_stone');

    const parts: string[] = [];
    if (!hasWall && !ids.has('gb_cbd_stone')) {
      parts.push('Gallbladder wall thickness is normal.');
    }
    if (!hasStone && (hasSludge || ids.has('gb_polyp'))) {
      parts.push('No intraluminal calculus is seen.');
    } else if (hasStone && !hasSludge && !ids.has('gb_polyp')) {
      // Wall + CBD already covers negative structures cleanly without clutter
    }
    if (!hasCbd) {
      parts.push('Common bile duct (CBD) is normal in caliber.');
    }
    return parts.join(' ');
  }

  if (organId === 'pancreas') {
    if (ids.has('pancreas_obscured')) return '';
    if (ids.has('pancreas_pseudocyst')) {
      return 'Rest of the pancreatic parenchyma is normal in echotexture; main pancreatic duct is not dilated.';
    }
    if (ids.has('pancreas_acute')) {
      return 'Main pancreatic duct is not dilated.';
    }
    if (ids.has('pancreas_chronic')) {
      return 'No peripancreatic fluid collection.';
    }
    return '';
  }

  if (organId === 'spleen') {
    if (ids.has('spleen_enlarged') && !ids.has('spleen_cyst') && !ids.has('spleen_splenunculus')) {
      return 'No focal lesion is seen.';
    }
    if (!ids.has('spleen_enlarged') && (ids.has('spleen_cyst') || ids.has('spleen_splenunculus'))) {
      return 'Spleen is normal in size with homogeneous background echotexture.';
    }
    return '';
  }

  if (organId === 'kidneys') {
    const sides = resolvedPresets.map((p) => p.values.side || 'Right');
    const hasRight = sides.some((s) => s === 'Right' || s === 'Bilateral');
    const hasLeft = sides.some((s) => s === 'Left' || s === 'Bilateral');
    const hasHdn = ids.has('kid_hdn') || ids.has('kid_hun');
    const hasStone = ids.has('kid_stone');
    const hasParenchymal = ids.has('kid_rpd') || ids.has('kid_contracted');

    const parts: string[] = [];
    if (hasRight && !hasLeft) {
      if (!hasHdn && !hasParenchymal) {
        parts.push('Right kidney shows preserved CMD without hydronephrosis.');
      }
      parts.push(
        'Left kidney is normal in size, position, and echotexture with preserved CMD and no calculus or hydronephrosis.'
      );
    } else if (hasLeft && !hasRight) {
      if (!hasHdn && !hasParenchymal) {
        parts.push('Left kidney shows preserved CMD without hydronephrosis.');
      }
      parts.push(
        'Right kidney is normal in size, position, and echotexture with preserved CMD and no calculus or hydronephrosis.'
      );
    } else if (hasRight && hasLeft) {
      if (!hasParenchymal && !hasHdn) {
        parts.push('Corticomedullary differentiation is preserved with no hydronephrosis.');
      } else if (!hasStone && !hasParenchymal) {
        parts.push('Cortical echotexture is preserved; no renal calculus is seen.');
      } else if (hasParenchymal && !hasStone && !hasHdn) {
        parts.push('No renal calculus or hydronephrosis is seen bilaterally.');
      }
    }
    return parts.join(' ');
  }

  if (organId === 'right_kidney' || organId === 'left_kidney') {
    const hasStone = ids.has('rk_stone') || ids.has('lk_stone');
    const hasHdn =
      ids.has('rk_hdn') || ids.has('lk_hdn') || ids.has('rk_hun') || ids.has('lk_hun');
    const hasFocal =
      ids.has('rk_cyst') ||
      ids.has('lk_cyst') ||
      ids.has('rk_aml') ||
      ids.has('lk_aml') ||
      ids.has('rk_mass') ||
      ids.has('lk_mass');
    const hasParenchymal =
      ids.has('rk_rpd') ||
      ids.has('lk_rpd') ||
      ids.has('rk_contracted') ||
      ids.has('lk_contracted');
    const isEctopic = ids.has('rk_ectopic') || ids.has('lk_ectopic');

    if (isEctopic && !hasStone && !hasHdn && !hasParenchymal && !hasFocal) {
      return 'Ectopic kidney shows preserved corticomedullary differentiation without calculus or hydronephrosis.';
    }
    if (hasFocal && !hasStone && !hasHdn && !hasParenchymal) {
      return 'Normal size and corticomedullary differentiation; no calculus or hydronephrosis.';
    }
    if (hasStone && !hasHdn && !hasParenchymal) {
      return 'Normal size and corticomedullary differentiation; no hydronephrosis.';
    }
    if (hasHdn && !hasStone && !hasParenchymal) {
      return 'Preserved cortical echotexture; no renal calculus seen.';
    }
    if (hasParenchymal && !hasStone && !hasHdn) {
      return 'No renal calculus or hydronephrosis is seen.';
    }
    return '';
  }

  if (organId === 'urinary_bladder' || organId === 'kub_bladder' || organId === 'la_bladder') {
    if (ids.has('ub_foley') || ids.has('kub_foley') || ids.has('la_foley')) return '';
    const hasCystitis =
      ids.has('ub_cystitis') ||
      ids.has('kub_cystitis') ||
      ids.has('la_cystitis') ||
      ids.has('ub_diverticulum') ||
      ids.has('kub_diverticulum') ||
      ids.has('la_diverticulum');
    const hasStone =
      ids.has('ub_stone') || ids.has('kub_vesical_stone') || ids.has('la_stone');
    const hasMass = ids.has('ub_mass') || ids.has('kub_mass') || ids.has('la_mass');

    const parts: string[] = [];
    if (!hasCystitis && !hasMass) {
      parts.push('Bladder wall is smooth and regular.');
    }
    if (!hasStone && !hasMass) {
      parts.push('No intraluminal calculus or mass is seen.');
    } else if (hasStone && !hasMass) {
      parts.push('No bladder mass lesion seen.');
    } else if (!hasStone && hasMass) {
      parts.push('No intraluminal calculus is seen.');
    }
    return parts.join(' ');
  }

  if (organId === 'prostate' || organId === 'kub_prostate' || organId === 'la_prostate') {
    if (ids.has('pros_post_turp') || ids.has('kub_pros_post_turp') || ids.has('la_pros_post_turp')) {
      return '';
    }
    const hasBph =
      ids.has('pros_prostatomegaly') ||
      ids.has('kub_pros_g1') ||
      ids.has('kub_pros_g2') ||
      ids.has('kub_pros_g3') ||
      ids.has('la_bph');
    const hasCalcOrCyst =
      ids.has('pros_calcification') ||
      ids.has('kub_pros_calc') ||
      ids.has('la_pros_calc') ||
      ids.has('pros_cyst') ||
      ids.has('kub_pros_cyst') ||
      ids.has('la_pros_cyst');

    if (hasCalcOrCyst && !hasBph) {
      return 'Prostate is normal in size with intact capsule; no focal solid nodule seen.';
    }
    if (hasBph) {
      return 'Capsule is intact with no focal nodule.';
    }
    return '';
  }

  if (organId === 'uterus' || organId === 'la_uterus') {
    if (ids.has('ut_post_hyst') || ids.has('la_post_hyst')) return '';
    const hasMyoIssue =
      ids.has('ut_fibroid') ||
      ids.has('la_fibroid') ||
      ids.has('ut_bulky') ||
      ids.has('la_bulky') ||
      ids.has('ut_adenomyosis') ||
      ids.has('la_adenomyosis');
    const hasEndoIssue =
      ids.has('ut_endo_polyp') ||
      ids.has('la_endo_polyp') ||
      ids.has('ut_endo_thick') ||
      ids.has('la_endo_thick') ||
      ids.has('ut_pyometra') ||
      ids.has('la_pyometra') ||
      ids.has('ut_iucd') ||
      ids.has('la_iucd');
    const hasPosOrCx =
      ids.has('ut_prolapse') ||
      ids.has('la_prolapse') ||
      ids.has('ut_retroverted') ||
      ids.has('la_retroverted') ||
      ids.has('ut_anomaly') ||
      ids.has('la_anomaly') ||
      ids.has('ut_nabothian') ||
      ids.has('la_nabothian');

    const parts: string[] = [];
    if (ids.has('ut_fibroid') || ids.has('la_fibroid')) {
      parts.push('Rest of the myometrium is homogeneous.');
    } else if (!hasMyoIssue && (hasEndoIssue || hasPosOrCx)) {
      parts.push('Myometrium is homogeneous with no focal fibroid seen.');
    } else if (ids.has('ut_bulky') || ids.has('la_bulky') || ids.has('ut_adenomyosis') || ids.has('la_adenomyosis')) {
      parts.push('No discrete focal fibroid seen.');
    }
    if (!hasEndoIssue) {
      parts.push('Endometrial stripe is central and normal.');
    }
    return parts.join(' ');
  }

  if (organId === 'ovaries_adnexa') {
    if (ids.has('ov_pcod')) return '';
    const sides = resolvedPresets.map((p) => p.values.side || 'Right');
    const hasRight = sides.some((s) => s === 'Right' || s === 'Bilateral');
    const hasLeft = sides.some((s) => s === 'Left' || s === 'Bilateral');
    if (hasRight && !hasLeft) return 'Left ovary and adnexa appear normal in size and morphology.';
    if (hasLeft && !hasRight) return 'Right ovary and adnexa appear normal in size and morphology.';
    return '';
  }

  if (organId === 'la_right_ovary') {
    if (ids.has('la_ro_pco') || ids.has('la_ro_post_ooph')) return '';
    if (
      ids.has('la_ro_cyst') ||
      ids.has('la_ro_hemorrhagic') ||
      ids.has('la_ro_endometrioma') ||
      ids.has('la_ro_dermoid')
    ) {
      return 'Rest of the right ovarian stroma appears normal.';
    }
    if (ids.has('la_ro_hydrosalpinx') || ids.has('la_ro_toa')) {
      return 'Right ovary is separate or unremarkable if visualized; no free fluid.';
    }
  }
  if (organId === 'la_left_ovary') {
    if (ids.has('la_lo_pco') || ids.has('la_lo_post_ooph')) return '';
    if (
      ids.has('la_lo_cyst') ||
      ids.has('la_lo_hemorrhagic') ||
      ids.has('la_lo_endometrioma') ||
      ids.has('la_lo_dermoid')
    ) {
      return 'Rest of the left ovarian stroma appears normal.';
    }
    if (ids.has('la_lo_hydrosalpinx') || ids.has('la_lo_toa')) {
      return 'Left ovary is separate or unremarkable if visualized; no free fluid.';
    }
  }

  if (organId === 'th_right' || organId === 'th_left') {
    const isDiffuse =
      ids.has('th_mng') ||
      ids.has('th_l_mng') ||
      ids.has('th_thyroiditis') ||
      ids.has('th_l_thyroiditis') ||
      ids.has('th_graves') ||
      ids.has('th_l_graves') ||
      ids.has('th_post_thyroidectomy') ||
      ids.has('th_l_post_thyroidectomy');
    if (
      !isDiffuse &&
      (ids.has('th_nodule') ||
        ids.has('th_l_nodule') ||
        ids.has('th_colloid_cyst') ||
        ids.has('th_l_colloid_cyst'))
    ) {
      return 'Rest of the lobe parenchyma is normal in size and homogeneous.';
    }
  }

  if (organId === 'th_isthmus' && ids.has('th_isth_nodule')) {
    return 'Rest of the isthmus is normal in thickness.';
  }

  if (organId === 'th_nodes' && ids.has('th_nodes_cervical')) {
    return 'Major neck vessels (CCA and IJV) are normal.';
  }

  if (organId === 'br_parenchyma') {
    const hasFocal =
      ids.has('br_fibroadenoma') ||
      ids.has('br_simple_cyst') ||
      ids.has('br_malignant') ||
      ids.has('br_duct_ectasia');
    const hasDiffuse = ids.has('br_fibrocystic') || ids.has('br_gynecomastia') || ids.has('br_mastitis');
    if (hasFocal && !hasDiffuse) {
      const sides = resolvedPresets.map((p) => p.values.side || 'Right');
      const hasRight = sides.some((s) => s === 'Right' || s === 'Bilateral');
      const hasLeft = sides.some((s) => s === 'Left' || s === 'Bilateral');
      if (breastSide === 'Right Breast' || (hasRight && !hasLeft && breastSide !== 'Left Breast')) {
        return breastSide === 'Right Breast'
          ? 'Rest of the right breast fibroglandular parenchyma is unremarkable.'
          : 'Rest of the right breast parenchyma and left breast appear normal.';
      }
      if (breastSide === 'Left Breast' || (hasLeft && !hasRight)) {
        return breastSide === 'Left Breast'
          ? 'Rest of the left breast fibroglandular parenchyma is unremarkable.'
          : 'Rest of the left breast parenchyma and right breast appear normal.';
      }
      return 'Rest of the breast fibroglandular parenchyma is unremarkable.';
    }
  }

  return '';
}

function isSecondThirdTrimesterTemplate(templateId: string): boolean {
  return (
    templateId === 'pregnancy_profile' ||
    templateId === 'whole_abdomen_pregnancy' ||
    templateId === 'obs_doppler_bpp'
  );
}

export function renderOrganEntry(
  templateId: string,
  organ: OrganDefinition,
  state: OrganState | undefined,
  customPresets: CustomPresetRecord[],
  pregnancy?: PregnancyBiometryData,
  extraContext?: {
    breast?: BreastScanData;
    softTissue?: SoftTissueScanData;
    allOrganStates?: Record<string, OrganState>;
    scanDate?: string;
  }
): RenderedOrganEntry {
  const effectiveState: OrganState = state ?? {
    status: 'normal',
    measurement: '',
    selectedPresets: [],
    customFinding: '',
    customImpression: '',
  };

  let effectiveLabel = organ.label;
  if (templateId === 'breast' && extraContext?.breast) {
    const bSide = extraContext.breast.side;
    if (organ.id === 'br_parenchyma') {
      effectiveLabel =
        bSide === 'Right Breast'
          ? 'Right Breast Parenchyma'
          : bSide === 'Left Breast'
            ? 'Left Breast Parenchyma'
            : 'Breast Parenchyma (Right & Left)';
    } else if (organ.id === 'br_axilla') {
      effectiveLabel =
        bSide === 'Right Breast'
          ? 'Right Axilla'
          : bSide === 'Left Breast'
            ? 'Left Axilla'
            : 'Axillae (Right & Left)';
    }
  }

  const softSite = extraContext?.softTissue?.site?.trim() || 'examined region';
  const effectiveMeasurement = getEffectiveNormalMeasurement(
    organ,
    effectiveState,
    extraContext?.breast?.side
  );
  const sizeClause = formatNormalSizeClause(effectiveMeasurement);
  const allStates = extraContext?.allOrganStates;

  if (effectiveState.status === 'normal') {
    let baseClassic = organ.normalClassic.includes('{{sizeClause}}')
      ? interpolateSizeClause(organ.normalClassic, sizeClause)
      : effectiveMeasurement
        ? `${sizeClause}. ${organ.normalClassic}`
        : organ.normalClassic;

    let baseCompact = organ.normalCompact.includes('{{sizeClause}}')
      ? interpolateSizeClause(organ.normalCompact, sizeClause)
      : effectiveMeasurement
        ? `${sizeClause}; ${organ.normalCompact}`
        : organ.normalCompact;

    let rsnaOverride: Array<{ key: string; value: string }> | null = null;

    if (templateId === 'soft_tissue') {
      baseClassic = baseClassic.replace(/\{site\}/g, softSite);
      baseCompact = baseCompact.replace(/\{site\}/g, softSite);
    }

    // Enrich & align normal obstetric & postpartum findings dynamically
    if (templateId === 'early_pregnancy') {
      if (organ.id === 'ep_abortion') {
        return {
          organId: organ.id,
          label: effectiveLabel,
          isAbnormal: false,
          classicText: '',
          compactBullets: [],
          rsnaPoints: [],
          impressionItems: [],
        };
      }

      const gsacSelections = [
        ...getActivePresetInstances(allStates?.ep_gsac),
        ...getActivePresetInstances(allStates?.ep_abortion),
      ];
      const gsacIds = new Set(gsacSelections.map((s) => s.presetId));
      const hasAbortionLoss =
        gsacIds.has('ep_missed') ||
        gsacIds.has('ep_blighted') ||
        gsacIds.has('ep_rpoc') ||
        gsacIds.has('ep_complete_abortion') ||
        gsacIds.has('ep_inevitable_abortion');
      const bioUnit: 'mm' | 'cm' = pregnancy?.biometryUnit === 'cm' ? 'cm' : 'mm';
      const bioScale = bioUnit === 'cm' ? 10 : 1;

      if (organ.id === 'ep_gsac') {
        if (hasAbortionLoss) {
          baseClassic = 'Gravid uterus shows early pregnancy loss / abortion findings as detailed under Abortion / Pregnancy Loss.';
          baseCompact = 'See Abortion / Pregnancy Loss findings.';
          rsnaOverride = [{ key: 'Uterus & G-Sac', value: 'See Abortion / Pregnancy Loss section' }];
        } else if (pregnancy) {
          const msdRaw = parseFloat(pregnancy.gsdMm);
          const msdGa = msdMmToGaDays(msdRaw * bioScale);
          if (msdGa !== null) {
            baseClassic = `Gravid uterus with normal myometrium showing a single regular intrauterine gestational sac (MSD/GSD: ${msdRaw} ${bioUnit}, ~${formatGaDays(msdGa)}) with well-formed decidual reaction. No subchorionic hemorrhage.`;
            baseCompact = `Gravid uterus; single regular G-sac (MSD/GSD ${msdRaw} ${bioUnit}, ~${formatGaDays(msdGa)}); no SCH.`;
          }
        }
      } else if (organ.id === 'ep_embryo') {
        if (gsacIds.has('ep_missed')) {
          baseClassic =
            'Yolk sac is poorly defined or regressed. Fetal pole is visualized with absent fetal cardiac activity.';
          baseCompact = 'Fetal pole seen; fetal cardiac activity is absent.';
          rsnaOverride = [
            { key: 'Yolk Sac & Fetal Pole', value: 'Fetal pole visualized; yolk sac regressed or absent' },
            { key: 'Cardiac Activity', value: 'Absent' },
          ];
        } else if ([...gsacIds].some((id) => NON_LIVE_EP_PRESETS.has(id))) {
          baseClassic =
            'No definite live intrauterine fetal pole or embryonic cardiac activity is visualized.';
          baseCompact = 'No live intrauterine fetal pole or cardiac activity.';
          rsnaOverride = [
            { key: 'Yolk Sac & Fetal Pole', value: 'No live intrauterine fetal pole visualized' },
            { key: 'Cardiac Activity', value: 'Absent' },
          ];
        } else if (gsacIds.has('ep_early_twin')) {
          baseClassic =
            'Two yolk sacs and two live fetal poles are visualized showing regular cardiac activity.';
          baseCompact = 'Two live fetal poles with regular cardiac activity.';
          rsnaOverride = [
            { key: 'Yolk Sac & Fetal Pole', value: 'Two live fetal poles visualized' },
            { key: 'Cardiac Activity', value: 'Present and regular in both' },
          ];
        } else if (pregnancy) {
          const crlRaw = parseFloat(pregnancy.crlMm);
          const crlGa = crlMmToGaDays(crlRaw * bioScale);
          const crlPart = crlGa !== null ? ` (CRL: ${crlRaw} ${bioUnit}, ~${formatGaDays(crlGa)})` : '';
          const rhythmText = (pregnancy.fhrRhythm || 'Regular').toLowerCase();
          const fhrPart = pregnancy.fhrBpm.trim() ? ` (FHR: ${pregnancy.fhrBpm.trim()} bpm)` : '';
          const cardiacPart =
            pregnancy.cardiacActivity === 'Absent'
              ? 'no fetal cardiac activity is detected'
              : `${rhythmText} cardiac activity${fhrPart}`;
          baseClassic = `Yolk sac is seen and normal. A single fetal pole${crlPart} is visualized showing ${cardiacPart}.`;
          baseCompact = `Yolk sac normal; single fetal pole${crlPart}; ${cardiacPart}.`;
          if (pregnancy.cardiacActivity === 'Absent') {
            rsnaOverride = [
              { key: 'Yolk Sac & Fetal Pole', value: `Single fetal pole${crlPart}` },
              { key: 'Cardiac Activity', value: 'Absent' },
            ];
          }
        }
      }
    } else if (pregnancy && isSecondThirdTrimesterTemplate(templateId)) {
      const movText = (pregnancy.fetalMovements || 'Present / Active').toLowerCase();
      const liqUnit = pregnancy.liquorUnit === 'mm' ? 'mm' : 'cm';
      if (organ.id === 'pp_fetus') {
        if (pregnancy.cardiacActivity === 'Absent') {
          baseClassic =
            'Single intrauterine fetus showing absent cardiac pulsation and absent somatic movements.';
          baseCompact = 'Single intrauterine fetus; cardiac activity absent; no movements.';
          rsnaOverride = [
            { key: 'Viability & Activity', value: 'Absent cardiac activity and somatic movements' },
          ];
        } else if (pregnancy.isTwin) {
          const chor = pregnancy.twinChorionicity ? ` (${pregnancy.twinChorionicity})` : '';
          const twinAAbsent = pregnancy.fhrBpm?.trim() === '0';
          const twinBAbsent =
            pregnancy.twinB?.cardiacActivity === 'Absent' ||
            pregnancy.twinB?.fhrBpm?.trim() === '0';
          if (twinAAbsent && twinBAbsent) {
            baseClassic = `Twin intrauterine gestation${chor} showing absent cardiac pulsation and absent somatic movements in both fetuses.`;
            baseCompact = `Twin gestation${chor}; absent cardiac activity in both fetuses.`;
          } else {
            const rhythmA = (pregnancy.fhrRhythm || 'Regular').toLowerCase();
            const rhythmB = (pregnancy.twinB?.fhrRhythm || 'Regular').toLowerCase();
            const fhrA = twinAAbsent
              ? 'absent'
              : pregnancy.fhrBpm
                ? `${pregnancy.fhrBpm} bpm, ${rhythmA}`
                : rhythmA;
            const fhrB = twinBAbsent
              ? 'absent'
              : pregnancy.twinB?.fhrBpm
                ? `${pregnancy.twinB.fhrBpm} bpm, ${rhythmB}`
                : rhythmB;
            const sharedCardiac =
              !twinAAbsent && !twinBAbsent && rhythmA === rhythmB
                ? `${rhythmA} cardiac pulsation`
                : 'cardiac pulsation';
            baseClassic = `Twin live intrauterine gestation${chor} showing ${sharedCardiac} (Twin A: ${fhrA}; Twin B: ${fhrB}) and active somatic movements in both fetuses.`;
            baseCompact = `Twin live gestation${chor}; FHR Twin A ${fhrA}, Twin B ${fhrB}; active movements.`;
          }
        } else {
          const rhythmText = (pregnancy.fhrRhythm || 'Regular').toLowerCase();
          baseClassic = `Single live intrauterine fetus showing ${rhythmText} cardiac pulsation${pregnancy.fhrBpm ? ` (${pregnancy.fhrBpm} bpm)` : ''} and fetal movements (${movText}).`;
          baseCompact = `Single live fetus; FHR${pregnancy.fhrBpm ? ` ${pregnancy.fhrBpm} bpm (${rhythmText})` : ` ${rhythmText}`}; movements ${movText}.`;
        }
      } else if (organ.id === 'pp_presentation') {
        if (pregnancy.isTwin) {
          const presA = (pregnancy.presentation || 'Cephalic').toLowerCase();
          const presB = (pregnancy.twinB?.presentation || 'Breech').toLowerCase();
          baseClassic = `Twin A is in ${presA} presentation and Twin B is in ${presB} presentation.`;
          baseCompact = `Twin A: ${presA}; Twin B: ${presB}.`;
        } else {
          const presLabel = pregnancy.presentation || 'Cephalic';
          baseClassic =
            presLabel === 'Variable'
              ? 'Fetal presentation is variable at the time of examination.'
              : `Fetal presentation is ${presLabel.toLowerCase()}.`;
          baseCompact = `${presLabel} presentation.`;
        }
      } else if (organ.id === 'pp_placenta' && pregnancy.placentaSite) {
        const gradePart = pregnancy.placentaGrade ? ` (${pregnancy.placentaGrade} maturity)` : '';
        const edgePart = pregnancy.placentaLowerEdge
          ? `; lower edge is ${pregnancy.placentaLowerEdge.toLowerCase()}`
          : '';
        baseClassic = `Placenta is situated ${pregnancy.placentaSite.toLowerCase()}${gradePart}${edgePart}. No retroplacental hematoma.`;
        baseCompact = [
          `${pregnancy.placentaSite}${gradePart}`,
          pregnancy.placentaLowerEdge ? pregnancy.placentaLowerEdge.toLowerCase() : '',
          'no hematoma.',
        ]
          .filter(Boolean)
          .join('; ');
      } else if (organ.id === 'pp_liquor') {
        if (pregnancy.isTwin) {
          const liqA = pregnancy.afiCm?.trim()
            ? `AFI ${pregnancy.afiCm.trim()} ${liqUnit}`
            : pregnancy.sdpCm?.trim()
              ? `SDP ${pregnancy.sdpCm.trim()} ${liqUnit}`
              : pregnancy.liquorVolume || 'Adequate';
          const liqB = pregnancy.twinB?.afiCm?.trim()
            ? `AFI ${pregnancy.twinB.afiCm.trim()} ${liqUnit}`
            : pregnancy.twinB?.sdpCm?.trim()
              ? `SDP ${pregnancy.twinB.sdpCm.trim()} ${liqUnit}`
              : pregnancy.twinB?.liquorVolume || 'Adequate';
          baseClassic = `Amniotic fluid volume is adequate in both sacs (Twin A: ${liqA}; Twin B: ${liqB}).`;
          baseCompact = `Adequate liquor bilaterally (Twin A: ${liqA}; Twin B: ${liqB}).`;
        } else {
          const afiPart = pregnancy.afiCm?.trim() ? `AFI: ${pregnancy.afiCm.trim()} ${liqUnit}` : '';
          const sdpPart = pregnancy.sdpCm?.trim() ? `SDP: ${pregnancy.sdpCm.trim()} ${liqUnit}` : '';
          const meas = [afiPart, sdpPart].filter(Boolean).join(', ');
          if (meas) {
            baseClassic = `Amniotic fluid volume is ${(pregnancy.liquorVolume || 'Adequate').toLowerCase()} for gestational age (${meas}) with clear echogenicity.`;
            baseCompact = `${pregnancy.liquorVolume || 'Adequate'} amniotic fluid (${meas}).`;
          }
        }
      } else if (organ.id === 'pp_cervix') {
        const cxLen = pregnancy.omitCervixLength
          ? ''
          : pregnancy.cervixLengthCm?.trim() || pregnancy.cervixLengthMm?.trim() || '';
        const cxUnit = pregnancy.cervixUnit || (pregnancy.cervixLengthCm?.trim() ? 'cm' : 'mm');
        if (cxLen) {
          baseClassic = `Internal cervical os is closed with cervical length measuring ${cxLen} ${cxUnit}. No gross adnexal mass detected.`;
          baseCompact = `Internal os closed (length ${cxLen} ${cxUnit}); adnexa unremarkable.`;
        } else {
          baseClassic = 'Internal cervical os is closed. No gross adnexal mass detected.';
          baseCompact = 'Internal os closed; adnexa unremarkable.';
          rsnaOverride = [{ key: 'Cervix', value: 'Closed internal os' }];
        }
      }
    } else if (templateId === 'postpartum' && organ.id === 'post_uterus' && effectiveMeasurement) {
      baseClassic = `Uterus is enlarged and involuting as expected for postpartum status (measuring ${effectiveMeasurement}). Homogeneous myometrium.`;
      baseCompact = `Involuting postpartum uterus (${effectiveMeasurement}); homogeneous myometrium.`;
    }

    // Thyroid cross-organ alignment when bilateral/diffuse disease is marked on either lobe
    if (templateId === 'thyroid' && allStates) {
      const rightIds = new Set(getActivePresetInstances(allStates.th_right).map((p) => p.presetId));
      const leftIds = new Set(getActivePresetInstances(allStates.th_left).map((p) => p.presetId));
      const hasPostOp = rightIds.has('th_post_thyroidectomy') || leftIds.has('th_l_post_thyroidectomy');
      const hasGraves = rightIds.has('th_graves') || leftIds.has('th_l_graves');
      const hasThyroiditis = rightIds.has('th_thyroiditis') || leftIds.has('th_l_thyroiditis');
      const hasMng = rightIds.has('th_mng') || leftIds.has('th_l_mng');

      if (organ.id === 'th_left' || organ.id === 'th_right') {
        if (hasPostOp) {
          baseClassic = 'Not visualized (post-thyroidectomy status). Thyroid bed appears clear.';
          baseCompact = 'Not visualized (post-thyroidectomy status).';
          rsnaOverride = [{ key: 'Status', value: 'Not visualized (post-thyroidectomy status)' }];
        } else if (hasGraves) {
          baseClassic =
            "Diffusely enlarged and hypoechoic with markedly increased parenchymal vascularity ('thyroid inferno').";
          baseCompact = 'Diffusely enlarged, hypoechoic, hypervascular parenchyma.';
          rsnaOverride = [
            { key: 'Dimensions', value: 'Diffusely enlarged' },
            { key: 'Parenchyma', value: 'Hypoechoic with markedly increased vascularity' },
          ];
        } else if (hasThyroiditis) {
          baseClassic =
            'Coarse, heterogeneous, hypoechoic parenchymal echotexture consistent with diffuse thyroiditis.';
          baseCompact = 'Coarse, heterogeneous hypoechoic parenchyma (thyroiditis).';
          rsnaOverride = [{ key: 'Parenchyma', value: 'Coarse, heterogeneous, hypoechoic (thyroiditis)' }];
        } else if (hasMng) {
          baseClassic =
            'Enlarged with heterogeneous echotexture and multiple variable-sized nodules as part of multinodular goiter.';
          baseCompact = 'Enlarged, multinodular heterogeneous parenchyma.';
          rsnaOverride = [
            { key: 'Dimensions', value: 'Enlarged' },
            { key: 'Parenchyma', value: 'Heterogeneous with multiple nodules (MNG)' },
          ];
        }
      } else if (organ.id === 'th_isthmus') {
        if (hasPostOp) {
          baseClassic = 'Not visualized (post-thyroidectomy status).';
          baseCompact = 'Not visualized (post-thyroidectomy).';
          rsnaOverride = [{ key: 'Thickness & Echotexture', value: 'Not visualized (post-thyroidectomy status)' }];
        } else if (hasGraves || hasThyroiditis) {
          baseClassic =
            'Shows diffuse heterogeneous parenchymal changes continuous with the thyroid lobes.';
          baseCompact = 'Diffuse parenchymal changes continuous with lobes.';
          rsnaOverride = [{ key: 'Thickness & Echotexture', value: 'Diffuse heterogeneous change continuous with lobes' }];
        } else if (hasMng) {
          baseClassic = 'Mildly prominent as part of multinodular goiter.';
          baseCompact = 'Mildly prominent as part of MNG.';
          rsnaOverride = [{ key: 'Thickness & Echotexture', value: 'Mildly prominent as part of MNG' }];
        }
      }
    }

    // Scrotum cross-organ alignment (Epididymo-orchitis & Undescended Testis)
    if (templateId === 'scrotum' && allStates) {
      const testesSelections = getActivePresetInstances(allStates.scr_testes);
      const epiSelections = getActivePresetInstances(allStates.scr_epididymis);
      const orchFromTestes = testesSelections.find((p) => p.presetId === 'scr_epididymo_orchitis');
      const orchFromEpi = epiSelections.find((p) => p.presetId === 'scr_epi_orchitis');
      const udtPreset = testesSelections.find((p) => p.presetId === 'scr_undescended');

      if (organ.id === 'scr_epididymis' && orchFromTestes) {
        const side = orchFromTestes.values.side || 'Right';
        if (side === 'Bilateral') {
          baseClassic = 'Both epididymides are enlarged, bulky, and hypoechoic with increased vascularity.';
          baseCompact = 'Bilateral enlarged, hyperemic epididymides.';
        } else {
          const otherSide = side === 'Right' ? 'Left' : 'Right';
          baseClassic = `The ${side} epididymis is enlarged, bulky, and hypoechoic with increased vascularity. ${otherSide} epididymis is normal.`;
          baseCompact = `${side} epididymis enlarged and hyperemic; ${otherSide} normal.`;
        }
        rsnaOverride = [{ key: 'Epididymis', value: baseClassic }];
      } else if (organ.id === 'scr_testes' && orchFromEpi) {
        const side = orchFromEpi.values.side || 'Right';
        if (side === 'Bilateral') {
          baseClassic = 'Both testes are enlarged and heterogeneously hypoechoic with increased vascularity.';
          baseCompact = 'Bilateral enlarged, hyperemic testes.';
        } else {
          const otherSide = side === 'Right' ? 'Left' : 'Right';
          baseClassic = `The ${side} testis is enlarged and heterogeneously hypoechoic with increased vascularity. ${otherSide} testis is normal in size and echotexture.`;
          baseCompact = `${side} testis enlarged and hyperemic; ${otherSide} normal.`;
        }
        rsnaOverride = [{ key: 'Size & Echotexture', value: baseClassic }];
      } else if (organ.id === 'scr_sac') {
        const activeOrch = orchFromTestes || orchFromEpi;
        if (activeOrch) {
          const side = activeOrch.values.side || 'Right';
          baseClassic = `Scrotal wall thickening with minimal reactive ${side === 'Bilateral' ? 'bilateral' : side.toLowerCase()} hydrocele. No varicocele is seen.`;
          baseCompact = `${side} reactive minimal hydrocele and scrotal wall thickening; no varicocele.`;
          rsnaOverride = [
            { key: 'Scrotal Wall', value: 'Thickened' },
            { key: 'Tunica Sac & Plexus', value: `Minimal reactive ${side.toLowerCase()} hydrocele; no varicocele` },
          ];
        } else if (udtPreset) {
          const side = udtPreset.values.side || 'Right';
          baseClassic =
            side === 'Bilateral'
              ? 'Both hemiscrota are empty. No significant hydrocele or varicocele is seen.'
              : `The ${side.toLowerCase()} hemiscrotum is empty. No significant hydrocele or varicocele is seen.`;
          baseCompact = `${side} hemiscrotum empty; no hydrocele or varicocele.`;
        }
      }
    }

    // Breast cross-organ alignment (Mastitis & Gynecomastia)
    if (templateId === 'breast' && allStates) {
      const skinSelections = getActivePresetInstances(allStates.br_skin);
      const parenSelections = getActivePresetInstances(allStates.br_parenchyma);
      const parenMastitis = parenSelections.find((p) => p.presetId === 'br_mastitis');
      const skinMastitis = skinSelections.find((p) => p.presetId === 'br_skin_mastitis');

      if (organ.id === 'br_skin' && parenMastitis) {
        const side = parenMastitis.values.side || 'Right';
        baseClassic = `Diffuse skin thickening and subcutaneous edema noted over the ${side.toLowerCase()} breast (mastitis).`;
        baseCompact = `${side} breast skin thickening and edema (mastitis).`;
        rsnaOverride = [{ key: 'Skin & NAC', value: baseClassic }];
      } else if (organ.id === 'br_parenchyma' && skinMastitis) {
        const side = skinMastitis.values.side || 'Right';
        const mType = skinMastitis.values.type || 'abscess';
        baseClassic = `Inflammatory parenchymal changes with ${mType} noted in the ${side.toLowerCase()} breast; rest of the fibroglandular tissue appears unremarkable.`;
        baseCompact = `${side} breast mastitis with ${mType}; rest unremarkable.`;
        rsnaOverride = [
          { key: 'Fibroglandular Tissue', value: `Inflammatory changes in ${side.toLowerCase()} breast` },
          { key: 'Focal Lesions & Ducts', value: `${mType} present; rest unremarkable` },
        ];
      }
    }

    const classicText = effectiveState.manualFindingOverride?.trim()
      ? effectiveState.manualFindingOverride.trim()
      : baseClassic;

    const compactText = baseCompact;

    const rsnaPoints = rsnaOverride
      ? rsnaOverride
      : organ.rsnaPoints.map((pt, idx) => {
          if (isSecondThirdTrimesterTemplate(templateId) && pregnancy) {
            if (organ.id === 'pp_fetus' && idx === 0) {
              return { key: pt.label, value: classicText };
            }
            if (organ.id === 'pp_presentation' && idx === 0) {
              return { key: pt.label, value: baseClassic };
            }
            if (organ.id === 'pp_placenta' && idx === 0) {
              return { key: pt.label, value: baseClassic };
            }
            if (organ.id === 'pp_liquor' && idx === 0) {
              return { key: pt.label, value: baseClassic };
            }
            if (organ.id === 'pp_cervix' && idx === 0) {
              return { key: pt.label, value: baseClassic };
            }
          }
          return {
            key: pt.label,
            value: pt.isSizePoint
              ? effectiveMeasurement
                ? `${templateId === 'postpartum' ? 'Involuting' : 'Normal'} (${effectiveMeasurement})`
                : pt.normalText
              : pt.normalText,
          };
        });

    return {
      organId: organ.id,
      label: effectiveLabel,
      isAbnormal: false,
      classicText,
      compactBullets: [compactText],
      rsnaPoints,
      impressionItems: [],
    };
  }

  // Abnormal state
  const allPresets =
    organ.id === 'ep_gsac'
      ? [...getMergedPresetsForOrgan(templateId, organ, customPresets), ...Object.values(LEGACY_EP_ABORTION_PRESETS)]
      : getMergedPresetsForOrgan(templateId, organ, customPresets);
  const presetFindings: string[] = [];
  const impressionItems: string[] = [];
  const rsnaAbnormalPoints: Array<{ key: string; value: string }> = [];
  const resolvedInstances: Array<{ presetId: string; values: Record<string, string> }> = [];
  let suppressLiveSummary = false;

  const activeRawIds = new Set(effectiveState.selectedPresets.map((sp) => sp.presetId));
  const hasCalcCholecystitis =
    organ.id === 'gall_bladder' &&
    activeRawIds.has('gb_stone') &&
    (activeRawIds.has('gb_cholecystitis') || activeRawIds.has('gb_chronic_cholecystitis'));
  const hasCombinedFattyHepatomegaly =
    organ.id === 'liver' &&
    activeRawIds.has('liver_fatty') &&
    activeRawIds.has('liver_hepatomegaly');
  const hepatomegalySelection = hasCombinedFattyHepatomegaly
    ? effectiveState.selectedPresets.find((sp) => sp.presetId === 'liver_hepatomegaly')
    : undefined;
  const gbStoneSelection = hasCalcCholecystitis
    ? effectiveState.selectedPresets.find((sp) => sp.presetId === 'gb_stone')
    : undefined;

  for (const selected of effectiveState.selectedPresets) {
    if (hasCombinedFattyHepatomegaly && selected.presetId === 'liver_hepatomegaly') {
      continue;
    }
    if (hasCalcCholecystitis && selected.presetId === 'gb_stone') {
      continue;
    }
    const resolved = resolvePresetSelection(selected.presetId, selected.values, allPresets);
    if (!resolved) continue;
    const { preset, resolvedValues } = resolved;
    if (preset.suppressLiveSummary) suppressLiveSummary = true;
    const filledValues: Record<string, string> = {};
    for (const f of preset.fields ?? []) {
      let val = resolvedValues[f.key] ?? f.defaultValue ?? '';
      if (
        templateId === 'soft_tissue' &&
        f.key === 'site' &&
        (!val.trim() || val.trim() === 'examined region')
      ) {
        val = softSite;
      }
      filledValues[f.key] = val;
    }
    if (preset.id === 'liver_fatty') {
      const grade = filledValues.grade || 'Grade I';
      filledValues.gradeDescription = getFattyLiverDescription(grade);
      const spanRaw =
        filledValues.span?.trim() ||
        hepatomegalySelection?.values.size?.trim() ||
        '';
      const spanFormatted = spanRaw ? formatValueWithUnit(spanRaw, 'cm') : '';
      const isEnlarged =
        hasCombinedFattyHepatomegaly ||
        filledValues.liverSize === 'enlarged' ||
        (filledValues.liverSize === 'mildly enlarged' && Boolean(spanRaw));
      const baseSizeLabel = hasCombinedFattyHepatomegaly
        ? 'enlarged in size'
        : filledValues.liverSize || 'normal in size';
      filledValues.liverSizePhrase = spanFormatted
        ? `${baseSizeLabel} (span: ${spanFormatted})`
        : baseSizeLabel;
      filledValues.fattyImpression = isEnlarged
        ? `Hepatomegaly with ${grade} fatty infiltration of the liver.`
        : `${grade} fatty infiltration of the liver.`;
    }
    if (
      hasCalcCholecystitis &&
      (preset.id === 'gb_cholecystitis' || preset.id === 'gb_chronic_cholecystitis')
    ) {
      const stoneCount = gbStoneSelection?.values.count || 'single';
      const stoneSizeTrim = gbStoneSelection?.values.size?.trim() || '';
      const stoneSizeStr = stoneSizeTrim ? formatValueWithUnit(stoneSizeTrim, 'mm') : '';
      const stonePhrase =
        stoneCount === 'multiple'
          ? stoneSizeStr
            ? `multiple echogenic calculi (largest measuring ${stoneSizeStr})`
            : 'multiple echogenic calculi'
          : stoneSizeStr
            ? `a single echogenic calculus measuring ${stoneSizeStr}`
            : 'a single echogenic calculus';
      const wallTrim = filledValues.size?.trim() || '';
      const wallPart = wallTrim ? ` (${formatValueWithUnit(wallTrim, 'mm')})` : '';
      const mergedFinding =
        preset.id === 'gb_chronic_cholecystitis'
          ? `Gallbladder is contracted with diffusely thickened wall${wallPart} and contains ${stonePhrase} with posterior acoustic shadowing.`
          : `Gallbladder is distended with edematous, thickened wall${wallPart}, pericholecystic fluid, positive sonographic Murphy's sign, and ${stonePhrase} with posterior acoustic shadowing.`;
      const mergedImp =
        preset.id === 'gb_chronic_cholecystitis'
          ? 'Calculous chronic cholecystitis.'
          : 'Features suggestive of acute calculous cholecystitis.';
      resolvedInstances.push({ presetId: preset.id, values: filledValues });
      resolvedInstances.push({ presetId: 'gb_stone', values: gbStoneSelection?.values ?? {} });
      presetFindings.push(mergedFinding);
      impressionItems.push(mergedImp);
      rsnaAbnormalPoints.push({
        key: 'Wall & Calculus',
        value: mergedFinding,
      });
      continue;
    }
    if (preset.id === 'kid_rpd') {
      const side = filledValues.side || 'Bilateral';
      const grade = filledValues.grade || 'Grade I';
      if (side === 'Bilateral') {
        filledValues.rpdSubject = 'Both kidneys show';
        filledValues.rpdImpression = `Bilateral ${grade} renal parenchymal disease`;
      } else {
        filledValues.rpdSubject = `The ${side.toLowerCase()} kidney shows`;
        filledValues.rpdImpression = `${grade} ${side.toLowerCase()} renal parenchymal disease`;
      }
    }
    if (preset.id === 'kid_ectopic') {
      filledValues.sideLower = (filledValues.side || 'Right').toLowerCase();
    }
    if (
      preset.id === 'ub_diverticulum' ||
      preset.id === 'kub_diverticulum' ||
      preset.id === 'la_diverticulum'
    ) {
      const sz = filledValues.size?.trim() || '';
      const hasDiv = (filledValues.variant || '').includes('diverticulum');
      filledValues.diverticulumDetail = sz
        ? hasDiv
          ? ` (diverticulum measuring ${formatValueWithUnit(sz, 'mm')})`
          : ` (wall thickness: ${formatValueWithUnit(sz, 'mm')})`
        : '';
    }
    if (preset.id === 'gb_stone') {
      const sizeTrim = filledValues.size?.trim() || '';
      const sizeStr = sizeTrim ? formatValueWithUnit(sizeTrim, 'mm') : '';
      if (filledValues.count === 'multiple') {
        filledValues.countPhrase = 'multiple echogenic calculi';
        filledValues.stonePhrase = sizeStr
          ? `multiple echogenic calculi (largest measuring ${sizeStr})`
          : 'multiple echogenic calculi';
      } else {
        filledValues.countPhrase = 'a single echogenic calculus';
        filledValues.stonePhrase = sizeStr
          ? `a single echogenic calculus measuring ${sizeStr}`
          : 'a single echogenic calculus';
      }
    }
    if (preset.id === 'pp_iugr') {
      const fTarget = filledValues.fetus || 'Single / Both';
      filledValues.fetusTargetPhrase =
        fTarget === 'Twin A' || fTarget === 'Twin B' ? ` in ${fTarget}` : '';
    }
    if (preset.id === 'pp_previa') {
      const distTrim = filledValues.distance?.trim() || '';
      filledValues.osRelation =
        filledValues.type === 'Complete'
          ? 'covering the internal cervical os'
          : distTrim
            ? `located ${formatValueWithUnit(distTrim, 'mm')} from the internal cervical os`
            : 'near the internal cervical os';
    }
    if (preset.id === 'pp_oligo' || preset.id === 'pp_poly') {
      const liqUnit = pregnancy?.liquorUnit === 'mm' ? 'mm' : 'cm';
      const afiTrim = pregnancy?.afiCm?.trim() || resolvedValues.afi?.trim() || '';
      const sdpTrim = pregnancy?.sdpCm?.trim() || resolvedValues.sdp?.trim() || '';
      const liquorParts: string[] = [];
      if (afiTrim) liquorParts.push(`AFI: ${formatValueWithUnit(afiTrim, liqUnit)}`);
      if (sdpTrim) liquorParts.push(`SDP: ${formatValueWithUnit(sdpTrim, liqUnit)}`);
      filledValues.liquorDetail = liquorParts.length > 0 ? ` (${liquorParts.join(', ')})` : '';
      filledValues.liquorImpSuffix = afiTrim
        ? ` (AFI: ${formatValueWithUnit(afiTrim, liqUnit)})`
        : sdpTrim
          ? ` (SDP: ${formatValueWithUnit(sdpTrim, liqUnit)})`
          : '';
    }
    if (preset.id === 'ep_missed') {
      const bioUnit: 'mm' | 'cm' = pregnancy?.biometryUnit === 'cm' ? 'cm' : 'mm';
      const bioScale = bioUnit === 'cm' ? 10 : 1;
      const crlTrim = pregnancy?.crlMm?.trim() || resolvedValues.size?.trim() || '';
      const crlVal = parseFloat(crlTrim);
      const crlGa = !Number.isNaN(crlVal) && crlVal > 0 ? crlMmToGaDays(crlVal * bioScale) : null;
      const gaResolved =
        resolvedValues.ga?.trim() || (crlGa !== null ? formatGaDays(crlGa) : '');
      filledValues.crlSummary = crlTrim
        ? ` (CRL: ${formatValueWithUnit(crlTrim, bioUnit)}${gaResolved ? `, ~${gaResolved}` : ''})`
        : gaResolved
          ? ` (~${gaResolved})`
          : '';
      filledValues.gaSuffix = gaResolved ? `, ~${gaResolved}` : '';
    }
    if (preset.id === 'pp_iud' && pregnancy) {
      const curGa = filledValues.ga?.trim() || '';
      if (!curGa || curGa === '28 wks 4 days') {
        const bio = calculatePregnancyBiometry(
          pregnancy,
          extraContext?.scanDate || new Date().toISOString().slice(0, 10),
          false
        );
        if (bio.finalGaFormatted !== '—') {
          filledValues.ga = bio.finalGaFormatted;
        }
      }
    }

    resolvedInstances.push({ presetId: preset.id, values: filledValues });
    const findingStr = interpolateTemplate(preset.findingTemplate, filledValues);
    const impStr = interpolateTemplate(preset.impressionTemplate, filledValues);
    presetFindings.push(findingStr);
    if (impStr) impressionItems.push(impStr);
    rsnaAbnormalPoints.push({
      key: preset.rsnaKey || preset.label,
      value: findingStr,
    });
  }

  const customFinding = effectiveState.customFinding.trim();
  const customImpression = effectiveState.customImpression.trim();
  if (customFinding) {
    presetFindings.push(customFinding);
    rsnaAbnormalPoints.push({ key: 'Finding', value: customFinding });
  }
  if (customImpression) {
    impressionItems.push(customImpression);
  } else if (customFinding && effectiveState.selectedPresets.length === 0) {
    impressionItems.push(`${organ.label}: ${customFinding.replace(/\.$/, '')}`);
  }

  if (presetFindings.length === 0) {
    const fallback = `Abnormal sonographic appearance of ${organ.label.toLowerCase()}; clinical correlation advised.`;
    presetFindings.push(fallback);
    rsnaAbnormalPoints.push({ key: 'Finding', value: fallback });
    impressionItems.push(`Abnormal ${organ.label.toLowerCase()} findings`);
  }

  const residualNormal = buildAbnormalResidualNormal(
    organ.id,
    resolvedInstances,
    extraContext?.breast?.side
  );

  const classicParts = [...presetFindings];
  if (residualNormal) classicParts.push(residualNormal);

  const classicText = effectiveState.manualFindingOverride?.trim()
    ? effectiveState.manualFindingOverride.trim()
    : classicParts.join(' ');

  const compactBullets = residualNormal ? [...presetFindings, residualNormal] : presetFindings;

  const rsnaPoints = [
    ...(effectiveMeasurement
      ? [{ key: 'Measurement', value: effectiveMeasurement }]
      : []),
    ...rsnaAbnormalPoints,
    ...(residualNormal ? [{ key: 'Unremarkable Structures', value: residualNormal }] : []),
  ];

  return {
    organId: organ.id,
    label: effectiveLabel,
    isAbnormal: true,
    suppressLiveSummary,
    classicText,
    compactBullets,
    rsnaPoints,
    impressionItems,
  };
}

export function generateAutoImpression(params: {
  template: ScanTemplate;
  visibleOrgans: OrganDefinition[];
  organStates: Record<string, OrganState>;
  customPresets: CustomPresetRecord[];
  kubPvr: KubPvrData;
  pregnancy: PregnancyBiometryData;
  scanDate: string;
  breast?: BreastScanData;
  softTissue?: SoftTissueScanData;
}): {
  isNormal: boolean;
  lines: string[];
  formattedText: string;
} {
  const {
    template,
    visibleOrgans,
    organStates,
    customPresets,
    kubPvr,
    pregnancy,
    scanDate,
    breast,
    softTissue,
  } = params;

  const rawAbnormalities: string[] = [];
  let suppressLiveSummary = false;

  for (const organ of visibleOrgans) {
    if (organStates[organ.id]?.excluded) continue;
    const entry = renderOrganEntry(
      template.id,
      organ,
      organStates[organ.id],
      customPresets,
      pregnancy,
      { breast, softTissue, allOrganStates: organStates, scanDate }
    );
    if (entry.isAbnormal) {
      if (entry.suppressLiveSummary) suppressLiveSummary = true;
      for (const imp of entry.impressionItems) {
        const clean = imp.trim().replace(/\.$/, '');
        if (clean) rawAbnormalities.push(clean);
      }
    }
  }

  // Include KUB PVR significance if abnormal (unless Foley catheter in situ)
  const hasKubFoley =
    organStates.kub_bladder?.status === 'abnormal' &&
    organStates.kub_bladder.selectedPresets.some((p) => p.presetId === 'kub_foley');
  if (template.kind === 'kub' && !hasKubFoley) {
    const pvr = calculatePvr(kubPvr);
    if (pvr.impressionLine) {
      rawAbnormalities.push(pvr.impressionLine.replace(/\.$/, ''));
    }
  }

  // Deduplicate identical impression lines across organs (e.g. bilateral MNG / epididymo-orchitis)
  const seenImpressionKeys = new Set<string>();
  const abnormalities: string[] = [];
  for (const item of rawAbnormalities) {
    const normKey = item.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!seenImpressionKeys.has(normKey)) {
      seenImpressionKeys.add(normKey);
      abnormalities.push(item);
    }
  }

  // Pregnancy summary line (suppressed when non-viable / ectopic / molar / PUL / IUD / Early Twin preset is selected)
  if (
    template.kind === 'early_pregnancy' ||
    template.kind === 'whole_abdomen_early_pregnancy' ||
    template.kind === 'pregnancy_profile' ||
    template.kind === 'whole_abdomen_pregnancy'
  ) {
    const isEarly =
      template.kind === 'early_pregnancy' || template.kind === 'whole_abdomen_early_pregnancy';
    const isWholeAbdPreg =
      template.kind === 'whole_abdomen_pregnancy' ||
      template.kind === 'whole_abdomen_early_pregnancy';

    if (suppressLiveSummary && abnormalities.length > 0) {
      const numbered = abnormalities.map((line, i) => `${i + 1}. ${line}.`);
      return {
        isNormal: false,
        lines: numbered,
        formattedText: numbered.join('\n'),
      };
    }

    let summaryLine: string;
    const isCardiacAbsent = pregnancy.cardiacActivity === 'Absent';
    if (!isEarly && pregnancy.isTwin) {
      const twinRes = calculateTwinBiometry(pregnancy, scanDate);
      const chor = pregnancy.twinChorionicity ? ` (${pregnancy.twinChorionicity})` : '';
      const gaA = twinRes.twinA.finalGaFormatted !== '—' ? ` ~${twinRes.twinA.finalGaFormatted}` : '';
      const gaB = twinRes.twinB.finalGaFormatted !== '—' ? ` ~${twinRes.twinB.finalGaFormatted}` : '';
      const presA = pregnancy.presentation || 'Cephalic';
      const presB = pregnancy.twinB?.presentation || 'Breech';
      summaryLine = `${isCardiacAbsent ? 'Twin intrauterine demise' : 'Live twin intrauterine pregnancy'}${chor}: Twin A${gaA} (${presA}), Twin B${gaB} (${presB})`;
    } else {
      const bio = calculatePregnancyBiometry(pregnancy, scanDate, isEarly);
      const fetalNum = pregnancy.fetalNumber || 'Single';
      const cardiac = isCardiacAbsent
        ? 'non-viable (absent cardiac activity)'
        : 'live';
      const gaPart = bio.finalGaFormatted !== '—' ? ` of about ${bio.finalGaFormatted}` : '';
      const presentationPart =
        !isEarly && pregnancy.presentation
          ? ` with ${pregnancy.presentation.toLowerCase()} presentation`
          : '';
      summaryLine = `${fetalNum} ${cardiac} intrauterine pregnancy${gaPart}${presentationPart}`;
    }

    if (abnormalities.length === 0) {
      const normalText =
        isWholeAbdPreg && pregnancy.cardiacActivity !== 'Absent'
          ? `Normal abdominal sonographic study with ${summaryLine.charAt(0).toLowerCase()}${summaryLine.slice(1)}.`
          : template.id === 'obs_doppler_bpp' && pregnancy.cardiacActivity !== 'Absent'
            ? `${summaryLine}, normal feto-placental colour Doppler indices, and normal biophysical profile (8/8).`
            : `${summaryLine}.`;
      return {
        isNormal: pregnancy.cardiacActivity !== 'Absent',
        lines: [normalText],
        formattedText: normalText,
      };
    }

    const allLines = [summaryLine, ...abnormalities];
    const numbered = allLines.map((line, i) => `${i + 1}. ${line}.`);
    return {
      isNormal: false,
      lines: numbered,
      formattedText: numbered.join('\n'),
    };
  }

  // Breast & Axilla: Auto-include ACR BI-RADS category in Impression (never contradict abnormal findings with BI-RADS 1)
  if (template.kind === 'breast') {
    const sideLabel =
      breast?.side === 'Right Breast'
        ? 'Right Breast & Axilla'
        : breast?.side === 'Left Breast'
          ? 'Left Breast & Axilla'
          : 'Bilateral Breast & Axilla';
    const rawBirads = breast?.birads || 'BI-RADS 1: Negative';

    if (abnormalities.length === 0) {
      const normalLine = `Normal sonographic study of ${sideLabel} (${rawBirads}).`;
      return {
        isNormal: rawBirads === 'BI-RADS 1: Negative',
        lines: [normalLine],
        formattedText: normalLine,
      };
    }

    const hasMalignantPreset = Object.values(organStates).some(
      (st) =>
        st?.status === 'abnormal' &&
        st.selectedPresets.some((p) => p.presetId === 'br_malignant')
    );
    const effectiveBirads =
      rawBirads === 'BI-RADS 1: Negative'
        ? hasMalignantPreset
          ? 'BI-RADS 4: Suspicious'
          : 'BI-RADS 2: Benign'
        : hasMalignantPreset &&
            (rawBirads === 'BI-RADS 2: Benign' || rawBirads === 'BI-RADS 3: Probably Benign')
          ? 'BI-RADS 4: Suspicious'
          : rawBirads;

    const withBirads = [...abnormalities, `ACR Assessment: ${effectiveBirads}`];
    const numbered = withBirads.map((item, idx) => `${idx + 1}. ${item}.`);
    return {
      isNormal: false,
      lines: numbered,
      formattedText: numbered.join('\n'),
    };
  }

  // KUB: Only mention insignificant PVR when post-void residual volume was actually measured
  if (template.kind === 'kub' && abnormalities.length === 0) {
    const pvr = calculatePvr(kubPvr);
    const normalLine =
      pvr.postVoidMl !== null
        ? 'Normal sonographic study of KUB region with insignificant post-void residual urine.'
        : 'Normal sonographic study of KUB region.';
    return {
      isNormal: true,
      lines: [normalLine],
      formattedText: normalLine,
    };
  }

  // Soft Tissue / Superficial Swelling: Embed examined site in Normal Impression
  if (template.kind === 'soft_tissue' && abnormalities.length === 0) {
    const site = softTissue?.site?.trim();
    const normalLine = site
      ? `Normal high-frequency sonographic study of the ${site}.`
      : template.normalImpression;
    return {
      isNormal: true,
      lines: [normalLine],
      formattedText: normalLine,
    };
  }

  if (abnormalities.length === 0) {
    const normalLine = template.normalImpression || `Normal sonographic study of ${template.shortTitle}.`;
    return {
      isNormal: true,
      lines: [normalLine],
      formattedText: normalLine,
    };
  }

  const numbered = abnormalities.map((item, idx) => `${idx + 1}. ${item}.`);
  return {
    isNormal: false,
    lines: numbered,
    formattedText: numbered.join('\n'),
  };
}

export interface CompactLayoutMetrics {
  fontSizePt: number;
  lineHeight: number;
  sectionGapPx: number;
  rowGapPx: number;
  isCompacted: boolean;
  isOverflowing: boolean;
  overflowPx: number;
}

/**
 * Given measured natural content height vs available A4 content height,
 * computes progressive compact font scaling from 10.5pt down to 8.5pt.
 */
export function computeAutoCompactMetrics(
  naturalContentHeightPx: number,
  availableHeightPx: number,
  autoCompact: boolean,
  fitToOnePage: boolean
): CompactLayoutMetrics {
  const defaultMetrics: CompactLayoutMetrics = {
    fontSizePt: 10.5,
    lineHeight: 1.42,
    sectionGapPx: 12,
    rowGapPx: 12,
    isCompacted: false,
    isOverflowing: naturalContentHeightPx > availableHeightPx + 2,
    overflowPx: Math.max(0, Math.round(naturalContentHeightPx - availableHeightPx)),
  };

  if (availableHeightPx <= 0 || naturalContentHeightPx <= availableHeightPx) {
    return defaultMetrics;
  }

  if (!autoCompact && !fitToOnePage) {
    return defaultMetrics;
  }

  const ratio = availableHeightPx / naturalContentHeightPx;

  // Step tiers from 10.5pt down to 8.5pt
  if (ratio >= 0.9) {
    return {
      fontSizePt: 9.8,
      lineHeight: 1.32,
      sectionGapPx: 9,
      rowGapPx: 9,
      isCompacted: true,
      isOverflowing: false,
      overflowPx: 0,
    };
  }
  if (ratio >= 0.8) {
    return {
      fontSizePt: 9.2,
      lineHeight: 1.26,
      sectionGapPx: 7,
      rowGapPx: 7,
      isCompacted: true,
      isOverflowing: false,
      overflowPx: 0,
    };
  }
  if (ratio >= 0.72) {
    return {
      fontSizePt: 8.7,
      lineHeight: 1.2,
      sectionGapPx: 5,
      rowGapPx: 5,
      isCompacted: true,
      isOverflowing: false,
      overflowPx: 0,
    };
  }

  // Minimum readable floor (8.5pt); warn if still exceeding 1 A4 page
  const estimatedCompactHeight = naturalContentHeightPx * 0.72;
  const stillOverflows = estimatedCompactHeight > availableHeightPx + 4;
  return {
    fontSizePt: 8.5,
    lineHeight: 1.18,
    sectionGapPx: 4,
    rowGapPx: 4,
    isCompacted: true,
    isOverflowing: stillOverflows,
    overflowPx: stillOverflows ? Math.round(estimatedCompactHeight - availableHeightPx) : 0,
  };
}
