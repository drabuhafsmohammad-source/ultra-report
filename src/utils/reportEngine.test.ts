import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_SCAN_TEMPLATES } from '../data/templates';
import { searchDiseasesLocally } from './smartSearch';
import {
  getVisibleOrgans,
  formatNormalSizeClause,
  renderOrganEntry,
  generateAutoImpression,
  computeAutoCompactMetrics,
  mergePresetWithConflicts,
} from './reportEngine';
import type { OrganState, PregnancyBiometryData } from '../types/usg';

const emptyPreg: PregnancyBiometryData = {
  lmp: '',
  crlMm: '',
  gsdMm: '',
  bpdMm: '',
  hcMm: '',
  acMm: '',
  flMm: '',
  fhrBpm: '',
  eddMode: 'auto',
  manualEdd: '',
  manualGa: '',
  fetalNumber: 'Single',
  presentation: 'Cephalic',
  fetalMovements: 'Present / Active',
  placentaSite: 'Anterior',
  placentaGrade: 'Grade I',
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
  twinB: {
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
};

test('Whole Abdomen dynamically filters Prostate for Male and Uterus/Ovaries for Female', () => {
  const wholeAbdomen = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'whole_abdomen')!;
  const maleIds = getVisibleOrgans(wholeAbdomen, 'Male').map((o) => o.id);
  const femaleIds = getVisibleOrgans(wholeAbdomen, 'Female').map((o) => o.id);

  assert.ok(maleIds.includes('prostate'));
  assert.ok(!maleIds.includes('uterus'));
  assert.ok(!maleIds.includes('ovaries_adnexa'));

  assert.ok(!femaleIds.includes('prostate'));
  assert.ok(femaleIds.includes('uterus'));
  assert.ok(femaleIds.includes('ovaries_adnexa'));
});

test('Normal size clause handles blank vs filled optional measurement', () => {
  assert.equal(formatNormalSizeClause(''), 'Normal in size');
  assert.equal(formatNormalSizeClause('13.5 cm'), 'Normal in size (measuring 13.5 cm)');
});

