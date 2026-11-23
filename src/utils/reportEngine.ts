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
    return 'Normal in size / within normal range';
  }
  return `Normal in size (measuring ${trimmed})`;
}

export function interpolateTemplate(
  template: string,
  values: Record<string, string>
): string {
  if (!template) return '';
  return template
    .replace(
      /\{\{?(\w+)\}?\}(\s*(?:mm|cm|gm|g|ml)\b)?/gi,
      (_match, key: string, trailingUnit?: string) => {
        const rawVal = values[key]?.trim();
        if (!rawVal) {
          return trailingUnit ? `—${trailingUnit}` : '—';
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

function interpolateSizeClause(templateText: string, sizeClause: string): string {
  const idx = templateText.indexOf('{{sizeClause}}');
  if (idx === -1) return templateText;
  const effectiveClause =
    idx > 0 ? sizeClause.charAt(0).toLowerCase() + sizeClause.slice(1) : sizeClause;
  return templateText.replace('{{sizeClause}}', effectiveClause);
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
  const sizeClause = formatNormalSizeClause(effectiveState.measurement);

  if (effectiveState.status === 'normal') {
    let baseClassic = organ.normalClassic.includes('{{sizeClause}}')
      ? interpolateSizeClause(organ.normalClassic, sizeClause)
      : effectiveState.measurement.trim()
        ? `${sizeClause}. ${organ.normalClassic}`
        : organ.normalClassic;

    let baseCompact = organ.normalCompact.includes('{{sizeClause}}')
      ? interpolateSizeClause(organ.normalCompact, sizeClause)
      : effectiveState.measurement.trim()
        ? `${sizeClause}; ${organ.normalCompact}`
        : organ.normalCompact;

    if (templateId === 'soft_tissue') {
      baseClassic = baseClassic.replace(/\{site\}/g, softSite);
      baseCompact = baseCompact.replace(/\{site\}/g, softSite);
    }

    // Enrich normal obstetric & postpartum findings dynamically from calculator inputs
    if (pregnancy && templateId === 'early_pregnancy') {
      if (organ.id === 'ep_gsac') {
        const msdNum = parseFloat(pregnancy.gsdMm);
        const msdGa = msdMmToGaDays(msdNum);
        if (msdGa !== null) {
          baseClassic = `Gravid uterus with normal myometrium showing a single regular intrauterine gestational sac (MSD: ${msdNum} mm, ~${formatGaDays(msdGa)}) with well-formed decidual reaction. No subchorionic hemorrhage.`;
          baseCompact = `Gravid uterus; single regular G-sac (MSD ${msdNum} mm, ~${formatGaDays(msdGa)}); no SCH.`;
        }
      } else if (organ.id === 'ep_embryo') {
        const crlNum = parseFloat(pregnancy.crlMm);
        const crlGa = crlMmToGaDays(crlNum);
        const crlPart = crlGa !== null ? ` (CRL: ${crlNum} mm, ~${formatGaDays(crlGa)})` : '';
        const fhrPart = pregnancy.fhrBpm.trim() ? ` (FHR: ${pregnancy.fhrBpm.trim()} bpm)` : '';
        const cardiacPart =
          pregnancy.cardiacActivity === 'Absent'
            ? 'no fetal cardiac activity is detected'
            : `regular cardiac activity${fhrPart}`;
        baseClassic = `Yolk sac is seen and normal. A single fetal pole${crlPart} is visualized showing ${cardiacPart}.`;
        baseCompact = `Yolk sac normal; single fetal pole${crlPart}; ${cardiacPart}.`;
      }
    } else if (pregnancy && templateId === 'pregnancy_profile') {
      const movText = (pregnancy.fetalMovements || 'Present / Active').toLowerCase();
      if (organ.id === 'pp_fetus') {
        if (pregnancy.isTwin) {
          const chor = pregnancy.twinChorionicity ? ` (${pregnancy.twinChorionicity})` : '';
          const presA = (pregnancy.presentation || 'Cephalic').toLowerCase();
          const presB = (pregnancy.twinB?.presentation || 'Breech').toLowerCase();
          const fhrA = pregnancy.fhrBpm ? `${pregnancy.fhrBpm} bpm` : 'regular';
          const fhrB = pregnancy.twinB?.fhrBpm ? `${pregnancy.twinB.fhrBpm} bpm` : 'regular';
          baseClassic = `Twin live intrauterine gestation${chor}. Twin A is in ${presA} presentation (FHR: ${fhrA}) and Twin B is in ${presB} presentation (FHR: ${fhrB}), both showing active somatic movements.`;
          baseCompact = `Twin live gestation${chor}; Twin A: ${presA} (${fhrA}); Twin B: ${presB} (${fhrB}); active movements.`;
        } else {
          const pres = (pregnancy.presentation || 'Cephalic').toLowerCase();
          baseClassic = `Single live intrauterine fetus in ${pres} presentation showing regular cardiac pulsation${pregnancy.fhrBpm ? ` (${pregnancy.fhrBpm} bpm)` : ''} and fetal movements (${movText}).`;
          baseCompact = `Single live fetus; ${pres}; FHR${pregnancy.fhrBpm ? ` ${pregnancy.fhrBpm} bpm` : ' regular'}; movements ${movText}.`;
        }
      } else if (organ.id === 'pp_placenta' && pregnancy.placentaSite) {
        const gradePart = pregnancy.placentaGrade ? ` (${pregnancy.placentaGrade} maturity)` : '';
        const edgePart = pregnancy.placentaLowerEdge || 'Away from internal os';
        baseClassic = `Placenta is situated ${pregnancy.placentaSite.toLowerCase()}${gradePart}; lower edge is ${edgePart.toLowerCase()}. No retroplacental hematoma.`;
        baseCompact = `${pregnancy.placentaSite}${gradePart}; ${edgePart.toLowerCase()}; no hematoma.`;
      } else if (organ.id === 'pp_liquor') {
        if (pregnancy.isTwin) {
          const liqA = pregnancy.afiCm.trim()
            ? `AFI ${pregnancy.afiCm.trim()} cm`
            : pregnancy.sdpCm.trim()
              ? `SDP ${pregnancy.sdpCm.trim()} cm`
              : pregnancy.liquorVolume || 'Adequate';
          const liqB = pregnancy.twinB?.afiCm?.trim()
            ? `AFI ${pregnancy.twinB.afiCm.trim()} cm`
            : pregnancy.twinB?.sdpCm?.trim()
              ? `SDP ${pregnancy.twinB.sdpCm.trim()} cm`
              : pregnancy.twinB?.liquorVolume || 'Adequate';
          baseClassic = `Amniotic fluid volume is adequate in both sacs (Twin A: ${liqA}; Twin B: ${liqB}).`;
          baseCompact = `Adequate liquor bilaterally (Twin A: ${liqA}; Twin B: ${liqB}).`;
        } else {
          const afiPart = pregnancy.afiCm.trim() ? `AFI: ${pregnancy.afiCm.trim()} cm` : '';
          const sdpPart = pregnancy.sdpCm.trim() ? `SDP: ${pregnancy.sdpCm.trim()} cm` : '';
          const meas = [afiPart, sdpPart].filter(Boolean).join(', ');
          if (meas) {
            baseClassic = `Amniotic fluid volume is ${(pregnancy.liquorVolume || 'Adequate').toLowerCase()} for gestational age (${meas}) with clear echogenicity.`;
            baseCompact = `${pregnancy.liquorVolume || 'Adequate'} amniotic fluid (${meas}).`;
          }
        }
      } else if (organ.id === 'pp_cervix') {
        const cxLen = pregnancy.cervixLengthCm?.trim() || pregnancy.cervixLengthMm?.trim();
        const cxUnit = pregnancy.cervixLengthCm?.trim() ? 'cm' : 'mm';
        if (cxLen) {
          baseClassic = `Internal cervical os is closed with cervical length measuring ${cxLen} ${cxUnit}. No gross adnexal mass detected.`;
          baseCompact = `Internal os closed (length ${cxLen} ${cxUnit}); adnexa unremarkable.`;
        }
      }
    } else if (templateId === 'postpartum' && organ.id === 'post_uterus' && effectiveState.measurement.trim()) {
      baseClassic = `Uterus is enlarged/involuting as expected for postpartum status (measuring ${effectiveState.measurement.trim()}). Homogeneous myometrium.`;
      baseCompact = `Involuting postpartum uterus (${effectiveState.measurement.trim()}); homogeneous myometrium.`;
    }

    const classicText = effectiveState.manualFindingOverride?.trim()
      ? effectiveState.manualFindingOverride.trim()
      : baseClassic;

    const compactText = baseCompact;

    const rsnaPoints = organ.rsnaPoints.map((pt, idx) => {
      if (templateId === 'pregnancy_profile' && pregnancy) {
        if (organ.id === 'pp_fetus' && idx === 0) {
          return { key: pt.label, value: classicText };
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
          ? effectiveState.measurement.trim()
            ? `${templateId === 'postpartum' ? 'Involuting' : 'Normal'} (${effectiveState.measurement.trim()})`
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
  const allPresets = getMergedPresetsForOrgan(templateId, organ, customPresets);
  const presetFindings: string[] = [];
  const impressionItems: string[] = [];
  const rsnaAbnormalPoints: Array<{ key: string; value: string }> = [];
  let suppressLiveSummary = false;

  for (const selected of effectiveState.selectedPresets) {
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

  const classicText = effectiveState.manualFindingOverride?.trim()
    ? effectiveState.manualFindingOverride.trim()
    : presetFindings.join(' ');

  const rsnaPoints =
    effectiveState.measurement.trim()
      ? [{ key: 'Measurement', value: effectiveState.measurement.trim() }, ...rsnaAbnormalPoints]
      : rsnaAbnormalPoints;

  return {
    organId: organ.id,
    label: effectiveLabel,
    isAbnormal: true,
    suppressLiveSummary,
    classicText,
    compactBullets: presetFindings,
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

  const abnormalities: string[] = [];
  let suppressLiveSummary = false;

  for (const organ of visibleOrgans) {
    const entry = renderOrganEntry(
      template.id,
      organ,
      organStates[organ.id],
      customPresets,
      pregnancy,
      { breast, softTissue }
    );
    if (entry.isAbnormal) {
      if (entry.suppressLiveSummary) suppressLiveSummary = true;
      for (const imp of entry.impressionItems) {
        const clean = imp.trim().replace(/\.$/, '');
        if (clean) abnormalities.push(clean);
      }
    }
  }

  // Include KUB PVR significance if abnormal
  if (template.kind === 'kub') {
    const pvr = calculatePvr(kubPvr);
    if (pvr.impressionLine) {
      abnormalities.push(pvr.impressionLine.replace(/\.$/, ''));
    }
  }

  // Pregnancy summary line (suppressed when non-viable / ectopic / molar / PUL / IUD / Early Twin preset is selected)
  if (template.kind === 'early_pregnancy' || template.kind === 'pregnancy_profile') {
    const isEarly = template.kind === 'early_pregnancy';

    if (suppressLiveSummary && abnormalities.length > 0) {
      const numbered = abnormalities.map((line, i) => `${i + 1}. ${line}.`);
      return {
        isNormal: false,
        lines: numbered,
        formattedText: numbered.join('\n'),
      };
    }

    let summaryLine: string;
    if (!isEarly && pregnancy.isTwin) {
      const twinRes = calculateTwinBiometry(pregnancy, scanDate);
      const chor = pregnancy.twinChorionicity ? ` (${pregnancy.twinChorionicity})` : '';
      const gaA = twinRes.twinA.finalGaFormatted !== '—' ? ` ~${twinRes.twinA.finalGaFormatted}` : '';
      const gaB = twinRes.twinB.finalGaFormatted !== '—' ? ` ~${twinRes.twinB.finalGaFormatted}` : '';
      const presA = pregnancy.presentation || 'Cephalic';
      const presB = pregnancy.twinB?.presentation || 'Breech';
      const eddPart =
        twinRes.twinA.finalEddDisplay !== '—' ? ` (EDD: ${twinRes.twinA.finalEddDisplay})` : '';
      summaryLine = `Live twin intrauterine pregnancy${chor}: Twin A${gaA} (${presA}), Twin B${gaB} (${presB})${eddPart}`;
    } else {
      const bio = calculatePregnancyBiometry(pregnancy, scanDate, isEarly);
      const fetalNum = pregnancy.fetalNumber || 'Single';
      const cardiac =
        pregnancy.cardiacActivity === 'Absent'
          ? 'non-viable (absent cardiac activity)'
          : 'live';
      const gaPart = bio.finalGaFormatted !== '—' ? ` of about ${bio.finalGaFormatted}` : '';
      const eddPart = bio.finalEddDisplay !== '—' ? ` (EDD: ${bio.finalEddDisplay})` : '';
      const presentationPart =
        !isEarly && pregnancy.presentation
          ? ` with ${pregnancy.presentation.toLowerCase()} presentation`
          : '';
      summaryLine = `${fetalNum} ${cardiac} intrauterine pregnancy${gaPart}${presentationPart}${eddPart}`;
    }

    if (abnormalities.length === 0) {
      return {
        isNormal: pregnancy.cardiacActivity !== 'Absent',
        lines: [`${summaryLine}.`],
        formattedText: `${summaryLine}.`,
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

  // Breast & Axilla: Auto-include ACR BI-RADS category in Impression
  if (template.kind === 'breast') {
    const sideLabel =
      breast?.side === 'Right Breast'
        ? 'Right Breast & Axilla'
        : breast?.side === 'Left Breast'
          ? 'Left Breast & Axilla'
          : 'Bilateral Breast & Axilla';
    const biradsLabel = breast?.birads || 'BI-RADS 1: Negative';

    if (abnormalities.length === 0) {
      const normalLine = `Normal sonographic study of ${sideLabel} (${biradsLabel}).`;
      return {
        isNormal: biradsLabel === 'BI-RADS 1: Negative',
        lines: [normalLine],
        formattedText: normalLine,
      };
    }

    const withBirads = [...abnormalities, `ACR Assessment: ${biradsLabel}`];
    const numbered = withBirads.map((item, idx) => `${idx + 1}. ${item}.`);
    return {
      isNormal: false,
      lines: numbered,
      formattedText: numbered.join('\n'),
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
    rowGapPx: 6,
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
      rowGapPx: 4,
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
      rowGapPx: 3,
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
      rowGapPx: 2,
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
    rowGapPx: 2,
    isCompacted: true,
    isOverflowing: stillOverflows,
    overflowPx: stillOverflows ? Math.round(estimatedCompactHeight - availableHeightPx) : 0,
  };
}
