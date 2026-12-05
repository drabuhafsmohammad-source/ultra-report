import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePvr,
  calculatePregnancyBiometry,
  calculateTwinBiometry,
  msdMmToGaDays,
  crlMmToGaDays,
  bpdMmToGaDays,
  flMmToGaDays,
  calculateHadlockEfw,
  calculateHadlockEfwPercentile,
  calculateExpectedGaFromPreviousScan,
  getSruViabilityWarning,
  formatGaDays,
  getEddGuidelineMargin,
} from './biometry';
import type { PregnancyBiometryData } from '../types/usg';
import { createFreshDraft, DEFAULT_SETTINGS, loadActiveDraft, todayIso } from './storage';

const basePregnancy = (overrides: Partial<PregnancyBiometryData> = {}): PregnancyBiometryData => ({
  lmp: '',
  crlMm: '',
  gsdMm: '',
  bpdMm: '',
  hcMm: '',
  acMm: '',
  flMm: '',
  fhrBpm: '146',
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
  afiCm: '12.5',
  sdpCm: '',
  cardiacActivity: 'Present',
  yolkSac: 'Visualized, normal',
  cervixLengthMm: '34',
  cervixLengthCm: '3.4',
  isTwin: false,
  twinChorionicity: 'DCDA',
  twinB: {
    bpdMm: '',
    hcMm: '',
    acMm: '',
    flMm: '',
    fhrBpm: '144',
    presentation: 'Breech',
    fetalMovements: 'Present / Active',
    liquorVolume: 'Adequate',
    afiCm: '',
    sdpCm: '',
  },
  includeAnomalyChecklist: false,
  anomalyChecklist: {
    calvarium: 'Appears normal',
    spine: 'Appears normal',
    heart: 'Appears normal',
    stomach: 'Appears normal',
    kidneys: 'Appears normal',
    bladder: 'Appears normal',
    cord: 'Appears normal',
    extremities: 'Appears normal',
  },
  ...overrides,
});

test('PVR calculator classifies insignificant, borderline, significant, and marked PVR', () => {
  const normal = calculatePvr({ preVoidMl: '320', postVoidMl: '25' });
  assert.equal(normal.category, 'normal');
  assert.equal(normal.voidedMl, 295);
  assert.equal(normal.residualPercent, 8);
  assert.equal(normal.impressionLine, null);

  const borderline = calculatePvr({ preVoidMl: '350', postVoidMl: '65' });
  assert.equal(borderline.category, 'borderline');
  assert.ok(borderline.impressionLine?.includes('65 ml'));

  const significant = calculatePvr({ preVoidMl: '340', postVoidMl: '115' });
  assert.equal(significant.category, 'significant');
  assert.equal(significant.residualPercent, 34);
  assert.ok(significant.impressionLine?.includes('Significant post-void residual urine'));

  const marked = calculatePvr({ preVoidMl: '480', postVoidMl: '240' });
  assert.equal(marked.category, 'marked');
  assert.equal(marked.residualPercent, 50);
  assert.ok(marked.impressionLine?.includes('Markedly elevated'));

  const mismatch = calculatePvr({ preVoidMl: '120', postVoidMl: '180' });
  assert.equal(mismatch.isVolumeMismatch, true);
  assert.equal(mismatch.voidedMl, null);
  assert.equal(mismatch.residualPercent, null);
  assert.ok(mismatch.findingLine.includes('verify pre-void vs post-void values'));
  assert.ok(!mismatch.findingLine.includes('% residual'));
});

test('1st Trimester CRL and MSD auto-guideline calculate accurate GA and EDD', () => {
  // CRL 23 mm ~ 9 wks 0 days (63 days)
  const crlDays = crlMmToGaDays(23);
  assert.ok(crlDays !== null && crlDays >= 61 && crlDays <= 65);

  const res = calculatePregnancyBiometry(
    basePregnancy({ crlMm: '23', eddMode: 'auto' }),
    '2026-05-01',
    true
  );
  assert.equal(res.selectedMethodLabel, 'Auto Guideline (CRL)');
  assert.equal(res.finalGaDays, crlDays);
  assert.ok(res.finalEddIso !== null);
  assert.equal(res.parameterRows.length, 1);
  assert.equal(res.parameterRows[0].label, 'CRL');

  // MSD fallback when CRL not yet visualized (MSD 14 mm -> 44 days = 6 wks 2 days)
  assert.equal(msdMmToGaDays(14), 44);
  const msdRes = calculatePregnancyBiometry(
    basePregnancy({ gsdMm: '14', crlMm: '', eddMode: 'auto' }),
    '2026-05-01',
    true
  );
  assert.equal(msdRes.selectedMethodLabel, 'Auto Guideline (MSD/GSD)');
  assert.equal(msdRes.finalGaDays, 44);
  assert.equal(msdRes.finalGaFormatted, '6 wks 2 days');
  assert.equal(msdRes.parameterRows[0].label, 'MSD/GSD');
});