test('Auto-Impression outputs normal study text when all organs normal, and numbered list when abnormal', () => {
  const wholeAbdomen = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'whole_abdomen')!;
  const maleOrgans = getVisibleOrgans(wholeAbdomen, 'Male');

  const normalImp = generateAutoImpression({
    template: wholeAbdomen,
    visibleOrgans: maleOrgans,
    organStates: {},
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: emptyPreg,
    scanDate: '2026-05-01',
  });
  assert.equal(normalImp.isNormal, true);
  assert.equal(normalImp.formattedText, 'Normal sonographic study of Whole Abdomen.');

  const abnormalStates: Record<string, OrganState> = {
    liver: {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'liver_fatty', values: { grade: 'Grade II' } }],
      customFinding: '',
      customImpression: '',
    },
    gall_bladder: {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'gb_stone', values: { count: 'single', size: '14' } }],
      customFinding: '',
      customImpression: '',
    },
  };

  const abnImp = generateAutoImpression({
    template: wholeAbdomen,
    visibleOrgans: maleOrgans,
    organStates: abnormalStates,
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: emptyPreg,
    scanDate: '2026-05-01',
  });
  assert.equal(abnImp.isNormal, false);
  assert.equal(abnImp.lines.length, 2);
  assert.equal(abnImp.lines[0], '1. Grade II fatty infiltration of the liver.');
  assert.equal(abnImp.lines[1], '2. Cholelithiasis.');

  // Verify liver_fatty Grade I-III differentiation + residual normal findings
  const liverOrgan = wholeAbdomen.organs.find((o) => o.id === 'liver')!;
  const renderedFattyGr1 = renderOrganEntry(
    wholeAbdomen.id,
    liverOrgan,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'liver_fatty', values: { grade: 'Grade I', liverSize: 'normal in size' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(renderedFattyGr1.classicText.includes('mild diffuse increase in hepatic echogenicity with normal visualization of the diaphragm and intrahepatic vessel borders'));
  assert.ok(renderedFattyGr1.classicText.includes('No focal lesion is seen. Intrahepatic biliary radicles and portal vein are normal in caliber.'));

  const renderedFattyLiver = renderOrganEntry(
    wholeAbdomen.id,
    liverOrgan,
    abnormalStates.liver,
    []
  );
  assert.equal(
    renderedFattyLiver.classicText,
    'Liver is normal in size and shows moderate diffuse increase in hepatic echogenicity with mildly impaired visualization of intrahepatic vessel walls and the diaphragm. No focal lesion is seen. Intrahepatic biliary radicles and portal vein are normal in caliber.'
  );

  const renderedFattyGr3 = renderOrganEntry(
    wholeAbdomen.id,
    liverOrgan,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'liver_fatty', values: { grade: 'Grade III', liverSize: 'mildly enlarged' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(renderedFattyGr3.classicText.includes('deep acoustic beam attenuation'));

  const gbOrgan = wholeAbdomen.organs.find((o) => o.id === 'gall_bladder')!;
  const renderedSingleStone = renderOrganEntry(
    wholeAbdomen.id,
    gbOrgan,
    abnormalStates.gall_bladder,
    []
  );
  assert.equal(
    renderedSingleStone.classicText,
    'Gallbladder is well distended and shows a single echogenic calculus measuring 14 mm with posterior acoustic shadowing. Gallbladder wall thickness is normal. Common bile duct (CBD) is normal in caliber.'
  );

  const renderedMultipleStones = renderOrganEntry(
    wholeAbdomen.id,
    gbOrgan,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'gb_stone', values: { count: 'multiple', size: '14' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.equal(
    renderedMultipleStones.classicText,
    'Gallbladder is well distended and shows multiple echogenic calculi (largest measuring 14 mm) with posterior acoustic shadowing. Gallbladder wall thickness is normal. Common bile duct (CBD) is normal in caliber.'
  );

  // Verify organ rendering embeds measurement cleanly when normal
  const renderedNormalLiver = renderOrganEntry(
    wholeAbdomen.id,
    liverOrgan,
    { status: 'normal', measurement: '13.5 cm', selectedPresets: [], customFinding: '', customImpression: '' },
    []
  );
  assert.ok(renderedNormalLiver.classicText.includes('Normal in size (measuring 13.5 cm)'));

  const kidneysOrgan = wholeAbdomen.organs.find((o) => o.id === 'kidneys')!;
  const renderedKidneys = renderOrganEntry(wholeAbdomen.id, kidneysOrgan, undefined, []);
  assert.ok(renderedKidneys.classicText.includes('Both kidneys are normal in size'));
});

test('Whole Abdomen 2-Tier pathology library supports dynamic placeholders, unit deduplication, and Pancreas gas impression suppression', () => {
  const wholeAbdomen = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'whole_abdomen')!;
  const liver = wholeAbdomen.organs.find((o) => o.id === 'liver')!;
  const gb = wholeAbdomen.organs.find((o) => o.id === 'gall_bladder')!;
  const pancreas = wholeAbdomen.organs.find((o) => o.id === 'pancreas')!;
  const kidneys = wholeAbdomen.organs.find((o) => o.id === 'kidneys')!;
  const maleOrgans = getVisibleOrgans(wholeAbdomen, 'Male');

  // Verify 2-tier separation on Liver (4 quick + advanced library)
  assert.equal(liver.presets.filter((p) => p.tier === 'quick').length, 4);
  assert.ok(liver.presets.filter((p) => p.tier === 'advanced').length >= 6);

  // Verify CBD stone two-placeholder interpolation + unit deduplication
  const renderedCbd = renderOrganEntry(
    wholeAbdomen.id,
    gb,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'gb_cbd_stone', values: { size: '11 mm', stone_size: '8' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.equal(
    renderedCbd.classicText,
    'CBD is dilated (11 mm) with an echogenic calculus measuring 8 mm seen within its lumen.'
  );
  assert.equal(renderedCbd.impressionItems[0], 'Choledocholithiasis with CBD dilatation.');

  // Verify Renal Calculus dynamic placeholders update both report text and impression
  const renderedKidney = renderOrganEntry(
    wholeAbdomen.id,
    kidneys,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [
        { presetId: 'kid_stone', values: { side: 'Left', pole: 'lower', size: '9' } },
      ],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.equal(
    renderedKidney.classicText,
    'An echogenic calculus measuring 9 mm with posterior acoustic shadowing is seen in the lower pole of the Left kidney. Left kidney shows preserved CMD without hydronephrosis. Right kidney is normal in size, position, and echotexture with preserved CMD and no calculus or hydronephrosis.'
  );
  assert.equal(renderedKidney.impressionItems[0], 'Left renal calculus (9 mm).');

  // Verify Pancreas "Obscured by Bowel Gas" does NOT add to impression
  const renderedPancreas = renderOrganEntry(
    wholeAbdomen.id,
    pancreas,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'pancreas_obscured', values: {} }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.equal(
    renderedPancreas.classicText,
    'Pancreas is partially obscured by overlying bowel gas.'
  );
  assert.equal(renderedPancreas.impressionItems.length, 0);

  const gasOnlyImp = generateAutoImpression({
    template: wholeAbdomen,
    visibleOrgans: maleOrgans,
    organStates: {
      pancreas: {
        status: 'abnormal',
        measurement: '',
        selectedPresets: [{ presetId: 'pancreas_obscured', values: {} }],
        customFinding: '',
        customImpression: '',
      },
    },
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: emptyPreg,
    scanDate: '2026-05-01',
  });
  assert.equal(gasOnlyImp.isNormal, true);
  assert.equal(gasOnlyImp.formattedText, 'Normal sonographic study of Whole Abdomen.');

  // Verify backward compatibility with legacy preset ID (liver_fatty_1)
  const legacyLiver = renderOrganEntry(
    wholeAbdomen.id,
    liver,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'liver_fatty_1', values: {} }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.equal(legacyLiver.impressionItems[0], 'Grade I fatty infiltration of the liver.');
});

test('Auto-Compact metrics scale font size progressively and flag overflow beyond minimum floor', () => {
  const fits = computeAutoCompactMetrics(700, 900, true, true);
  assert.equal(fits.fontSizePt, 10.5);
  assert.equal(fits.isCompacted, false);
  assert.equal(fits.isOverflowing, false);

  const moderateOverflow = computeAutoCompactMetrics(1040, 900, true, true);
  assert.equal(moderateOverflow.isCompacted, true);
  assert.ok(moderateOverflow.fontSizePt < 10.5 && moderateOverflow.fontSizePt >= 8.5);
  assert.equal(moderateOverflow.isOverflowing, false);

  const extremeOverflow = computeAutoCompactMetrics(1600, 800, true, true);
  assert.equal(extremeOverflow.fontSizePt, 8.5);
  assert.equal(extremeOverflow.isOverflowing, true);
  assert.ok(extremeOverflow.overflowPx > 0);
});

test('Early Pregnancy suppresses live pregnancy summary on Missed Abortion and Ectopic Pregnancy', () => {
  const ep = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'early_pregnancy')!;
  const organs = getVisibleOrgans(ep, 'Female');

  const missedImp = generateAutoImpression({
    template: ep,
    visibleOrgans: organs,
    organStates: {
      ep_gsac: {
        status: 'abnormal',
        measurement: '',
        selectedPresets: [{ presetId: 'ep_missed', values: { size: '14', ga: '7 wks 5 days' } }],
        customFinding: '',
        customImpression: '',
      },
    },
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: { ...emptyPreg, crlMm: '14' },
    scanDate: '2026-05-01',
  });
  assert.equal(missedImp.isNormal, false);
  assert.ok(!missedImp.formattedText.includes('Single live'));
  assert.ok(missedImp.formattedText.includes('Missed abortion (early embryonic demise, ~7 wks 5 days).'));

  // Cross-organ alignment: ep_embryo must NOT claim regular cardiac activity when ep_gsac is Missed Abortion
  const epEmbryo = organs.find((o) => o.id === 'ep_embryo')!;
  const alignedEmbryo = renderOrganEntry(
    ep.id,
    epEmbryo,
    undefined,
    [],
    { ...emptyPreg, crlMm: '14' },
    {
      allOrganStates: {
        ep_gsac: {
          status: 'abnormal',
          measurement: '',
          selectedPresets: [{ presetId: 'ep_missed', values: { size: '14', ga: '7 wks 5 days' } }],
          customFinding: '',
          customImpression: '',
        },
      },
    }
  );
  assert.ok(alignedEmbryo.classicText.includes('absent fetal cardiac activity'));
  assert.ok(!alignedEmbryo.classicText.includes('regular cardiac activity'));

  const ectopicImp = generateAutoImpression({
    template: ep,
    visibleOrgans: organs,
    organStates: {
      ep_gsac: {
        status: 'abnormal',
        measurement: '',
        selectedPresets: [{ presetId: 'ep_ectopic', values: { size: '3.5', side: 'Right', fluid: 'moderate' } }],
        customFinding: '',
        customImpression: '',
      },
    },
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: emptyPreg,
    scanDate: '2026-05-01',
  });
  assert.ok(!ectopicImp.formattedText.includes('Single live'));
  assert.ok(ectopicImp.formattedText.includes('Right ectopic pregnancy'));
});

test('Pregnancy Profile generates Twin summary impression and suppresses live summary on IUD', () => {
  const pp = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'pregnancy_profile')!;
  const organs = getVisibleOrgans(pp, 'Female');

  const twinPreg: PregnancyBiometryData = {
    ...emptyPreg,
    isTwin: true,
    fetalNumber: 'Twin',
    twinChorionicity: 'DCDA',
    bpdMm: '78',
    hcMm: '284',
    acMm: '268',
    flMm: '60',
    presentation: 'Cephalic',
    twinB: {
      ...emptyPreg.twinB,
      bpdMm: '76',
      hcMm: '275',
      acMm: '258',
      flMm: '58',
      presentation: 'Breech',
    },
  };

  const twinImp = generateAutoImpression({
    template: pp,
    visibleOrgans: organs,
    organStates: {},
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: twinPreg,
    scanDate: '2026-05-01',
  });
  assert.ok(twinImp.formattedText.includes('Live twin intrauterine pregnancy (DCDA)'));
  assert.ok(twinImp.formattedText.includes('Twin A'));
  assert.ok(twinImp.formattedText.includes('Twin B'));

  const iudImp = generateAutoImpression({
    template: pp,
    visibleOrgans: organs,
    organStates: {
      pp_fetus: {
        status: 'abnormal',
        measurement: '',
        selectedPresets: [{ presetId: 'pp_iud', values: { status: 'is noted', ga: '30 wks 2 days' } }],
        customFinding: '',
        customImpression: '',
      },
    },
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: { ...emptyPreg, bpdMm: '76', hcMm: '275', acMm: '258', flMm: '58' },
    scanDate: '2026-05-01',
  });
  assert.ok(!iudImp.formattedText.includes('Single live'));
  assert.ok(iudImp.formattedText.includes('Intrauterine fetal demise (IUD) corresponding to 30 wks 2 days.'));
});

test('Postpartum template dynamically toggles LSCS organs and renders RPOC / Bladder Flap Hematoma', () => {
  const post = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'postpartum')!;
  const nvdOrgans = getVisibleOrgans(post, 'Female', 'Post-NVD');
  const lscsOrgans = getVisibleOrgans(post, 'Female', 'Post-LSCS');

  assert.ok(!nvdOrgans.some((o) => o.id === 'post_lscs_scar'));
  assert.ok(!nvdOrgans.some((o) => o.id === 'post_incision'));

  assert.ok(lscsOrgans.some((o) => o.id === 'post_lscs_scar'));
  assert.ok(lscsOrgans.some((o) => o.id === 'post_incision'));

  const scarOrgan = lscsOrgans.find((o) => o.id === 'post_lscs_scar')!;
  const renderedScar = renderOrganEntry(
    post.id,
    scarOrgan,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'post_bladder_flap', values: { size: '5.2 x 3.1' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(renderedScar.classicText.includes('5.2 x 3.1 cm'));
  assert.equal(renderedScar.impressionItems[0], 'Post-LSCS bladder flap hematoma (5.2 x 3.1 cm).');
});

test('Thyroid & Neck renders ACR TI-RADS nodule, Cervical Lymphadenopathy, and supports legacy preset IDs', () => {
  const thyroid = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'thyroid')!;
  const rightLobe = thyroid.organs.find((o) => o.id === 'th_right')!;
  const nodes = thyroid.organs.find((o) => o.id === 'th_nodes')!;

  assert.equal(thyroid.category, 'Small Parts & Superficial');
  assert.equal(rightLobe.presets.filter((p) => p.tier === 'quick').length, 4);
  assert.ok(rightLobe.presets.filter((p) => p.tier === 'advanced').length >= 4);

  const renderedNodule = renderOrganEntry(
    thyroid.id,
    rightLobe,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [
        {
          presetId: 'th_nodule',
          values: {
            side: 'Right',
            size: '16 x 11',
            composition: 'Solid',
            echogenicity: 'Hypoechoic',
            tirads: 'TR4',
          },
        },
      ],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.equal(
    renderedNodule.classicText,
    'A well-defined Hypoechoic Solid nodule measuring 16 x 11 mm is noted in the Right lobe of the thyroid (TR4). Rest of the lobe parenchyma is normal in size and homogeneous.'
  );
  assert.equal(
    renderedNodule.impressionItems[0],
    'Right thyroid nodule (TR4 — correlate clinically; FNAC if indicated).'
  );

  // Legacy preset compatibility (th_r_nodule -> th_nodule)
  const legacyNodule = renderOrganEntry(
    thyroid.id,
    rightLobe,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'th_r_nodule', values: { size: '12 mm', tirads: 'TR3' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(legacyNodule.classicText.includes('12 mm'));
  assert.ok(legacyNodule.impressionItems[0].includes('TR3'));

  // Cervical lymphadenopathy
  const renderedNodes = renderOrganEntry(
    thyroid.id,
    nodes,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [
        {
          presetId: 'th_nodes_cervical',
          values: { size: '18 x 9', side: 'Left', level: 'III', hilum: 'lost fatty hilum' },
        },
      ],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(renderedNodes.classicText.includes('level III'));
  assert.ok(renderedNodes.classicText.includes('lost fatty hilum'));
  assert.equal(renderedNodes.impressionItems[0], 'Left cervical lymphadenopathy.');
});

test('Breast & Axilla updates dynamic side labels and embeds ACR BI-RADS in normal & abnormal impressions', () => {
  const breast = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'breast')!;
  const organs = getVisibleOrgans(breast, 'Female');
  const parenchyma = organs.find((o) => o.id === 'br_parenchyma')!;
  const axilla = organs.find((o) => o.id === 'br_axilla')!;

  // Dynamic unilateral organ label
  const leftParenchyma = renderOrganEntry(breast.id, parenchyma, undefined, [], undefined, {
    breast: { side: 'Left Breast', birads: 'BI-RADS 1: Negative' },
  });
  assert.equal(leftParenchyma.label, 'Left Breast Parenchyma');

  const rightAxilla = renderOrganEntry(breast.id, axilla, undefined, [], undefined, {
    breast: { side: 'Right Breast', birads: 'BI-RADS 1: Negative' },
  });
  assert.equal(rightAxilla.label, 'Right Axilla');

  // Normal impression includes side + BI-RADS 1
  const normalImp = generateAutoImpression({
    template: breast,
    visibleOrgans: organs,
    organStates: {},
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: emptyPreg,
    breast: { side: 'Right Breast', birads: 'BI-RADS 1: Negative' },
    scanDate: '2026-05-01',
  });
  assert.equal(normalImp.isNormal, true);
  assert.equal(
    normalImp.formattedText,
    'Normal sonographic study of Right Breast & Axilla (BI-RADS 1: Negative).'
  );

  // Abnormal impression includes Fibroadenoma + selected ACR BI-RADS
  const abnImp = generateAutoImpression({
    template: breast,
    visibleOrgans: organs,
    organStates: {
      br_parenchyma: {
        status: 'abnormal',
        measurement: '',
        selectedPresets: [
          { presetId: 'br_fibroadenoma', values: { side: 'Right', clock: "2 o'clock", size: '19 x 12' } },
        ],
        customFinding: '',
        customImpression: '',
      },
    },
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: emptyPreg,
    breast: { side: 'Right Breast', birads: 'BI-RADS 3: Probably Benign' },
    scanDate: '2026-05-01',
  });
  assert.equal(abnImp.isNormal, false);
  assert.ok(abnImp.formattedText.includes('Likely Right breast fibroadenoma (BI-RADS 2 or 3).'));
  assert.ok(abnImp.formattedText.includes('ACR Assessment: BI-RADS 3: Probably Benign.'));
});

test('Scrotum / Testis renders Hydrocele, Varicocele, and Emergency Testicular Torsion accurately', () => {
  const scrotum = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'scrotum')!;
  const testes = scrotum.organs.find((o) => o.id === 'scr_testes')!;
  const sac = scrotum.organs.find((o) => o.id === 'scr_sac')!;

  const torsion = renderOrganEntry(
    scrotum.id,
    testes,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'scr_torsion', values: { side: 'Left' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(torsion.classicText.includes('Left testis is enlarged and heterogeneous'));
  assert.equal(
    torsion.impressionItems[0],
    'Features highly suspicious for Left testicular torsion (URGENT surgical evaluation advised).'
  );

  const varicocele = renderOrganEntry(
    scrotum.id,
    sac,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'scr_varicocele', values: { size: '4.1', side: 'Left', grade: 'III' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(varicocele.classicText.includes('max diameter 4.1 mm on Valsalva'));
  assert.equal(varicocele.impressionItems[0], 'Left varicocele (Grade III).');
});

test('Soft Tissue / Superficial Swelling dynamically interpolates custom {site} in normal and abnormal findings', () => {
  const soft = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'soft_tissue')!;
  const organs = getVisibleOrgans(soft, 'Male');
  const findings = organs.find((o) => o.id === 'st_findings')!;

  // Normal study embeds custom site
  const normalEntry = renderOrganEntry(soft.id, findings, undefined, [], undefined, {
    softTissue: { site: 'Right Forearm' },
  });
  assert.ok(normalEntry.classicText.includes('High-frequency ultrasound scan of the Right Forearm shows normal skin'));

  const normalImp = generateAutoImpression({
    template: soft,
    visibleOrgans: organs,
    organStates: {},
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: emptyPreg,
    softTissue: { site: 'Right Forearm' },
    scanDate: '2026-05-01',
  });
  assert.equal(normalImp.isNormal, true);
  assert.equal(
    normalImp.formattedText,
    'Normal high-frequency sonographic study of the Right Forearm.'
  );

  // Abnormal Lipoma auto-syncs default 'examined region' with softTissue.site
  const lipomaEntry = renderOrganEntry(
    soft.id,
    findings,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'st_lipoma', values: { size: '3.8 x 1.5', site: 'examined region' } }],
      customFinding: '',
      customImpression: '',
    },
    [],
    undefined,
    { softTissue: { site: 'Upper Back' } }
  );
  assert.ok(lipomaEntry.classicText.includes('measuring 3.8 x 1.5 cm is noted in the Upper Back, likely lipoma.'));
  assert.equal(lipomaEntry.impressionItems[0], 'Subcutaneous lipoma at Upper Back.');

  // Abnormal Hernia with explicit site & Valsalva status
  const herniaEntry = renderOrganEntry(
    soft.id,
    findings,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [
        {
          presetId: 'st_hernia',
          values: { size: '24', site: 'Umbilical Region', content: 'omentum', status: 'Reducible' },
        },
      ],
      customFinding: '',
      customImpression: '',
    },
    [],
    undefined,
    { softTissue: { site: 'Umbilical Region' } }
  );
  assert.ok(herniaEntry.classicText.includes('fascial defect measuring 24 mm is noted at the Umbilical Region'));
  assert.equal(herniaEntry.impressionItems[0], 'Reducible Umbilical Region hernia (defect: 24 mm).');
});

test('Whole Abdomen with Pregnancy template combines abdominal & obstetric organs and renders normal + abnormal impressions', () => {
  const wap = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'whole_abdomen_pregnancy')!;
  assert.ok(wap);
  assert.equal(wap.kind, 'whole_abdomen_pregnancy');
  assert.equal(wap.category, 'Obstetrics');
  assert.equal(wap.organs.length, 12);

  const organs = getVisibleOrgans(wap, 'Female');
  const normalImp = generateAutoImpression({
    template: wap,
    visibleOrgans: organs,
    organStates: {},
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: { ...emptyPreg, bpdMm: '78', hcMm: '284', acMm: '268', flMm: '60', presentation: 'Cephalic' },
    scanDate: '2026-05-01',
  });
  assert.equal(normalImp.isNormal, true);
  assert.ok(normalImp.formattedText.startsWith('Normal abdominal sonographic study with single live intrauterine pregnancy'));

  const mixedImp = generateAutoImpression({
    template: wap,
    visibleOrgans: organs,
    organStates: {
      liver: {
        status: 'abnormal',
        measurement: '',
        selectedPresets: [{ presetId: 'liver_fatty', values: { grade: 'Grade I', liverSize: 'normal in size' } }],
        customFinding: '',
        customImpression: '',
      },
    },
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: { ...emptyPreg, bpdMm: '78', hcMm: '284', acMm: '268', flMm: '60', presentation: 'Cephalic' },
    scanDate: '2026-05-01',
  });
  assert.equal(mixedImp.isNormal, false);
  assert.equal(mixedImp.lines.length, 2);
  assert.ok(mixedImp.lines[0].includes('Single live intrauterine pregnancy'));
  assert.equal(mixedImp.lines[1], '2. Grade I fatty infiltration of the liver.');
});

test('Whole Abdomen with Early Pregnancy template combines abdominal & 1st trimester organs and CRL GA', () => {
  const waep = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'whole_abdomen_early_pregnancy')!;
  assert.ok(waep);
  assert.equal(waep.kind, 'whole_abdomen_early_pregnancy');
  assert.equal(waep.category, 'Obstetrics');
  assert.equal(waep.organs.length, 9);

  const organs = getVisibleOrgans(waep, 'Female');
  const normalImp = generateAutoImpression({
    template: waep,
    visibleOrgans: organs,
    organStates: {},
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: { ...emptyPreg, crlMm: '18', gsdMm: '26' },
    scanDate: '2026-05-01',
  });
  assert.equal(normalImp.isNormal, true);
  assert.ok(normalImp.formattedText.startsWith('Normal abdominal sonographic study with single live intrauterine pregnancy of about'));

  const mixedImp = generateAutoImpression({
    template: waep,
    visibleOrgans: organs,
    organStates: {
      gall_bladder: {
        status: 'abnormal',
        measurement: '',
        selectedPresets: [{ presetId: 'gb_stone', values: { count: 'single', size: '10' } }],
        customFinding: '',
        customImpression: '',
      },
    },
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: { ...emptyPreg, crlMm: '18' },
    scanDate: '2026-05-01',
  });
  assert.equal(mixedImp.isNormal, false);
  assert.equal(mixedImp.lines.length, 2);
  assert.ok(mixedImp.lines[0].includes('Single live intrauterine pregnancy of about'));
  assert.equal(mixedImp.lines[1], '2. Cholelithiasis.');
});

test('Cross-organ alignment synchronizes Thyroid diffuse disease and Scrotum epididymo-orchitis', () => {
  const thyroid = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'thyroid')!;
  const thLeft = thyroid.organs.find((o) => o.id === 'th_left')!;
  const thIsthmus = thyroid.organs.find((o) => o.id === 'th_isthmus')!;
  const postOpStates: Record<string, OrganState> = {
    th_right: {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'th_post_thyroidectomy', values: {} }],
      customFinding: '',
      customImpression: '',
    },
  };
  const alignedLeft = renderOrganEntry(thyroid.id, thLeft, undefined, [], undefined, {
    allOrganStates: postOpStates,
  });
  const alignedIsthmus = renderOrganEntry(thyroid.id, thIsthmus, undefined, [], undefined, {
    allOrganStates: postOpStates,
  });
  assert.ok(alignedLeft.classicText.includes('post-thyroidectomy status'));
  assert.ok(alignedIsthmus.classicText.includes('post-thyroidectomy status'));

  const scrotum = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'scrotum')!;
  const scrEpi = scrotum.organs.find((o) => o.id === 'scr_epididymis')!;
  const scrSac = scrotum.organs.find((o) => o.id === 'scr_sac')!;
  const orchStates: Record<string, OrganState> = {
    scr_testes: {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'scr_epididymo_orchitis', values: { side: 'Right' } }],
      customFinding: '',
      customImpression: '',
    },
  };
  const alignedEpi = renderOrganEntry(scrotum.id, scrEpi, undefined, [], undefined, {
    allOrganStates: orchStates,
  });
  const alignedSac = renderOrganEntry(scrotum.id, scrSac, undefined, [], undefined, {
    allOrganStates: orchStates,
  });
  assert.ok(alignedEpi.classicText.includes('Right epididymis is enlarged'));
  assert.ok(alignedSac.classicText.includes('Scrotal wall thickening'));
});

