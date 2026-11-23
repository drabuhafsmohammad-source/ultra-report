import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_SCAN_TEMPLATES } from '../data/templates';
import {
  getVisibleOrgans,
  formatNormalSizeClause,
  renderOrganEntry,
  generateAutoImpression,
  computeAutoCompactMetrics,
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
  assert.equal(formatNormalSizeClause(''), 'Normal in size / within normal range');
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

  // Verify organ rendering embeds measurement cleanly when normal
  const liverOrgan = wholeAbdomen.organs.find((o) => o.id === 'liver')!;
  const renderedNormalLiver = renderOrganEntry(
    wholeAbdomen.id,
    liverOrgan,
    { status: 'normal', measurement: '13.5 cm', selectedPresets: [], customFinding: '', customImpression: '' },
    []
  );
  assert.ok(renderedNormalLiver.classicText.includes('Normal in size (measuring 13.5 cm)'));

  const kidneysOrgan = wholeAbdomen.organs.find((o) => o.id === 'kidneys')!;
  const renderedKidneys = renderOrganEntry(wholeAbdomen.id, kidneysOrgan, undefined, []);
  assert.ok(renderedKidneys.classicText.includes('Both kidneys are normal in size / within normal range'));
});

test('Whole Abdomen 2-Tier pathology library supports dynamic placeholders, unit deduplication, and Pancreas gas impression suppression', () => {
  const wholeAbdomen = INITIAL_SCAN_TEMPLATES.find((t) => t.id === 'whole_abdomen')!;
  const liver = wholeAbdomen.organs.find((o) => o.id === 'liver')!;
  const gb = wholeAbdomen.organs.find((o) => o.id === 'gall_bladder')!;
  const pancreas = wholeAbdomen.organs.find((o) => o.id === 'pancreas')!;
  const kidneys = wholeAbdomen.organs.find((o) => o.id === 'kidneys')!;
  const maleOrgans = getVisibleOrgans(wholeAbdomen, 'Male');

  // Verify 2-tier separation on Liver (4 quick + 6 advanced)
  assert.equal(liver.presets.filter((p) => p.tier === 'quick').length, 4);
  assert.equal(liver.presets.filter((p) => p.tier === 'advanced').length, 6);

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
    'An echogenic calculus measuring 9 mm with posterior acoustic shadowing is seen in the lower pole of the Left kidney.'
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
    'Pancreas is partially/completely obscured by overlying bowel gas.'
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
  assert.ok(missedImp.formattedText.includes('Missed abortion / Early embryonic demise (~7 wks 5 days).'));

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
  assert.equal(rightLobe.presets.filter((p) => p.tier === 'advanced').length, 4);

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
    'A well-defined Hypoechoic Solid nodule measuring 16 x 11 mm is noted in the Right lobe of the thyroid (TR4).'
  );
  assert.equal(
    renderedNodule.impressionItems[0],
    'Right thyroid nodule (TR4 — correlate clinically / FNAC if indicated).'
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
  assert.ok(abnImp.formattedText.includes('Likely Right breast fibroadenoma (BI-RADS 2/3).'));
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

