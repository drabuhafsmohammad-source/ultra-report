import type { EddMode, KubPvrData, PregnancyBiometryData } from '../types/usg';

export interface PvrCalculationResult {
  hasValues: boolean;
  preVoidMl: number | null;
  postVoidMl: number | null;
  voidedMl: number | null;
  residualPercent: number | null;
  isVolumeMismatch: boolean;
  category: 'none' | 'normal' | 'borderline' | 'significant' | 'marked';
  significanceLabel: string;
  findingLine: string;
  impressionLine: string | null;
}

/**
 * Computes Post-Void Residual (PVR) clinical significance per standard urological
 * ultrasound guidelines used in Bangladesh & international practice:
 * - < 50 ml (and < 15%): Normal / Insignificant PVR
 * - 50–99 ml (or 15–24%): Borderline / Mildly elevated PVR
 * - 100–199 ml (or >= 25%): Significant post-void residual urine
 * - >= 200 ml: Markedly elevated PVR (urinary retention risk)
 */
export function calculatePvr(data: KubPvrData): PvrCalculationResult {
  const pre = parseFloat(data.preVoidMl);
  const post = parseFloat(data.postVoidMl);
  const hasPre = !Number.isNaN(pre) && pre >= 0;
  const hasPost = !Number.isNaN(post) && post >= 0;

  if (!hasPre && !hasPost) {
    return {
      hasValues: false,
      preVoidMl: null,
      postVoidMl: null,
      voidedMl: null,
      residualPercent: null,
      isVolumeMismatch: false,
      category: 'none',
      significanceLabel: 'Enter Pre-void & Post-void volumes',
      findingLine: '',
      impressionLine: null,
    };
  }

  const preVal = hasPre ? Math.round(pre) : null;
  const postVal = hasPost ? Math.round(post) : null;
  const isVolumeMismatch = preVal !== null && postVal !== null && postVal > preVal;
  const voidedMl =
    !isVolumeMismatch && preVal !== null && postVal !== null
      ? Math.max(0, preVal - postVal)
      : null;
  const residualPercent =
    !isVolumeMismatch && preVal !== null && preVal > 0 && postVal !== null
      ? Math.round((postVal / preVal) * 100)
      : null;

  if (postVal === null) {
    return {
      hasValues: true,
      preVoidMl: preVal,
      postVoidMl: null,
      voidedMl: null,
      residualPercent: null,
      isVolumeMismatch: false,
      category: 'normal',
      significanceLabel: 'Awaiting post-void measurement',
      findingLine: `Pre-void bladder volume is approximately ${preVal} ml.`,
      impressionLine: null,
    };
  }

  let category: PvrCalculationResult['category'] = 'normal';
  let significanceLabel = 'Insignificant / Normal PVR';
  let impressionLine: string | null = null;

  if (postVal >= 200) {
    category = 'marked';
    significanceLabel = 'Markedly Elevated PVR (Retention Risk)';
    impressionLine = `Markedly elevated post-void residual urine (${postVal} ml${residualPercent !== null ? `, ${residualPercent}%` : ''}).`;
  } else if (postVal >= 100 || (residualPercent !== null && residualPercent >= 25 && postVal >= 50)) {
    category = 'significant';
    significanceLabel = 'Significant Post-Void Residual Urine';
    impressionLine = `Significant post-void residual urine (${postVal} ml${residualPercent !== null ? `, ${residualPercent}%` : ''}).`;
  } else if (postVal >= 50) {
    category = 'borderline';
    significanceLabel = 'Mildly Elevated / Borderline PVR';
    impressionLine = `Mildly elevated post-void residual urine (${postVal} ml${residualPercent !== null ? `, ${residualPercent}%` : ''}).`;
  }

  const parts: string[] = [];
  if (preVal !== null) parts.push(`Pre-void volume: ${preVal} ml`);
  parts.push(`Post-void residual (PVR) volume: ${postVal} ml`);
  if (residualPercent !== null) parts.push(`(${residualPercent}% residual)`);

  const mismatchNote = isVolumeMismatch ? ' (verify pre-void vs post-void values)' : '';
  const findingLine = `${parts.join('; ')} — ${significanceLabel}${mismatchNote}.`;

  return {
    hasValues: true,
    preVoidMl: preVal,
    postVoidMl: postVal,
    voidedMl,
    residualPercent,
    isVolumeMismatch,
    category,
    significanceLabel,
    findingLine,
    impressionLine,
  };
}