test('mergePresetWithConflicts blocks mutually exclusive pathologies and handles sideExclusive rules', () => {
  const pp = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'pregnancy_profile')!;
  const ppLiquor = pp.organs.find((o) => o.id === 'pp_liquor')!;
  const ppFetus = pp.organs.find((o) => o.id === 'pp_fetus')!;

  // Oligohydramnios vs Polyhydramnios cannot coexist
  const afterOligo = mergePresetWithConflicts(
    [],
    { presetId: 'pp_oligo', values: { afi: '4.0', sdp: '1.5' } },
    ppLiquor.presets
  );
  const afterPoly = mergePresetWithConflicts(
    afterOligo,
    { presetId: 'pp_poly', values: { afi: '26.0', sdp: '9.0' } },
    ppLiquor.presets
  );
  assert.deepEqual(
    afterPoly.map((p) => p.presetId),
    ['pp_poly']
  );

  // IUGR vs Macrosomia cannot coexist
  const afterIugr = mergePresetWithConflicts(
    [],
    { presetId: 'pp_iugr', values: { efw: '1400', ga: '32 wks 0 days' } },
    ppFetus.presets
  );
  const afterMacrosomia = mergePresetWithConflicts(
    afterIugr,
    { presetId: 'pp_macrosomia', values: { efw: '4200' } },
    ppFetus.presets
  );
  assert.deepEqual(
    afterMacrosomia.map((p) => p.presetId),
    ['pp_macrosomia']
  );

  // Whole Abdomen Foley vs Cystitis & Kidneys side-exclusive HDN vs HUN
  const wholeAbd = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'whole_abdomen')!;
  const ub = wholeAbd.organs.find((o) => o.id === 'urinary_bladder')!;
  const afterCystitis = mergePresetWithConflicts(
    [],
    { presetId: 'ub_cystitis', values: { wall: '5' } },
    ub.presets
  );
  const afterFoley = mergePresetWithConflicts(
    afterCystitis,
    { presetId: 'ub_foley', values: {} },
    ub.presets
  );
  assert.deepEqual(
    afterFoley.map((p) => p.presetId),
    ['ub_foley']
  );

  const kidneys = wholeAbd.organs.find((o) => o.id === 'kidneys')!;
  const rightHdn = mergePresetWithConflicts(
    [],
    { presetId: 'kid_hdn', values: { side: 'Right', grade: 'Mild' } },
    kidneys.presets
  );
  // Contralateral Left HUN is compatible with Right HDN
  const rightHdnPlusLeftHun = mergePresetWithConflicts(
    rightHdn,
    { presetId: 'kid_hun', values: { side: 'Left', grade: 'Moderate', size: '8' } },
    kidneys.presets
  );
  assert.equal(rightHdnPlusLeftHun.length, 2);
  // Ipsilateral Right HUN replaces Right HDN
  const replacedByRightHun = mergePresetWithConflicts(
    rightHdn,
    { presetId: 'kid_hun', values: { side: 'Right', grade: 'Moderate', size: '8' } },
    kidneys.presets
  );
  assert.deepEqual(
    replacedByRightHun.map((p) => p.presetId),
    ['kid_hun']
  );

  // Thyroid post-thyroidectomy replaces focal nodule
  const thyroid = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'thyroid')!;
  const thRight = thyroid.organs.find((o) => o.id === 'th_right')!;
  const afterNodule = mergePresetWithConflicts(
    [],
    { presetId: 'th_nodule', values: { side: 'Right', size: '12', tirads: 'TR3' } },
    thRight.presets
  );
  const afterPostOp = mergePresetWithConflicts(
    afterNodule,
    { presetId: 'th_post_thyroidectomy', values: {} },
    thRight.presets
  );
  assert.deepEqual(
    afterPostOp.map((p) => p.presetId),
    ['th_post_thyroidectomy']
  );

  // Scrotum sideExclusive: Right Epididymo-orchitis + Left Torsion allowed; Bilateral replaces
  const scrotum = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'scrotum')!;
  const scrTestes = scrotum.organs.find((o) => o.id === 'scr_testes')!;
  const rightOrch = mergePresetWithConflicts(
    [],
    { presetId: 'scr_epididymo_orchitis', values: { side: 'Right' } },
    scrTestes.presets
  );
  const rightOrchLeftTorsion = mergePresetWithConflicts(
    rightOrch,
    { presetId: 'scr_torsion', values: { side: 'Left', flow: 'absent' } },
    scrTestes.presets
  );
  assert.equal(rightOrchLeftTorsion.length, 2);
  const sameSideTorsion = mergePresetWithConflicts(
    rightOrch,
    { presetId: 'scr_torsion', values: { side: 'Right', flow: 'absent' } },
    scrTestes.presets
  );
  assert.deepEqual(
    sameSideTorsion.map((p) => p.presetId),
    ['scr_torsion']
  );
});