test('2nd/3rd Trimester Hadlock composite, EFW in gm & kg, Only BPD, Only FL, LMP, and Manual EDD modes work', () => {
  const data = basePregnancy({
    lmp: '2025-10-01',
    bpdMm: '76',
    hcMm: '275',
    acMm: '258',
    flMm: '58',
    eddMode: 'auto',
  });

  const autoRes = calculatePregnancyBiometry(data, '2026-05-01', false);
  assert.equal(autoRes.selectedMethodLabel, 'Auto Guideline (Hadlock Composite)');
  assert.ok(autoRes.compositeGaDays !== null && autoRes.compositeGaDays > 195 && autoRes.compositeGaDays < 225);
  assert.ok(autoRes.efwGrams !== null && autoRes.efwGrams > 1200 && autoRes.efwGrams < 2200);
  assert.ok(autoRes.efwKg !== null && autoRes.efwKg > 1.2 && autoRes.efwKg < 2.2);
  assert.ok(autoRes.efwFormatted?.includes('gm (') && autoRes.efwFormatted?.includes('kg)'));

  const bpdRes = calculatePregnancyBiometry({ ...data, eddMode: 'bpd' }, '2026-05-01', false);
  assert.equal(bpdRes.finalGaDays, bpdMmToGaDays(76));
  assert.equal(bpdRes.selectedMethodLabel, 'Only BPD (Hadlock)');

  const flRes = calculatePregnancyBiometry({ ...data, eddMode: 'fl' }, '2026-05-01', false);
  assert.equal(flRes.finalGaDays, flMmToGaDays(58));
  assert.equal(flRes.selectedMethodLabel, 'Only FL (Hadlock)');

  const lmpRes = calculatePregnancyBiometry({ ...data, eddMode: 'lmp' }, '2026-05-01', false);
  assert.equal(lmpRes.selectedMethodLabel, 'LMP Based');
  assert.equal(lmpRes.finalEddIso, '2026-07-08'); // 2025-10-01 + 280 days

  const manualRes = calculatePregnancyBiometry(
    { ...data, eddMode: 'manual', manualEdd: '2026-07-15', manualGa: '30 wks 2 days' },
    '2026-05-01',
    false
  );
  assert.equal(manualRes.selectedMethodLabel, 'Manual Override');
  assert.equal(manualRes.finalEddIso, '2026-07-15');
  assert.equal(manualRes.finalGaFormatted, '30 wks 2 days');
});

test('Twin pregnancy calculator computes Twin A, Twin B, and EFW discordance percentage', () => {
  const twinData = basePregnancy({
    isTwin: true,
    fetalNumber: 'Twin',
    bpdMm: '80',
    hcMm: '292',
    acMm: '275',
    flMm: '61',
    twinB: {
      bpdMm: '76',
      hcMm: '278',
      acMm: '258',
      flMm: '58',
      fhrBpm: '142',
      presentation: 'Breech',
      fetalMovements: 'Present / Active',
      liquorVolume: 'Adequate',
      afiCm: '11.4',
      sdpCm: '4.5',
    },
  });
  const twinRes = calculateTwinBiometry(twinData, '2026-05-01');
  assert.ok(twinRes.twinA.efwGrams !== null && twinRes.twinB.efwGrams !== null);
  assert.ok(twinRes.twinA.efwGrams! > twinRes.twinB.efwGrams!);
  assert.ok(twinRes.efwDiscordancePercent !== null && twinRes.efwDiscordancePercent > 5 && twinRes.efwDiscordancePercent < 30);
});

test('formatGaDays and Hadlock EFW return clinically sensible values', () => {
  assert.equal(formatGaDays(70), '10 wks 0 days');
  assert.equal(formatGaDays(71), '10 wks 1 day');
  const efw = calculateHadlockEfw(85, 310, 300, 66);
  assert.ok(efw !== null && efw > 2100 && efw < 2900);
});