export interface ParameterGa {
  label: string;
  valueDisplay: string;
  gaDays: number;
  gaFormatted: string;
}

export interface PregnancyCalculationResult {
  lmpGaDays: number | null;
  lmpGaFormatted: string | null;
  lmpEddIso: string | null;
  lmpEddDisplay: string | null;
  msdGaDays: number | null;
  crlGaDays: number | null;
  bpdGaDays: number | null;
  hcGaDays: number | null;
  acGaDays: number | null;
  flGaDays: number | null;
  compositeGaDays: number | null;
  selectedMethodLabel: string;
  finalGaDays: number | null;
  finalGaFormatted: string;
  finalEddIso: string | null;
  finalEddDisplay: string;
  eddMarginLabel: string | null;
  finalEddWithMarginDisplay: string;
  efwGrams: number | null;
  efwKg: number | null;
  efwFormatted: string | null;
  parameterRows: ParameterGa[];
  usedMode: EddMode;
}

export interface TwinBiometryResult {
  twinA: PregnancyCalculationResult;
  twinB: PregnancyCalculationResult;
  efwDiscordancePercent: number | null;
}

export function formatGaDays(totalDays: number): string {
  const clamped = Math.max(0, Math.round(totalDays));
  const weeks = Math.floor(clamped / 7);
  const days = clamped % 7;
  return `${weeks} wks ${days} ${days === 1 ? 'day' : 'days'}`;
}

/**
 * Ultrasound dating variability / confidence margin around EDD per
 * ACOG Committee Opinion No. 700 ("Methods for Estimating the Due Date").
 */
export function getEddGuidelineMargin(gaDays: number | null): string | null {
  if (gaDays === null || !Number.isFinite(gaDays) || gaDays < 0) return null;
  if (gaDays < 63) return '±5 days';      // < 9w0d
  if (gaDays <= 111) return '±1 wk';      // 9w0d - 15w6d (±7 days)
  if (gaDays <= 153) return '±10 days';   // 16w0d - 21w6d
  if (gaDays <= 195) return '±2 wks';     // 22w0d - 27w6d (±14 days)
  return '±3 wks';                        // >= 28w0d (±21 days)
}

export function addDaysIso(isoDate: string, days: number): string | null {
  const parsed = parseIsoDateUtc(isoDate);
  if (!parsed) return null;
  const next = new Date(parsed.getTime() + Math.round(days) * 86400000);
  return next.toISOString().slice(0, 10);
}