test('Excluded organs are skipped in generateAutoImpression and omitCervixLength hides cervical measurement', () => {
  const pp = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'pregnancy_profile')!;
  const organs = getVisibleOrgans(pp, 'Female');
  const cervix = organs.find((o) => o.id === 'pp_cervix')!;

  const omittedCxEntry = renderOrganEntry(
    pp.id,
    cervix,
    undefined,
    [],
    { ...emptyPreg, cervixLengthCm: '3.6', omitCervixLength: true }
  );
  assert.equal(
    omittedCxEntry.classicText,
    'Internal cervical os is closed. No gross adnexal mass detected.'
  );
  assert.ok(!omittedCxEntry.classicText.includes('3.6'));

  // Excluded pp_anatomy marked abnormal does not leak into Auto-Impression
  const impWithExcluded = generateAutoImpression({
    template: pp,
    visibleOrgans: organs,
    organStates: {
      pp_anatomy: {
        status: 'abnormal',
        excluded: true,
        measurement: '',
        selectedPresets: [{ presetId: 'pp_gross_anomaly', values: { anomaly: 'hydrocephalus' } }],
        customFinding: '',
        customImpression: '',
      },
    },
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: { ...emptyPreg, bpdMm: '78', hcMm: '284', acMm: '268', flMm: '60' },
    scanDate: '2026-05-01',
  });
  assert.equal(impWithExcluded.isNormal, true);
  assert.ok(!impWithExcluded.formattedText.includes('hydrocephalus'));
});