test('1st trimester supports Only GS / MSD and Only CRL EDD modes and biometryUnit cm conversion', () => {
  const msdMode = calculatePregnancyBiometry(
    basePregnancy({ gsdMm: '14', crlMm: '23', eddMode: 'msd' }),
    '2026-05-01',
    true
  );
  assert.equal(msdMode.selectedMethodLabel, 'Only MSD/GSD');
  assert.equal(msdMode.finalGaDays, msdMmToGaDays(14));

  const crlMode = calculatePregnancyBiometry(
    basePregnancy({ gsdMm: '14', crlMm: '23', eddMode: 'crl' }),
    '2026-05-01',
    true
  );
  assert.equal(crlMode.selectedMethodLabel, 'Only CRL (Robinson)');
  assert.equal(crlMode.finalGaDays, crlMmToGaDays(23));

  const earlyCm = calculatePregnancyBiometry(
    basePregnancy({ gsdMm: '1.4', crlMm: '2.3', biometryUnit: 'cm', eddMode: 'auto' }),
    '2026-05-01',
    true
  );
  assert.equal(earlyCm.finalGaDays, crlMmToGaDays(23));
  assert.equal(earlyCm.msdGaDays, msdMmToGaDays(14));
  assert.equal(earlyCm.parameterRows[0].valueDisplay, '1.4 cm');
  assert.equal(earlyCm.parameterRows[1].valueDisplay, '2.3 cm');

  const secondTrimesterMm = calculatePregnancyBiometry(
    basePregnancy({ bpdMm: '76', hcMm: '275', acMm: '258', flMm: '58', biometryUnit: 'mm' }),
    '2026-05-01',
    false
  );
  const secondTrimesterCm = calculatePregnancyBiometry(
    basePregnancy({ bpdMm: '7.6', hcMm: '27.5', acMm: '25.8', flMm: '5.8', biometryUnit: 'cm' }),
    '2026-05-01',
    false
  );
  assert.equal(secondTrimesterCm.finalGaDays, secondTrimesterMm.finalGaDays);
  assert.equal(secondTrimesterCm.efwGrams, secondTrimesterMm.efwGrams);
  assert.equal(secondTrimesterCm.parameterRows[0].valueDisplay, '7.6 cm');
});

test('Manual EDD mode auto-derives GA from manualEdd when manualGa is empty', () => {
  // Scan date 2026-05-01, EDD 2026-07-10 -> 70 days remaining -> 280 - 70 = 210 days = 30 wks 0 days
  const derived = calculatePregnancyBiometry(
    basePregnancy({ eddMode: 'manual', manualEdd: '2026-07-10', manualGa: '' }),
    '2026-05-01',
    false
  );
  assert.equal(derived.selectedMethodLabel, 'Manual Override');
  assert.equal(derived.finalEddIso, '2026-07-10');
  assert.equal(derived.finalGaDays, 210);
  assert.equal(derived.finalGaFormatted, '30 wks 0 days');
});



test('EFW formatted string includes (±10%) margin in brackets', () => {
  const res = calculatePregnancyBiometry(
    basePregnancy({ bpdMm: '76', hcMm: '275', acMm: '258', flMm: '58' }),
    '2026-05-01',
    false
  );
  assert.ok(res.efwFormatted?.endsWith('(±10%)'));
});

test('ACOG Committee Opinion No. 700 EDD dating margin scales accurately by gestational age', () => {
  assert.equal(getEddGuidelineMargin(45), '±5 days');   // 6w3d
  assert.equal(getEddGuidelineMargin(62), '±5 days');   // 8w6d
  assert.equal(getEddGuidelineMargin(63), '±1 wk');     // 9w0d
  assert.equal(getEddGuidelineMargin(111), '±1 wk');    // 15w6d
  assert.equal(getEddGuidelineMargin(112), '±10 days'); // 16w0d
  assert.equal(getEddGuidelineMargin(153), '±10 days'); // 21w6d
  assert.equal(getEddGuidelineMargin(154), '±2 wks');   // 22w0d
  assert.equal(getEddGuidelineMargin(195), '±2 wks');   // 27w6d
  assert.equal(getEddGuidelineMargin(196), '±3 wks');   // 28w0d
  assert.equal(getEddGuidelineMargin(250), '±3 wks');   // 35w5d

  // Early 1st trimester ~7w (CRL 10 mm) -> ±5 days
  const earlyRes = calculatePregnancyBiometry(basePregnancy({ crlMm: '10' }), '2026-05-01', true);
  assert.equal(earlyRes.eddMarginLabel, '±5 days');
  assert.ok(earlyRes.finalEddWithMarginDisplay.endsWith('(±5 days)'));

  // 1st trimester ~12w (CRL 55 mm) -> ±1 wk
  const twelveWkRes = calculatePregnancyBiometry(basePregnancy({ crlMm: '55' }), '2026-05-01', true);
  assert.equal(twelveWkRes.eddMarginLabel, '±1 wk');
  assert.ok(twelveWkRes.finalEddWithMarginDisplay.endsWith('(±1 wk)'));

  // 3rd trimester (~30w) -> ±3 wks
  const thirdTriRes = calculatePregnancyBiometry(
    basePregnancy({ bpdMm: '76', hcMm: '275', acMm: '258', flMm: '58' }),
    '2026-05-01',
    false
  );
  assert.equal(thirdTriRes.eddMarginLabel, '±3 wks');
  assert.ok(thirdTriRes.finalEddWithMarginDisplay.endsWith('(±3 wks)'));

  // LMP and Manual modes omit ultrasound dating error margin
  const lmpRes = calculatePregnancyBiometry(
    basePregnancy({ lmp: '2025-10-01', eddMode: 'lmp' }),
    '2026-05-01',
    false
  );
  assert.equal(lmpRes.eddMarginLabel, null);
  assert.equal(lmpRes.finalEddWithMarginDisplay, lmpRes.finalEddDisplay);

  const manualRes = calculatePregnancyBiometry(
    basePregnancy({ eddMode: 'manual', manualEdd: '2026-07-10' }),
    '2026-05-01',
    false
  );
  assert.equal(manualRes.eddMarginLabel, null);
  assert.equal(manualRes.finalEddWithMarginDisplay, manualRes.finalEddDisplay);
});