export function diffDaysIso(fromIso: string, toIso: string): number | null {
  const a = parseIsoDateUtc(fromIso);
  const b = parseIsoDateUtc(toIso);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function parseIsoDateUtc(isoDate: string): Date | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDisplayDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const dt = parseIsoDateUtc(isoDate);
  if (!dt) return isoDate;
  const day = String(dt.getUTCDate()).padStart(2, '0');
  const month = MONTHS[dt.getUTCMonth()];
  const year = dt.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

/** Mean Sac Diameter (MSD, mm) -> GA in days (valid ~2–60 mm, standard GA = MSD + 30 days) */
export function msdMmToGaDays(msdMm: number): number | null {
  if (Number.isNaN(msdMm) || msdMm < 2 || msdMm > 65) return null;
  return Math.round(msdMm + 30);
}

/** Robinson & Fleming CRL (mm) -> GA in days (valid ~2–100 mm) */
export function crlMmToGaDays(crlMm: number): number | null {
  if (Number.isNaN(crlMm) || crlMm <= 0 || crlMm > 120) return null;
  const days = 8.052 * Math.sqrt(crlMm * 1.037) + 23.73;
  return Math.round(days);
}

/** Hadlock BPD (mm) -> GA in days */
export function bpdMmToGaDays(bpdMm: number): number | null {
  if (Number.isNaN(bpdMm) || bpdMm < 15 || bpdMm > 110) return null;
  const cm = bpdMm / 10;
  const weeks = 9.54 + 1.482 * cm + 0.1676 * cm * cm;
  return Math.round(weeks * 7);
}

/** Hadlock HC (mm) -> GA in days */
export function hcMmToGaDays(hcMm: number): number | null {
  if (Number.isNaN(hcMm) || hcMm < 60 || hcMm > 380) return null;
  const cm = hcMm / 10;
  const weeks = 8.96 + 0.54 * cm + 0.0003 * cm * cm * cm;
  return Math.round(weeks * 7);
}

/** Hadlock AC (mm) -> GA in days */
export function acMmToGaDays(acMm: number): number | null {
  if (Number.isNaN(acMm) || acMm < 50 || acMm > 420) return null;
  const cm = acMm / 10;
  const weeks = 8.14 + 0.753 * cm + 0.0036 * cm * cm;
  return Math.round(weeks * 7);
}

/** Hadlock FL (mm) -> GA in days */
export function flMmToGaDays(flMm: number): number | null {
  if (Number.isNaN(flMm) || flMm < 10 || flMm > 90) return null;
  const cm = flMm / 10;
  const weeks = 10.35 + 2.46 * cm + 0.17 * cm * cm;
  return Math.round(weeks * 7);
}

/** Hadlock EFW (grams) using BPD, HC, AC, FL in mm */
export function calculateHadlockEfw(
  bpdMm: number | null,
  hcMm: number | null,
  acMm: number | null,
  flMm: number | null
): number | null {
  if (acMm && flMm && bpdMm && hcMm) {
    const bpd = bpdMm / 10;
    const hc = hcMm / 10;
    const ac = acMm / 10;
    const fl = flMm / 10;
    const log10Efw =
      1.3596 +
      0.0064 * hc +
      0.0424 * ac +
      0.174 * fl +
      0.00061 * bpd * ac -
      0.00386 * ac * fl;
    return Math.round(Math.pow(10, log10Efw));
  }
  // Hadlock 3-parameter (HC, AC, FL) fallback
  if (hcMm && acMm && flMm) {
    const hc = hcMm / 10;
    const ac = acMm / 10;
    const fl = flMm / 10;
    const log10Efw =
      1.326 - 0.00326 * ac * fl + 0.0107 * hc + 0.0438 * ac + 0.158 * fl;
    return Math.round(Math.pow(10, log10Efw));
  }
  // Hadlock 2-parameter (AC, FL) fallback
  if (acMm && flMm) {
    const ac = acMm / 10;
    const fl = flMm / 10;
    const log10Efw = 1.304 + 0.05281 * ac + 0.1938 * fl - 0.004 * ac * fl;
    return Math.round(Math.pow(10, log10Efw));
  }
  return null;
}

export function calculatePregnancyBiometry(
  data: PregnancyBiometryData,
  scanDateIso: string,
  isFirstTrimester: boolean
): PregnancyCalculationResult {
  const bioUnit: 'mm' | 'cm' = data.biometryUnit === 'cm' ? 'cm' : 'mm';
  const scale = bioUnit === 'cm' ? 10 : 1;

  const msdRaw = parseFloat(data.gsdMm);
  const crlRaw = parseFloat(data.crlMm);
  const bpdRaw = parseFloat(data.bpdMm);
  const hcRaw = parseFloat(data.hcMm);
  const acRaw = parseFloat(data.acMm);
  const flRaw = parseFloat(data.flMm);

  const msdNum = msdRaw * scale;
  const crlNum = crlRaw * scale;
  const bpdNum = bpdRaw * scale;
  const hcNum = hcRaw * scale;
  const acNum = acRaw * scale;
  const flNum = flRaw * scale;

  const msdGaDays = msdMmToGaDays(msdNum);
  const crlGaDays = crlMmToGaDays(crlNum);
  const bpdGaDays = bpdMmToGaDays(bpdNum);
  const hcGaDays = hcMmToGaDays(hcNum);
  const acGaDays = acMmToGaDays(acNum);
  const flGaDays = flMmToGaDays(flNum);

  const lmpDiff = data.lmp ? diffDaysIso(data.lmp, scanDateIso) : null;
  const lmpGaDays = lmpDiff !== null && lmpDiff >= 0 && lmpDiff <= 310 ? lmpDiff : null;
  const lmpEddIso = data.lmp ? addDaysIso(data.lmp, 280) : null;

  const secondThirdVals = [bpdGaDays, hcGaDays, acGaDays, flGaDays].filter(
    (v): v is number => v !== null
  );
  const compositeGaDays =
    secondThirdVals.length > 0
      ? Math.round(secondThirdVals.reduce((acc, v) => acc + v, 0) / secondThirdVals.length)
      : null;

  const parameterRows: ParameterGa[] = [];
  if (msdGaDays !== null) {
    parameterRows.push({
      label: 'MSD',
      valueDisplay: `${msdRaw} ${bioUnit}`,
      gaDays: msdGaDays,
      gaFormatted: formatGaDays(msdGaDays),
    });
  }
  if (crlGaDays !== null) {
    parameterRows.push({
      label: 'CRL',
      valueDisplay: `${crlRaw} ${bioUnit}`,
      gaDays: crlGaDays,
      gaFormatted: formatGaDays(crlGaDays),
    });
  }
  if (bpdGaDays !== null) {
    parameterRows.push({
      label: 'BPD',
      valueDisplay: `${bpdRaw} ${bioUnit}`,
      gaDays: bpdGaDays,
      gaFormatted: formatGaDays(bpdGaDays),
    });
  }
  if (hcGaDays !== null) {
    parameterRows.push({
      label: 'HC',
      valueDisplay: `${hcRaw} ${bioUnit}`,
      gaDays: hcGaDays,
      gaFormatted: formatGaDays(hcGaDays),
    });
  }
  if (acGaDays !== null) {
    parameterRows.push({
      label: 'AC',
      valueDisplay: `${acRaw} ${bioUnit}`,
      gaDays: acGaDays,
      gaFormatted: formatGaDays(acGaDays),
    });
  }
  if (flGaDays !== null) {
    parameterRows.push({
      label: 'FL',
      valueDisplay: `${flRaw} ${bioUnit}`,
      gaDays: flGaDays,
      gaFormatted: formatGaDays(flGaDays),
    });
  }

  let finalGaDays: number | null = null;
  let finalEddIso: string | null = null;
  let selectedMethodLabel = 'Auto Guideline';

  const eddFromGa = (gaDays: number | null): string | null => {
    if (gaDays === null) return null;
    return addDaysIso(scanDateIso, 280 - gaDays);
  };

  if (data.eddMode === 'manual') {
    selectedMethodLabel = 'Manual Override';
    const manualDiff = data.manualEdd ? diffDaysIso(scanDateIso, data.manualEdd) : null;
    const eddDerivedGaDays =
      manualDiff !== null && 280 - manualDiff >= 0 && 280 - manualDiff <= 310
        ? 280 - manualDiff
        : null;
    finalGaDays = eddDerivedGaDays ?? compositeGaDays ?? crlGaDays ?? msdGaDays ?? lmpGaDays;
    finalEddIso = data.manualEdd || eddFromGa(finalGaDays);
  } else if (data.eddMode === 'lmp') {
    selectedMethodLabel = 'LMP Based';
    finalGaDays = lmpGaDays;
    finalEddIso = lmpEddIso;
  } else if (data.eddMode === 'msd') {
    selectedMethodLabel = 'Only GS / MSD';
    finalGaDays = msdGaDays;
    finalEddIso = eddFromGa(msdGaDays);
  } else if (data.eddMode === 'crl') {
    selectedMethodLabel = 'Only CRL (Robinson)';
    finalGaDays = crlGaDays;
    finalEddIso = eddFromGa(crlGaDays);
  } else if (data.eddMode === 'bpd') {
    selectedMethodLabel = 'Only BPD (Hadlock)';
    finalGaDays = bpdGaDays;
    finalEddIso = eddFromGa(bpdGaDays);
  } else if (data.eddMode === 'fl') {
    selectedMethodLabel = 'Only FL (Hadlock)';
    finalGaDays = flGaDays;
    finalEddIso = eddFromGa(flGaDays);
  } else {
    // Auto Guideline: CRL (or MSD) in 1st trimester; Hadlock Composite in 2nd/3rd trimester; fallback to LMP
    if (isFirstTrimester) {
      if (crlGaDays !== null) {
        selectedMethodLabel = 'Auto Guideline (CRL)';
        finalGaDays = crlGaDays;
        finalEddIso = eddFromGa(crlGaDays);
      } else if (msdGaDays !== null) {
        selectedMethodLabel = 'Auto Guideline (MSD)';
        finalGaDays = msdGaDays;
        finalEddIso = eddFromGa(msdGaDays);
      } else if (lmpGaDays !== null) {
        selectedMethodLabel = 'Auto Guideline (LMP Fallback)';
        finalGaDays = lmpGaDays;
        finalEddIso = lmpEddIso;
      }
    } else {
      if (compositeGaDays !== null) {
        selectedMethodLabel = 'Auto Guideline (Hadlock Composite)';
        finalGaDays = compositeGaDays;
        finalEddIso = eddFromGa(compositeGaDays);
      } else if (crlGaDays !== null) {
        selectedMethodLabel = 'Auto Guideline (CRL)';
        finalGaDays = crlGaDays;
        finalEddIso = eddFromGa(crlGaDays);
      } else if (lmpGaDays !== null) {
        selectedMethodLabel = 'Auto Guideline (LMP Fallback)';
        finalGaDays = lmpGaDays;
        finalEddIso = lmpEddIso;
      }
    }
  }

  const efwGrams = !isFirstTrimester
    ? calculateHadlockEfw(
        bpdGaDays !== null ? bpdNum : null,
        hcGaDays !== null ? hcNum : null,
        acGaDays !== null ? acNum : null,
        flGaDays !== null ? flNum : null
      )
    : null;

  const efwKg = efwGrams !== null ? Number((efwGrams / 1000).toFixed(2)) : null;

  const efwFormatted =
    efwGrams !== null && efwKg !== null
      ? `${efwGrams} gm (${efwKg.toFixed(2)} kg) (±10%)`
      : null;

  const finalGaFormatted =
    data.eddMode === 'manual' && data.manualGa.trim()
      ? data.manualGa.trim()
      : finalGaDays !== null
        ? formatGaDays(finalGaDays)
        : '—';

  const finalEddDisplay = finalEddIso ? formatDisplayDate(finalEddIso) : '—';
  const isUltrasoundDated =
    finalEddIso !== null &&
    finalGaDays !== null &&
    data.eddMode !== 'lmp' &&
    data.eddMode !== 'manual' &&
    selectedMethodLabel !== 'Auto Guideline (LMP Fallback)';
  const eddMarginLabel = isUltrasoundDated ? getEddGuidelineMargin(finalGaDays) : null;
  const finalEddWithMarginDisplay = finalEddIso
    ? eddMarginLabel
      ? `${finalEddDisplay} (${eddMarginLabel})`
      : finalEddDisplay
    : '—';

  return {
    lmpGaDays,
    lmpGaFormatted: lmpGaDays !== null ? formatGaDays(lmpGaDays) : null,
    lmpEddIso,
    lmpEddDisplay: lmpEddIso ? formatDisplayDate(lmpEddIso) : null,
    msdGaDays,
    crlGaDays,
    bpdGaDays,
    hcGaDays,
    acGaDays,
    flGaDays,
    compositeGaDays,
    selectedMethodLabel,
    finalGaDays,
    finalGaFormatted,
    finalEddIso,
    finalEddDisplay,
    eddMarginLabel,
    finalEddWithMarginDisplay,
    efwGrams,
    efwKg,
    efwFormatted,
    parameterRows,
    usedMode: data.eddMode,
  };
}

export function calculateTwinBiometry(
  data: PregnancyBiometryData,
  scanDateIso: string
): TwinBiometryResult {
  const twinA = calculatePregnancyBiometry(data, scanDateIso, false);
  const twinBData: PregnancyBiometryData = {
    ...data,
    bpdMm: data.twinB?.bpdMm ?? '',
    hcMm: data.twinB?.hcMm ?? '',
    acMm: data.twinB?.acMm ?? '',
    flMm: data.twinB?.flMm ?? '',
    fhrBpm: data.twinB?.fhrBpm ?? '',
    presentation: data.twinB?.presentation ?? 'Cephalic',
    afiCm: data.twinB?.afiCm ?? '',
    sdpCm: data.twinB?.sdpCm ?? '',
    crlMm: '',
    gsdMm: '',
  };
  const twinB = calculatePregnancyBiometry(twinBData, scanDateIso, false);

  let efwDiscordancePercent: number | null = null;
  if (twinA.efwGrams && twinB.efwGrams) {
    const larger = Math.max(twinA.efwGrams, twinB.efwGrams);
    const smaller = Math.min(twinA.efwGrams, twinB.efwGrams);
    if (larger > 0) {
      efwDiscordancePercent = Math.round(((larger - smaller) / larger) * 100);
    }
  }

  return { twinA, twinB, efwDiscordancePercent };
}