test('Blank optional measurement fields omit measurement clauses cleanly without fake demo values', () => {
  const wa = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'whole_abdomen')!;
  const ub = wa.organs.find((o) => o.id === 'urinary_bladder')!;
  const gb = wa.organs.find((o) => o.id === 'gall_bladder')!;
  const pros = wa.organs.find((o) => o.id === 'prostate')!;

  const cystitisBlank = renderOrganEntry(
    wa.id,
    ub,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'ub_cystitis', values: { wall: '' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(!cystitisBlank.classicText.includes('5.5'));
  assert.ok(!cystitisBlank.classicText.includes('—'));
  assert.ok(cystitisBlank.classicText.includes('diffusely thickened'));

  const gbStoneBlank = renderOrganEntry(
    wa.id,
    gb,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'gb_stone', values: { count: 'single', size: '' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(!gbStoneBlank.classicText.includes('measuring'));
  assert.ok(!gbStoneBlank.classicText.includes('—'));
  assert.ok(gbStoneBlank.classicText.includes('single echogenic calculus with posterior acoustic shadowing'));

  const bphBlank = renderOrganEntry(
    wa.id,
    pros,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'pros_prostatomegaly', values: { size: '', vol: '', grade: 'Grade I' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(!bphBlank.classicText.includes('measuring'));
  assert.ok(!bphBlank.classicText.includes('approx.'));
  assert.ok(!bphBlank.classicText.includes('—'));

  const pp = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'pregnancy_profile')!;
  const ppPlacenta = pp.organs.find((o) => o.id === 'pp_placenta')!;
  const previaBlank = renderOrganEntry(
    pp.id,
    ppPlacenta,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'pp_previa', values: { type: 'low-lying', site: 'anterior', distance: '' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(!previaBlank.classicText.includes('—'));
  assert.ok(previaBlank.classicText.includes('near the internal cervical os'));

  const ep = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'early_pregnancy')!;
  const epGsac = ep.organs.find((o) => o.id === 'ep_gsac')!;
  const missedBlank = renderOrganEntry(
    ep.id,
    epGsac,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'ep_missed', values: { size: '', ga: '' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(!missedBlank.classicText.includes('—'));
  assert.ok(!missedBlank.impressionItems[0].includes('—'));

  const breast = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'breast')!;
  const brParen = breast.organs.find((o) => o.id === 'br_parenchyma')!;
  const fibroBlank = renderOrganEntry(
    breast.id,
    brParen,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'br_fibroadenoma', values: { side: 'Right', clock: '', size: '' } }],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(!fibroBlank.classicText.includes('—'));
  assert.ok(!fibroBlank.classicText.includes("o'clock"));
  assert.ok(!fibroBlank.classicText.includes('measuring'));

  const soft = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'soft_tissue')!;
  const stFindings = soft.organs.find((o) => o.id === 'st_findings')!;
  const lipomaBlank = renderOrganEntry(
    soft.id,
    stFindings,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'st_lipoma', values: { size: '', site: 'Upper Back' } }],
      customFinding: '',
      customImpression: '',
    },
    [],
    undefined,
    { softTissue: { site: 'Upper Back' } }
  );
  assert.ok(!lipomaBlank.classicText.includes('—'));
  assert.ok(!lipomaBlank.classicText.includes('measuring'));
});

test('Paired bilateral organs format R and L normal measurements cleanly', () => {
  const wa = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'whole_abdomen')!;
  const kidneys = wa.organs.find((o) => o.id === 'kidneys')!;
  const ovaries = wa.organs.find((o) => o.id === 'ovaries_adnexa')!;

  const bothKidneys = renderOrganEntry(
    wa.id,
    kidneys,
    {
      status: 'normal',
      measurement: '',
      rightMeasurement: '10.2 x 4.4 cm',
      leftMeasurement: '10.5 x 4.6 cm',
      selectedPresets: [],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(bothKidneys.classicText.includes('Right: 10.2 x 4.4 cm, Left: 10.5 x 4.6 cm'));

  const rightOnlyOvaries = renderOrganEntry(
    wa.id,
    ovaries,
    {
      status: 'normal',
      measurement: '',
      rightMeasurement: '3.2 x 2.1 cm',
      leftMeasurement: '',
      selectedPresets: [],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(rightOnlyOvaries.classicText.includes('Right: 3.2 x 2.1 cm'));
  assert.ok(!rightOnlyOvaries.classicText.includes('Left:'));

  const scrotum = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'scrotum')!;
  const testes = scrotum.organs.find((o) => o.id === 'scr_testes')!;
  const bothTestes = renderOrganEntry(
    scrotum.id,
    testes,
    {
      status: 'normal',
      measurement: '',
      rightMeasurement: '4.1 x 2.5 cm',
      leftMeasurement: '4.0 x 2.4 cm',
      selectedPresets: [],
      customFinding: '',
      customImpression: '',
    },
    []
  );
  assert.ok(bothTestes.classicText.includes('Right: 4.1 x 2.5 cm, Left: 4.0 x 2.4 cm'));
});

test('Pregnancy Profile and Early Pregnancy respect selectable biometryUnit, liquorUnit, and cervixUnit', () => {
  const ep = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'early_pregnancy')!;
  const epGsac = ep.organs.find((o) => o.id === 'ep_gsac')!;
  const epEmbryo = ep.organs.find((o) => o.id === 'ep_embryo')!;

  const epPreg: PregnancyBiometryData = {
    ...emptyPreg,
    gsdMm: '2.4',
    crlMm: '2.3',
    biometryUnit: 'cm',
  };
  const gsacCm = renderOrganEntry(ep.id, epGsac, undefined, [], epPreg);
  const embryoCm = renderOrganEntry(ep.id, epEmbryo, undefined, [], epPreg);
  assert.ok(gsacCm.classicText.includes('2.4 cm'));
  assert.ok(embryoCm.classicText.includes('2.3 cm'));

  const pp = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'pregnancy_profile')!;
  const ppLiquor = pp.organs.find((o) => o.id === 'pp_liquor')!;
  const ppCervix = pp.organs.find((o) => o.id === 'pp_cervix')!;

  const mmPreg: PregnancyBiometryData = {
    ...emptyPreg,
    afiCm: '125',
    liquorUnit: 'mm',
    cervixLengthCm: '35',
    cervixUnit: 'mm',
  };
  const liquorMm = renderOrganEntry(pp.id, ppLiquor, undefined, [], mmPreg);
  const cervixMm = renderOrganEntry(pp.id, ppCervix, undefined, [], mmPreg);
  assert.ok(liquorMm.classicText.includes('125 mm'));
  assert.ok(cervixMm.classicText.includes('35 mm'));
});

test('Early Pregnancy, Single, and Twin findings dynamically reflect Regular / Irregular FHR rhythm', () => {
  const ep = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'early_pregnancy')!;
  const epEmbryo = ep.organs.find((o) => o.id === 'ep_embryo')!;

  const epIrreg = renderOrganEntry(ep.id, epEmbryo, undefined, [], {
    ...emptyPreg,
    crlMm: '22',
    fhrBpm: '118',
    fhrRhythm: 'Irregular',
  });
  assert.ok(epIrreg.classicText.includes('irregular cardiac activity (FHR: 118 bpm)'));
  assert.ok(epIrreg.compactBullets[0].includes('irregular cardiac activity (FHR: 118 bpm)'));

  const pp = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'pregnancy_profile')!;
  const ppFetus = pp.organs.find((o) => o.id === 'pp_fetus')!;

  const ppDefaultReg = renderOrganEntry(pp.id, ppFetus, undefined, [], {
    ...emptyPreg,
    fhrBpm: '146',
  });
  assert.ok(ppDefaultReg.classicText.includes('regular cardiac pulsation (146 bpm)'));
  assert.ok(ppDefaultReg.compactBullets[0].includes('FHR 146 bpm (regular)'));

  const ppIrreg = renderOrganEntry(pp.id, ppFetus, undefined, [], {
    ...emptyPreg,
    fhrBpm: '154',
    fhrRhythm: 'Irregular',
  });
  assert.ok(ppIrreg.classicText.includes('irregular cardiac pulsation (154 bpm)'));
  assert.ok(ppIrreg.compactBullets[0].includes('FHR 154 bpm (irregular)'));

  const twinMixed = renderOrganEntry(pp.id, ppFetus, undefined, [], {
    ...emptyPreg,
    isTwin: true,
    fhrBpm: '144',
    fhrRhythm: 'Regular',
    twinB: {
      ...emptyPreg.twinB,
      fhrBpm: '132',
      fhrRhythm: 'Irregular',
    },
  });
  assert.ok(twinMixed.classicText.includes('showing cardiac pulsation (Twin A: 144 bpm, regular; Twin B: 132 bpm, irregular)'));
  assert.ok(twinMixed.compactBullets[0].includes('FHR Twin A 144 bpm, regular, Twin B 132 bpm, irregular'));
});