test('loadActiveDraft resets stored old report date to todayIso and clears stale manualGa', () => {
  const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const staleDraft = createFreshDraft(DEFAULT_SETTINGS, 'pregnancy_profile');
  staleDraft.patient.date = '2024-01-10';
  staleDraft.pregnancy.eddMode = 'manual';
  staleDraft.pregnancy.manualEdd = '2026-12-20';
  staleDraft.pregnancy.manualGa = '38 wks 3 days';

  const store = new Map<string, string>([
    ['sonodesk_bd_active_draft_v1', JSON.stringify(staleDraft)],
  ]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    },
  });
  try {
    const loaded = loadActiveDraft(DEFAULT_SETTINGS);
    assert.equal(loaded.patient.date, todayIso());
    assert.equal(loaded.pregnancy.manualEdd, '2026-12-20');
    assert.equal(loaded.pregnancy.manualGa, '');
  } finally {
    if (prevStorage) {
      Object.defineProperty(globalThis, 'localStorage', prevStorage);
    } else {
      delete (globalThis as Record<string, unknown>).localStorage;
    }
  }
});

test('Previous early scan calculator, Hadlock EFW percentile, and SRU safety warnings work accurately', () => {
  // 8w 2d on 2026-03-01 -> 60 days later on 2026-04-30 = 58 + 60 = 118 days = 16 wks 6 days
  const prevCalc = calculateExpectedGaFromPreviousScan({
    prevScanDate: '2026-03-01',
    prevGaWeeks: '8',
    prevGaDays: '2',
    currentScanDate: '2026-04-30',
  });
  assert.ok(prevCalc);
  assert.equal(prevCalc.expectedGaDays, 118);
  assert.equal(prevCalc.expectedGaFormatted, '16 wks 6 days');

  const bioPrev = calculatePregnancyBiometry(
    basePregnancy({
      prevScanDate: '2026-01-01',
      prevScanGaWeeks: '10',
      prevScanGaDays: '0',
      eddMode: 'prev_scan',
      bpdMm: '76',
      hcMm: '275',
      acMm: '258',
      flMm: '58',
    }),
    '2026-06-05', // 155 days later -> Expected GA = 225 days (32w 1d)
    false
  );
  assert.equal(bioPrev.selectedMethodLabel, 'Previous Early Scan');
  assert.equal(bioPrev.finalGaFormatted, '32 wks 1 day');
  assert.ok(bioPrev.growthLagDays !== null && bioPrev.growthLagDays >= 10);

  // Hadlock EFW percentile at 32w0d (224 days): ~1900g is AGA; 1250g is SGA (<10th); 2550g is LGA (>90th)
  const aga = calculateHadlockEfwPercentile(224, 1900);
  const sga = calculateHadlockEfwPercentile(224, 1250);
  const lga = calculateHadlockEfwPercentile(224, 2550);
  assert.equal(aga?.category, 'aga');
  assert.equal(sga?.category, 'sga');
  assert.equal(lga?.category, 'lga');

  // SRU viability warnings
  assert.ok(getSruViabilityWarning({ presetId: 'ab_missed', crlMm: '5.2' })?.includes('< 7 mm'));
  assert.equal(getSruViabilityWarning({ presetId: 'ab_missed', crlMm: '11' }), null);
  assert.ok(getSruViabilityWarning({ presetId: 'ab_blighted', msdMm: '18' })?.includes('< 25 mm'));
  assert.equal(getSruViabilityWarning({ presetId: 'ab_blighted', msdMm: '28' }), null);
});