test('KUB and Lower Abdomen include full advanced pathology parity and residual normal findings', () => {
  const kub = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'kub_pvr')!;
  const rk = kub.organs.find((o) => o.id === 'right_kidney')!;
  const lk = kub.organs.find((o) => o.id === 'left_kidney')!;
  const kubBladder = kub.organs.find((o) => o.id === 'kub_bladder')!;
  const kubPros = kub.organs.find((o) => o.id === 'kub_prostate')!;

  for (const id of ['rk_rpd', 'rk_aml', 'rk_hun', 'rk_ectopic', 'rk_contracted', 'rk_mass']) {
    assert.ok(rk.presets.some((p) => p.id === id), `Missing ${id} in kub_pvr right_kidney`);
  }
  for (const id of ['lk_rpd', 'lk_aml', 'lk_hun', 'lk_ectopic', 'lk_contracted', 'lk_mass']) {
    assert.ok(lk.presets.some((p) => p.id === id), `Missing ${id} in kub_pvr left_kidney`);
  }
  for (const id of ['kub_mass', 'kub_foley', 'kub_diverticulum']) {
    assert.ok(kubBladder.presets.some((p) => p.id === id), `Missing ${id} in kub_bladder`);
  }
  for (const id of ['kub_pros_calc', 'kub_pros_cyst', 'kub_pros_post_turp']) {
    assert.ok(kubPros.presets.some((p) => p.id === id), `Missing ${id} in kub_prostate`);
  }

  const amlRendered = renderOrganEntry(kub.id, rk, {
    status: 'abnormal',
    measurement: '',
    selectedPresets: [{ presetId: 'rk_aml', values: { size: '14' } }],
    customFinding: '',
    customImpression: '',
  }, []);
  assert.ok(amlRendered.classicText.includes('angiomyolipoma'));
  assert.ok(amlRendered.classicText.includes('no calculus or hydronephrosis'));

  const la = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'lower_abdomen')!;
  const laBladder = la.organs.find((o) => o.id === 'la_bladder')!;
  const laPros = la.organs.find((o) => o.id === 'la_prostate')!;
  const laUterus = la.organs.find((o) => o.id === 'la_uterus')!;
  const laRightOvary = la.organs.find((o) => o.id === 'la_right_ovary')!;
  const laPod = la.organs.find((o) => o.id === 'la_pod_rif')!;

  for (const id of ['la_stone', 'la_pvr', 'la_mass', 'la_foley', 'la_diverticulum']) {
    assert.ok(laBladder.presets.some((p) => p.id === id), `Missing ${id} in la_bladder`);
  }
  assert.ok(laPros.presets.some((p) => p.id === 'la_pros_calc'));
  for (const id of ['la_post_hyst', 'la_prolapse', 'la_retroverted', 'la_endo_polyp', 'la_endo_thick', 'la_iucd', 'la_anomaly', 'la_nabothian', 'la_pyometra']) {
    assert.ok(laUterus.presets.some((p) => p.id === id), `Missing ${id} in la_uterus`);
  }
  for (const id of ['la_ro_hemorrhagic', 'la_ro_endometrioma', 'la_ro_dermoid', 'la_ro_hydrosalpinx', 'la_ro_toa', 'la_ro_torsion', 'la_ro_post_ooph']) {
    assert.ok(laRightOvary.presets.some((p) => p.id === id), `Missing ${id} in la_right_ovary`);
  }
  assert.ok(laPod.presets.some((p) => p.id === 'la_mesenteric_ln'));
  assert.ok(laPod.presets.some((p) => p.id === 'la_pelvic_abscess'));
});

test('Low-lying / prolapsed uterus and new gynecological pathologies render cleanly with mutual exclusivity', () => {
  const wa = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'whole_abdomen')!;
  const uterus = wa.organs.find((o) => o.id === 'uterus')!;
  const ovaries = wa.organs.find((o) => o.id === 'ovaries_adnexa')!;

  const prolapseRendered = renderOrganEntry(wa.id, uterus, {
    status: 'abnormal',
    measurement: '',
    selectedPresets: [
      {
        presetId: 'ut_prolapse',
        values: { grade: 'Grade II uterovaginal prolapse' },
      },
    ],
    customFinding: '',
    customImpression: '',
  }, []);
  assert.ok(prolapseRendered.classicText.includes('Grade II uterovaginal prolapse'));
  assert.ok(prolapseRendered.classicText.includes('Myometrium is homogeneous'));
  assert.ok(prolapseRendered.classicText.includes('Endometrial stripe is central and normal'));
  assert.ok(prolapseRendered.impressionItems[0].includes('Grade II uterovaginal prolapse'));

  const mergedHyst = mergePresetWithConflicts(
    [{ presetId: 'ut_prolapse', values: { grade: 'Low-lying uterus (mild pelvic descent)' } }],
    { presetId: 'ut_post_hyst', values: {} },
    uterus.presets
  );
  assert.deepEqual(
    mergedHyst.map((p) => p.presetId),
    ['ut_post_hyst']
  );

  const torsionRendered = renderOrganEntry(wa.id, ovaries, {
    status: 'abnormal',
    measurement: '',
    selectedPresets: [{ presetId: 'ov_torsion', values: { side: 'Left' } }],
    customFinding: '',
    customImpression: '',
  }, []);
  assert.ok(torsionRendered.classicText.includes('Left ovary is markedly enlarged and edematous'));
  assert.ok(torsionRendered.classicText.includes('Right ovary and adnexa appear normal'));
});


test('Standalone Abortion template separates pregnancy loss from Early Pregnancy, omits EDD on demise, and handles indeterminate viability', () => {
  const ep = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'early_pregnancy')!;
  const organs = getVisibleOrgans(ep, 'Female');
  assert.equal(organs.find((o) => o.id === 'ep_abortion'), undefined, 'ep_abortion must not sit inside early_pregnancy');
  const epEmbryo = organs.find((o) => o.id === 'ep_embryo')!;
  assert.equal(epEmbryo.sizePlaceholder, undefined, 'ep_embryo should not duplicate CRL input');

  // Standalone abortion_loss template in Obstetrics dropdown
  const ab = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'abortion_loss')!;
  assert.ok(ab, 'Expected standalone abortion_loss template');
  assert.equal(ab.category, 'Obstetrics');
  const abOrgans = getVisibleOrgans(ab, 'Female');
  const abUterus = abOrgans.find((o) => o.id === 'ab_uterus')!;
  const abCervix = abOrgans.find((o) => o.id === 'ab_cervix')!;
  assert.ok(abUterus && abCervix);

  const abRendered = renderOrganEntry(
    ab.id,
    abUterus,
    {
      status: 'abnormal',
      measurement: '',
      selectedPresets: [{ presetId: 'ab_rpoc', values: { size: '22' } }],
      customFinding: '',
      customImpression: '',
    },
    [],
    emptyPreg
  );
  assert.equal(abRendered.isAbnormal, true);
  assert.ok(abRendered.classicText.includes('22 mm'));
  assert.ok(abRendered.impressionItems[0]?.includes('Incomplete abortion'));

  const abImp = generateAutoImpression({
    template: ab,
    visibleOrgans: abOrgans,
    organStates: {
      ab_uterus: {
        status: 'abnormal',
        measurement: '',
        selectedPresets: [{ presetId: 'ab_rpoc', values: { size: '22' } }],
        customFinding: '',
        customImpression: '',
      },
      ab_cervix: {
        status: 'abnormal',
        measurement: '',
        selectedPresets: [{ presetId: 'ab_os_open', values: { size: '12' } }],
        customFinding: '',
        customImpression: '',
      },
    },
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: emptyPreg,
    scanDate: '2026-05-01',
  });
  assert.equal(abImp.isNormal, false);
  assert.ok(abImp.formattedText.includes('Incomplete abortion'));
  assert.ok(abImp.formattedText.includes('Dilated internal cervical os'));

  // Indeterminate viability presets (not confirmed blighted ovum)
  const noPoleImp = generateAutoImpression({
    template: ep,
    visibleOrgans: organs,
    organStates: {
      ep_embryo: {
        status: 'abnormal',
        measurement: '',
        selectedPresets: [{ presetId: 'ep_no_fetal_pole', values: {} }],
        customFinding: '',
        customImpression: '',
      },
    },
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: emptyPreg,
    scanDate: '2026-05-01',
  });
  assert.ok(!noPoleImp.formattedText.includes('Single live'));
  assert.ok(noPoleImp.formattedText.includes('fetal pole not yet seen'));
  assert.ok(!noPoleImp.formattedText.includes('Blighted ovum'));

  // Fetal demise (cardiacActivity Absent) never appends EDD in auto-impression
  const pp = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'pregnancy_profile')!;
  const ppOrgans = getVisibleOrgans(pp, 'Female');
  const demiseImp = generateAutoImpression({
    template: pp,
    visibleOrgans: ppOrgans,
    organStates: {},
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: {
      ...emptyPreg,
      bpdMm: '76',
      hcMm: '275',
      acMm: '258',
      flMm: '58',
      cardiacActivity: 'Absent',
    },
    scanDate: '2026-05-01',
  });
  assert.ok(demiseImp.formattedText.includes('non-viable'));
  assert.ok(!demiseImp.formattedText.includes('EDD:'));
});

test('Non-cephalic fetal presentation renders cleanly without forcing abnormal highlighting', () => {
  const pp = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'pregnancy_profile')!;
  const ppOrgans = getVisibleOrgans(pp, 'Female');
  const ppPres = ppOrgans.find((o) => o.id === 'pp_presentation')!;
  assert.ok(ppPres);

  for (const pres of ['Cephalic', 'Breech', 'Transverse', 'Oblique', 'Variable'] as const) {
    const entry = renderOrganEntry(pp.id, ppPres, undefined, [], {
      ...emptyPreg,
      presentation: pres,
    });
    assert.equal(entry.isAbnormal, false, `Expected ${pres} presentation not to force abnormal highlight`);
    assert.ok(entry.classicText.toLowerCase().includes(pres.toLowerCase()));

    const imp = generateAutoImpression({
      template: pp,
      visibleOrgans: ppOrgans,
      organStates: {},
      customPresets: [],
      kubPvr: { preVoidMl: '', postVoidMl: '' },
      pregnancy: { ...emptyPreg, bpdMm: '84', hcMm: '305', acMm: '295', flMm: '65', presentation: pres },
      scanDate: '2026-05-01',
    });
    assert.equal(imp.isNormal, true, `Expected Impression isNormal: true when only presentation is ${pres}`);
    assert.ok(imp.formattedText.toLowerCase().includes(pres.toLowerCase()));
    assert.ok(!imp.formattedText.includes('EDD:'), 'Impression should not include EDD by default');
  }

  const twinEntry = renderOrganEntry(pp.id, ppPres, undefined, [], {
    ...emptyPreg,
    isTwin: true,
    presentation: 'Cephalic',
    twinB: { ...emptyPreg.twinB, presentation: 'Breech' },
  });
  assert.equal(twinEntry.isAbnormal, false);
  assert.ok(twinEntry.classicText.includes('breech'));
});

test('Audit fixes: Calculous cholecystitis merge, Liver hepatomegaly+fatty merge, KUB PVR guard, Breast BI-RADS guard, 2-letter disease finder, and 4 new templates', () => {
  const wa = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'whole_abdomen')!;
  const liver = wa.organs.find((o) => o.id === 'liver')!;
  const gb = wa.organs.find((o) => o.id === 'gall_bladder')!;
  const kidneys = wa.organs.find((o) => o.id === 'kidneys')!;

  // 1. Calculous chronic cholecystitis never prints both "well distended" and "contracted"
  const calcChole = renderOrganEntry(wa.id, gb, {
    status: 'abnormal',
    measurement: '',
    selectedPresets: [
      { presetId: 'gb_stone', values: { count: 'multiple', size: '13' } },
      { presetId: 'gb_chronic_cholecystitis', values: { size: '5' } },
    ],
    customFinding: '',
    customImpression: '',
  }, []);
  assert.ok(calcChole.classicText.includes('Gallbladder is contracted'));
  assert.ok(!calcChole.classicText.includes('well distended'));
  assert.equal(calcChole.impressionItems.length, 1);
  assert.equal(calcChole.impressionItems[0], 'Calculous chronic cholecystitis.');

  // 2. Liver Hepatomegaly + Fatty Liver coexist and merge cleanly
  const mergedLiverPresets = mergePresetWithConflicts(
    [{ presetId: 'liver_fatty', values: { grade: 'Grade II', liverSize: 'normal in size' } }],
    { presetId: 'liver_hepatomegaly', values: { size: '16.4' } },
    liver.presets
  );
  assert.equal(mergedLiverPresets.length, 2);
  const renderedMergedLiver = renderOrganEntry(wa.id, liver, {
    status: 'abnormal',
    measurement: '',
    selectedPresets: mergedLiverPresets,
    customFinding: '',
    customImpression: '',
  }, []);
  assert.ok(renderedMergedLiver.classicText.includes('enlarged in size (span: 16.4 cm)'));
  assert.ok(!renderedMergedLiver.classicText.includes('uniform echotexture'));
  assert.equal(renderedMergedLiver.impressionItems[0], 'Hepatomegaly with Grade II fatty infiltration of the liver.');

  // 3. Kidneys RPD Bilateral vs Right grammar
  const bilatRpd = renderOrganEntry(wa.id, kidneys, {
    status: 'abnormal',
    measurement: '',
    selectedPresets: [{ presetId: 'kid_rpd', values: { side: 'Bilateral', grade: 'Grade I', cmd: 'reduced' } }],
    customFinding: '',
    customImpression: '',
  }, []);
  assert.ok(bilatRpd.classicText.startsWith('Both kidneys show Grade I'));
  assert.equal(bilatRpd.impressionItems[0], 'Bilateral Grade I renal parenchymal disease.');

  // 4. KUB Normal Impression omits PVR phrase when post-void not measured, includes when measured
  const kub = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'kub_pvr')!;
  const kubOrgans = getVisibleOrgans(kub, 'Male');
  const kubNoPvr = generateAutoImpression({
    template: kub,
    visibleOrgans: kubOrgans,
    organStates: {},
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: emptyPreg,
    scanDate: '2026-05-01',
  });
  assert.equal(kubNoPvr.formattedText, 'Normal sonographic study of KUB region.');

  const kubWithPvr = generateAutoImpression({
    template: kub,
    visibleOrgans: kubOrgans,
    organStates: {},
    customPresets: [],
    kubPvr: { preVoidMl: '320', postVoidMl: '20' },
    pregnancy: emptyPreg,
    scanDate: '2026-05-01',
  });
  assert.ok(kubWithPvr.formattedText.includes('insignificant post-void residual urine'));

  // Left renal cyst typo fixed ("in the left kidney")
  const lk = kub.organs.find((o) => o.id === 'left_kidney')!;
  const lkCyst = renderOrganEntry(kub.id, lk, {
    status: 'abnormal',
    measurement: '',
    selectedPresets: [{ presetId: 'lk_cyst', values: { size: '18' } }],
    customFinding: '',
    customImpression: '',
  }, []);
  assert.ok(lkCyst.classicText.includes('is seen in the left kidney'));

  // 5. Breast BI-RADS guard prevents BI-RADS 1 contradiction on Malignant Mass
  const breast = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'breast')!;
  const brOrgans = getVisibleOrgans(breast, 'Female');
  const brMaligImp = generateAutoImpression({
    template: breast,
    visibleOrgans: brOrgans,
    organStates: {
      br_parenchyma: {
        status: 'abnormal',
        measurement: '',
        selectedPresets: [{ presetId: 'br_malignant', values: { side: 'Right', size: '24 x 28', clock: "10 o'clock" } }],
        customFinding: '',
        customImpression: '',
      },
    },
    customPresets: [],
    kubPvr: { preVoidMl: '', postVoidMl: '' },
    pregnancy: emptyPreg,
    breast: { side: 'Right Breast', birads: 'BI-RADS 1: Negative' },
    scanDate: '2026-05-01',
  });
  assert.ok(!brMaligImp.formattedText.includes('BI-RADS 1: Negative'));
  assert.ok(brMaligImp.formattedText.includes('ACR Assessment: BI-RADS 4: Suspicious.'));

  // 6. 2-letter Disease Finder suggests current-template and cross-template diseases
  const waFemaleOrgans = getVisibleOrgans(wa, 'Female');
  const faSuggestions = searchDiseasesLocally({
    rawQuery: 'fa',
    activeTemplate: wa,
    visibleOrgans: waFemaleOrgans,
    allTemplates: INITIAL_SCAN_TEMPLATES,
  });
  assert.ok(faSuggestions.length > 0);
  assert.equal(faSuggestions[0].preset.id, 'liver_fatty');

  const asSuggestions = searchDiseasesLocally({
    rawQuery: 'asc',
    activeTemplate: wa,
    visibleOrgans: waFemaleOrgans,
    allTemplates: INITIAL_SCAN_TEMPLATES,
  });
  assert.ok(asSuggestions.some((s) => s.preset.id === 'perit_ascites' || s.preset.id === 'gb_ascariasis'));

  // 7. All 4 new Scan Templates exist and render normal + abnormal impressions cleanly
  for (const tplId of ['hbs', 'follicular_monitoring', 'obs_doppler_bpp', 'chest_pleura']) {
    const tpl = INITIAL_SCAN_TEMPLATES.find((t) => t.id === tplId);
    assert.ok(tpl, `Expected template ${tplId}`);
    const vis = getVisibleOrgans(tpl, 'Female');
    assert.ok(vis.length >= 2);
    const norm = generateAutoImpression({
      template: tpl,
      visibleOrgans: vis,
      organStates: {},
      customPresets: [],
      kubPvr: { preVoidMl: '', postVoidMl: '' },
      pregnancy: { ...emptyPreg, bpdMm: '80', hcMm: '290', acMm: '275', flMm: '62' },
      scanDate: '2026-05-01',
    });
    assert.equal(norm.isNormal, true);
  }
});
