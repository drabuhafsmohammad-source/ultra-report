import type { OrganDefinition, ScanTemplate } from '../types/usg';

function pickOrgan(
  tpl: ScanTemplate,
  id: string,
  overrides: Partial<OrganDefinition> = {}
): OrganDefinition {
  const src = tpl.organs.find((o) => o.id === id)!;
  return { ...src, ...overrides };
}

export function buildExtraHighDemandTemplates(base: ScanTemplate[]): {
  hbsTemplate: ScanTemplate;
  follicularTemplate: ScanTemplate;
  tvsPelvisTemplate: ScanTemplate;
  obsDopplerBppTemplate: ScanTemplate;
  chestPleuraTemplate: ScanTemplate;
} {
  const wa = base.find((t) => t.id === 'whole_abdomen')!;
  const la = base.find((t) => t.id === 'lower_abdomen')!;
  const pp = base.find((t) => t.id === 'pregnancy_profile')!;

  const hbsTemplate: ScanTemplate = {
    id: 'hbs',
    name: 'USG of Hepatobiliary System (HBS)',
    shortTitle: 'HBS / Upper Abdomen',
    category: 'Abdominal',
    kind: 'general',
    normalImpression: 'Normal sonographic study of Hepatobiliary System (HBS).',
    organs: [
      pickOrgan(wa, 'liver'),
      pickOrgan(wa, 'gall_bladder'),
      pickOrgan(wa, 'pancreas'),
      pickOrgan(wa, 'spleen'),
    ],
  };

  const follicularTemplate: ScanTemplate = {
    id: 'follicular_monitoring',
    name: 'USG of Follicular Monitoring / Ovulation Study',
    shortTitle: 'Follicular Monitoring',
    category: 'Pelvic',
    kind: 'general',
    normalImpression: 'Follicular monitoring study — correlate with cycle day.',
    organs: [
      {
        id: 'fm_uterus_et',
        label: 'Uterus & Endometrial Stripe (ET)',
        sexFilter: 'Female',
        sizePlaceholder: 'ET mm (e.g. 9.2 mm)',
        sizeUnitHint: 'mm',
        normalClassic:
          'Uterus is normal in size and homogeneous in myometrial echotexture. Endometrial stripe is central, regular, and trilaminar.',
        normalCompact: 'Normal uterus; central trilaminar endometrium.',
        rsnaPoints: [
          { label: 'Uterus', normalText: 'Normal size and myometrial echotexture' },
          { label: 'Endometrium (ET)', normalText: 'Central trilaminar pattern', isSizePoint: true },
        ],
        presets: [
          {
            id: 'fm_trilaminar_et',
            label: 'Receptive Trilaminar Endometrium',
            tier: 'quick',
            rsnaKey: 'Endometrium',
            exclusiveGroup: 'fm_et_state',
            keywords: ['trilaminar', 'triple line', 'et', 'receptive endometrium'],
            fields: [
              { key: 'size', label: 'ET', placeholder: '9.5', unit: 'mm', type: 'text', defaultValue: '' },
              {
                key: 'pattern',
                label: 'Pattern',
                type: 'select',
                options: ['trilaminar (triple-line)', 'homogeneous secretory (post-ovulatory)'],
                defaultValue: 'trilaminar (triple-line)',
              },
            ],
            findingTemplate:
              'Endometrium measures {size} mm in double-layer thickness and displays a {pattern} echo-pattern.',
            impressionTemplate: 'Endometrial thickness {size} mm ({pattern}).',
          },
          {
            id: 'fm_thin_et',
            label: 'Thin Endometrium (< 7 mm)',
            tier: 'quick',
            rsnaKey: 'Endometrium',
            exclusiveGroup: 'fm_et_state',
            keywords: ['thin endometrium', 'poor endometrial lining'],
            fields: [
              { key: 'size', label: 'ET', placeholder: '5.2', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Endometrial stripe appears thin measuring {size} mm.',
            impressionTemplate: 'Thin endometrium ({size} mm).',
          },
        ],
      },
      {
        id: 'fm_right_ovary',
        label: 'Right Ovary (Folliculometry)',
        sexFilter: 'Female',
        sizePlaceholder: 'Largest mm',
        normalClassic: 'Normal in size with small baseline antral follicles; no dominant follicle seen.',
        normalCompact: 'Small antral follicles; no dominant follicle on right.',
        rsnaPoints: [
          { label: 'Right Ovary', normalText: 'Small baseline follicles; no dominant follicle', isSizePoint: true },
        ],
        presets: [
          {
            id: 'fm_ro_dominant',
            label: 'Dominant Mature Follicle',
            tier: 'quick',
            rsnaKey: 'Dominant Follicle',
            exclusiveGroup: 'fm_ro_state',
            keywords: ['dominant follicle', 'mature follicle', 'graafian', 'preovulatory'],
            fields: [
              { key: 'size', label: 'Mean Dia.', placeholder: '19.5', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A well-defined, round, thin-walled dominant follicle measuring {size} mm is seen in the right ovary.',
            impressionTemplate: 'Right ovarian dominant follicle ({size} mm).',
          },
          {
            id: 'fm_ro_growing',
            label: 'Growing Follicle (Developing)',
            tier: 'quick',
            rsnaKey: 'Developing Follicle',
            exclusiveGroup: 'fm_ro_state',
            keywords: ['developing follicle', 'recruited follicle'],
            fields: [
              { key: 'size', label: 'Mean Dia.', placeholder: '14', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A developing follicle measuring {size} mm is noted in the right ovary.',
            impressionTemplate: 'Developing right ovarian follicle ({size} mm — interval follow-up advised).',
          },
          {
            id: 'fm_ro_ovulated',
            label: 'Evidence of Recent Ovulation (Corpus Luteum)',
            tier: 'quick',
            rsnaKey: 'Ovulation Status',
            exclusiveGroup: 'fm_ro_state',
            keywords: ['ovulated', 'ruptured follicle', 'corpus luteum', 'crenated'],
            fields: [
              { key: 'size', label: 'CL Size', placeholder: '16', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Previously noted dominant follicle has collapsed into a crenated thick-walled corpus luteum ({size} mm) in the right ovary, consistent with recent ovulation.',
            impressionTemplate: 'Sonographic features of recent ovulation from right ovary.',
          },
          {
            id: 'fm_ro_pco',
            label: 'PCO / Anovulatory Follicles',
            tier: 'advanced',
            rsnaKey: 'Morphology',
            exclusiveGroup: 'fm_ro_state',
            keywords: ['pcod', 'pcos', 'anovulatory', 'multiple small follicles'],
            findingTemplate:
              'Right ovary is mildly bulky with multiple small peripheral follicles (2–8 mm) and no dominant follicle.',
            impressionTemplate: 'Right polycystic morphology without dominant follicle.',
          },
          {
            id: 'fm_ro_luf',
            label: 'Luteinized Unruptured Follicle (LUF)',
            tier: 'advanced',
            rsnaKey: 'LUF',
            exclusiveGroup: 'fm_ro_state',
            keywords: ['luf', 'unruptured follicle', 'persistent cyst'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '28', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Persistent enlarged follicle ({size} mm) with thickened wall and fine internal reticular echoes in the right ovary, suggestive of luteinized unruptured follicle (LUF).',
            impressionTemplate: 'Suspected right luteinized unruptured follicle (LUF).',
          },
        ],
      },
      {
        id: 'fm_left_ovary',
        label: 'Left Ovary (Folliculometry)',
        sexFilter: 'Female',
        sizePlaceholder: 'Largest mm',
        normalClassic: 'Normal in size with small baseline antral follicles; no dominant follicle seen.',
        normalCompact: 'Small antral follicles; no dominant follicle on left.',
        rsnaPoints: [
          { label: 'Left Ovary', normalText: 'Small baseline follicles; no dominant follicle', isSizePoint: true },
        ],
        presets: [
          {
            id: 'fm_lo_dominant',
            label: 'Dominant Mature Follicle',
            tier: 'quick',
            rsnaKey: 'Dominant Follicle',
            exclusiveGroup: 'fm_lo_state',
            keywords: ['dominant follicle', 'mature follicle', 'left follicle'],
            fields: [
              { key: 'size', label: 'Mean Dia.', placeholder: '19.0', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A well-defined, round, thin-walled dominant follicle measuring {size} mm is seen in the left ovary.',
            impressionTemplate: 'Left ovarian dominant follicle ({size} mm).',
          },
          {
            id: 'fm_lo_growing',
            label: 'Growing Follicle (Developing)',
            tier: 'quick',
            rsnaKey: 'Developing Follicle',
            exclusiveGroup: 'fm_lo_state',
            keywords: ['developing follicle', 'growing follicle'],
            fields: [
              { key: 'size', label: 'Mean Dia.', placeholder: '14', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A developing follicle measuring {size} mm is noted in the left ovary.',
            impressionTemplate: 'Developing left ovarian follicle ({size} mm — interval follow-up advised).',
          },
          {
            id: 'fm_lo_ovulated',
            label: 'Evidence of Recent Ovulation (Corpus Luteum)',
            tier: 'quick',
            rsnaKey: 'Ovulation Status',
            exclusiveGroup: 'fm_lo_state',
            keywords: ['ovulated', 'ruptured follicle', 'corpus luteum'],
            fields: [
              { key: 'size', label: 'CL Size', placeholder: '16', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Previously noted dominant follicle has collapsed into a crenated thick-walled corpus luteum ({size} mm) in the left ovary, consistent with recent ovulation.',
            impressionTemplate: 'Sonographic features of recent ovulation from left ovary.',
          },
          {
            id: 'fm_lo_pco',
            label: 'PCO / Anovulatory Follicles',
            tier: 'advanced',
            rsnaKey: 'Morphology',
            exclusiveGroup: 'fm_lo_state',
            keywords: ['pcod', 'pcos', 'anovulatory'],
            findingTemplate:
              'Left ovary is mildly bulky with multiple small peripheral follicles (2–8 mm) and no dominant follicle.',
            impressionTemplate: 'Left polycystic morphology without dominant follicle.',
          },
        ],
      },
      {
        id: 'fm_pod',
        label: 'Pouch of Douglas (POD)',
        sexFilter: 'Female',
        normalClassic: 'No free fluid is seen in the Pouch of Douglas.',
        normalCompact: 'POD free of fluid.',
        rsnaPoints: [{ label: 'POD Fluid', normalText: 'No free fluid' }],
        presets: [
          {
            id: 'fm_pod_ovulatory',
            label: 'Minimal Ovulatory Free Fluid in POD',
            tier: 'quick',
            rsnaKey: 'POD Fluid',
            keywords: ['ovulatory fluid', 'free fluid', 'cul de sac'],
            findingTemplate:
              'Minimal physiological free fluid is noted in the Pouch of Douglas (supportive of recent follicular rupture / ovulation).',
            impressionTemplate: 'Minimal free fluid in POD.',
          },
        ],
      },
    ],
  };

  const obsDopplerBppTemplate: ScanTemplate = {
    id: 'obs_doppler_bpp',
    name: 'USG of Obstetric Colour Doppler & Biophysical Profile',
    shortTitle: 'Obs. Doppler & BPP',
    category: 'Obstetrics',
    kind: 'pregnancy_profile',
    normalImpression:
      'Single live intrauterine pregnancy with normal feto-placental colour Doppler indices and normal biophysical profile (8/8).',
    organs: [
      pickOrgan(pp, 'pp_fetus'),
      pickOrgan(pp, 'pp_presentation'),
      pickOrgan(pp, 'pp_placenta'),
      pickOrgan(pp, 'pp_liquor'),
      {
        id: 'dop_vessels',
        label: 'Feto-Placental & Maternal Colour Doppler',
        sizePlaceholder: 'UA PI / RI (opt)',
        normalClassic:
          'Umbilical artery shows normal forward end-diastolic blood flow with normal S/D ratio, RI, and PI for gestational age. Fetal middle cerebral artery (MCA) displays normal high-resistance waveform with preserved cerebroplacental ratio (CPR > 1.0). Uterine arteries show normal low-resistance flow without diastolic notching.',
        normalCompact:
          'Normal Umbilical Artery, MCA, and Uterine Artery Doppler waveforms; preserved CPR (> 1.0).',
        rsnaPoints: [
          { label: 'Umbilical Artery', normalText: 'Normal forward end-diastolic flow; normal PI & RI', isSizePoint: true },
          { label: 'Fetal MCA & CPR', normalText: 'Normal high-resistance flow; CPR > 1.0 (no brain-sparing)' },
          { label: 'Uterine Arteries', normalText: 'Normal low-resistance flow; no diastolic notch' },
        ],
        presets: [
          {
            id: 'dop_ua_increased',
            label: 'Increased Umbilical Artery Resistance (High PI / RI)',
            tier: 'quick',
            rsnaKey: 'Umbilical Artery',
            exclusiveGroup: 'dop_ua_flow',
            keywords: ['high pi', 'high sd ratio', 'placental insufficiency', 'increased resistance'],
            suggestedAdvice: ['Obstetrician review is advised.'],
            fields: [
              { key: 'pi', label: 'UA PI', placeholder: '1.42', type: 'text', defaultValue: '' },
              { key: 'sd', label: 'S/D', placeholder: '4.1', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Umbilical artery shows elevated impedance with reduced end-diastolic velocity (PI: {pi}, S/D: {sd}), suggestive of uteroplacental insufficiency.',
            impressionTemplate: 'Increased umbilical artery vascular resistance (uteroplacental insufficiency).',
          },
          {
            id: 'dop_brain_sparing',
            label: 'Brain-Sparing Effect (Low MCA PI / CPR < 1.0)',
            tier: 'quick',
            rsnaKey: 'Fetal MCA & CPR',
            keywords: ['brain sparing', 'cpr', 'cerebroplacental', 'low mca pi', 'redistribution'],
            suggestedAdvice: ['Obstetrician review is advised.'],
            fields: [
              { key: 'mcaPi', label: 'MCA PI', placeholder: '1.08', type: 'text', defaultValue: '' },
              { key: 'cpr', label: 'CPR', placeholder: '0.78', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Fetal middle cerebral artery shows vasodilatation with increased diastolic flow (MCA PI: {mcaPi}) and reduced cerebroplacental ratio (CPR: {cpr} < 1.0), indicating fetal cerebral redistribution (brain-sparing effect).',
            impressionTemplate: 'Fetal cerebral redistribution / brain-sparing effect (reduced CPR) — close obstetric surveillance advised.',
          },
          {
            id: 'dop_aedf',
            label: 'Absent End-Diastolic Flow in UA (AEDF)',
            tier: 'quick',
            rsnaKey: 'Umbilical Artery',
            exclusiveGroup: 'dop_ua_flow',
            keywords: ['aedf', 'absent end diastolic', 'severe placental insufficiency'],
            suggestedAdvice: ['Obstetrician review is advised.'],
            findingTemplate:
              'Absent end-diastolic flow (AEDF) is persistently noted in the umbilical artery, indicating severe feto-placental vascular compromise.',
            impressionTemplate: 'Absent end-diastolic flow (AEDF) in umbilical artery — URGENT obstetric evaluation advised.',
          },
          {
            id: 'dop_redf',
            label: 'Reversed End-Diastolic Flow in UA (REDF)',
            tier: 'advanced',
            rsnaKey: 'Umbilical Artery',
            exclusiveGroup: 'dop_ua_flow',
            keywords: ['redf', 'reversed end diastolic', 'critical fetal distress'],
            suggestedAdvice: ['Obstetrician review is advised.'],
            findingTemplate:
              'Reversed end-diastolic flow (REDF) is demonstrated in the umbilical artery, indicating critical feto-placental decompensation.',
            impressionTemplate: 'CRITICAL: Reversed end-diastolic flow (REDF) in umbilical artery — immediate obstetric intervention advised.',
          },
          {
            id: 'dop_uta_notch',
            label: 'Uterine Artery Diastolic Notching',
            tier: 'advanced',
            rsnaKey: 'Uterine Arteries',
            keywords: ['uterine artery notch', 'preeclampsia', 'pi'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Bilateral', 'Right', 'Left'], defaultValue: 'Bilateral' },
            ],
            findingTemplate:
              '{side} uterine artery Doppler demonstrates high-resistance waveform with persistent early diastolic notching.',
            impressionTemplate: '{side} uterine artery diastolic notching (increased risk of pre-eclampsia / FGR).',
          },
        ],
      },
      {
        id: 'dop_bpp',
        label: 'Biophysical Profile (Manning Score)',
        sizePlaceholder: 'Score (e.g. 8/8)',
        normalClassic:
          'Normal fetal breathing movements, gross body movements, fetal tone, and adequate amniotic fluid pocket — Biophysical Profile (Manning) score: 8/8.',
        normalCompact: 'Biophysical Profile (Manning) score: 8/8 (normal).',
        rsnaPoints: [
          { label: 'BPP Score', normalText: '8/8 — Normal fetal breathing, movements, tone, and liquor', isSizePoint: true },
        ],
        presets: [
          {
            id: 'bpp_equivocal',
            label: 'Equivocal Biophysical Profile (6/8)',
            tier: 'quick',
            rsnaKey: 'BPP Score',
            exclusiveGroup: 'bpp_state',
            keywords: ['bpp 6/8', 'manning 6', 'equivocal bpp'],
            fields: [
              { key: 'score', label: 'Score', type: 'select', options: ['6/8', '6/10'], defaultValue: '6/8' },
              {
                key: 'param',
                label: 'Reduced Parameter',
                type: 'select',
                options: ['absent fetal breathing episode during 30-min observation', 'reduced amniotic fluid pocket (< 2 cm)', 'reduced gross fetal movements'],
                defaultValue: 'absent fetal breathing episode during 30-min observation',
              },
            ],
            findingTemplate:
              'Biophysical Profile (Manning) score is {score} ({param}).',
            impressionTemplate: 'Equivocal Biophysical Profile ({score} — correlate with CTG/NST).',
          },
          {
            id: 'bpp_low',
            label: 'Abnormal / Low Biophysical Profile (≤ 4/8)',
            tier: 'quick',
            rsnaKey: 'BPP Score',
            exclusiveGroup: 'bpp_state',
            keywords: ['bpp 4/8', 'bpp 2/8', 'low bpp', 'fetal compromise'],
            fields: [
              { key: 'score', label: 'Score', type: 'select', options: ['4/8', '2/8', '0/8'], defaultValue: '4/8' },
            ],
            findingTemplate:
              'Markedly reduced fetal biophysical activity — Biophysical Profile (Manning) score: {score}.',
            impressionTemplate: 'Low Biophysical Profile ({score}) — URGENT obstetric evaluation & CTG advised.',
          },
        ],
      },
    ],
  };

  const chestPleuraTemplate: ScanTemplate = {
    id: 'chest_pleura',
    name: 'USG of Chest / Bilateral Pleural Spaces',
    shortTitle: 'Chest / Pleural Spaces',
    category: 'Abdominal',
    kind: 'general',
    normalImpression: 'Normal sonographic study of bilateral pleural spaces (no pleural effusion).',
    organs: [
      {
        id: 'ch_right',
        label: 'Right Hemithorax & Pleural Space',
        normalClassic:
          'No pleural effusion or pleural thickening is seen in the right pleural space. Basal lung sliding and right hemidiaphragmatic excursion appear normal.',
        normalCompact: 'No right pleural effusion; normal diaphragmatic excursion.',
        rsnaPoints: [
          { label: 'Right Pleural Space', normalText: 'Clear, no effusion or pleural thickening' },
          { label: 'Lung Base & Diaphragm', normalText: 'Normal lung sliding and diaphragmatic movement' },
        ],
        presets: [
          {
            id: 'ch_r_effusion',
            label: 'Right Pleural Effusion (Volume ml)',
            tier: 'quick',
            rsnaKey: 'Right Pleural Space',
            exclusiveGroup: 'ch_r_fluid',
            keywords: ['right pleural effusion', 'pleural fluid', 'aspiration marking', 'thoracentesis'],
            fields: [
              { key: 'grade', label: 'Grade', type: 'select', options: ['Minimal', 'Mild', 'Moderate', 'Gross / Massive'], defaultValue: 'Moderate' },
              { key: 'vol', label: 'Approx. Vol', placeholder: '380', unit: 'ml', type: 'text', defaultValue: '' },
              { key: 'mark', label: 'Site Marking', type: 'select', options: ['free-flowing', 'site marked on skin for diagnostic/therapeutic aspiration'], defaultValue: 'free-flowing' },
            ],
            findingTemplate:
              '{grade} anechoic pleural effusion (approx. volume {vol} ml; {mark}) is noted in the right pleural space with underlying basal compressive atelectasis.',
            impressionTemplate: '{grade} right pleural effusion (approx. {vol} ml).',
          },
          {
            id: 'ch_r_loculated',
            label: 'Loculated / Septated Effusion (Empyema)',
            tier: 'quick',
            rsnaKey: 'Right Pleural Space',
            exclusiveGroup: 'ch_r_fluid',
            keywords: ['empyema', 'loculated effusion', 'fibrin', 'septated pleural', 'tb effusion'],
            fields: [
              { key: 'vol', label: 'Approx. Vol', placeholder: '250', unit: 'ml', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Complex multiloculated pleural collection with thick internal fibrinous septations and echogenic debris (approx. volume {vol} ml) is noted in the right pleural space, suggestive of exudative effusion / empyema.',
            impressionTemplate: 'Right loculated / septated pleural effusion (exudative / empyema — clinical correlation advised).',
          },
          {
            id: 'ch_r_consolidation',
            label: 'Right Basal Lung Consolidation',
            tier: 'advanced',
            rsnaKey: 'Lung Base',
            keywords: ['pneumonia', 'consolidation', 'hepatization', 'air bronchogram'],
            findingTemplate:
              "Subpleural tissue-like echogenicity ('hepatization') with dynamic punctate/linear echogenic air bronchograms is noted at the right lung base, consistent with basal consolidation.",
            impressionTemplate: 'Right basal lung consolidation (correlate with chest X-ray).',
          },
        ],
      },
      {
        id: 'ch_left',
        label: 'Left Hemithorax & Pleural Space',
        normalClassic:
          'No pleural effusion or pleural thickening is seen in the left pleural space. Basal lung sliding and left hemidiaphragmatic excursion appear normal.',
        normalCompact: 'No left pleural effusion; normal diaphragmatic excursion.',
        rsnaPoints: [
          { label: 'Left Pleural Space', normalText: 'Clear, no effusion or pleural thickening' },
          { label: 'Lung Base & Diaphragm', normalText: 'Normal lung sliding and diaphragmatic movement' },
        ],
        presets: [
          {
            id: 'ch_l_effusion',
            label: 'Left Pleural Effusion (Volume ml)',
            tier: 'quick',
            rsnaKey: 'Left Pleural Space',
            exclusiveGroup: 'ch_l_fluid',
            keywords: ['left pleural effusion', 'pleural fluid', 'aspiration marking'],
            fields: [
              { key: 'grade', label: 'Grade', type: 'select', options: ['Minimal', 'Mild', 'Moderate', 'Gross / Massive'], defaultValue: 'Moderate' },
              { key: 'vol', label: 'Approx. Vol', placeholder: '350', unit: 'ml', type: 'text', defaultValue: '' },
              { key: 'mark', label: 'Site Marking', type: 'select', options: ['free-flowing', 'site marked on skin for diagnostic/therapeutic aspiration'], defaultValue: 'free-flowing' },
            ],
            findingTemplate:
              '{grade} anechoic pleural effusion (approx. volume {vol} ml; {mark}) is noted in the left pleural space with underlying basal compressive atelectasis.',
            impressionTemplate: '{grade} left pleural effusion (approx. {vol} ml).',
          },
          {
            id: 'ch_l_loculated',
            label: 'Loculated / Septated Effusion (Empyema)',
            tier: 'quick',
            rsnaKey: 'Left Pleural Space',
            exclusiveGroup: 'ch_l_fluid',
            keywords: ['empyema', 'loculated effusion', 'septated'],
            fields: [
              { key: 'vol', label: 'Approx. Vol', placeholder: '220', unit: 'ml', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Complex multiloculated pleural collection with internal fibrinous septations and echogenic debris (approx. volume {vol} ml) is noted in the left pleural space, suggestive of exudative effusion / empyema.',
            impressionTemplate: 'Left loculated / septated pleural effusion (exudative / empyema).',
          },
          {
            id: 'ch_l_consolidation',
            label: 'Left Basal Lung Consolidation',
            tier: 'advanced',
            rsnaKey: 'Lung Base',
            keywords: ['pneumonia', 'consolidation', 'hepatization'],
            findingTemplate:
              "Subpleural tissue-like echogenicity ('hepatization') with dynamic echogenic air bronchograms is noted at the left lung base, consistent with basal consolidation.",
            impressionTemplate: 'Left basal lung consolidation (correlate with chest X-ray).',
          },
        ],
      },
    ],
  };

  const tvsPelvisTemplate: ScanTemplate = {
    id: 'tvs_pelvis',
    name: 'USG of Pelvis (TVS — Transvaginal)',
    shortTitle: 'TVS Pelvis',
    category: 'Pelvic',
    kind: 'general',
    normalImpression: 'Normal transvaginal pelvic sonographic study.',
    organs: [
      pickOrgan(la, 'la_uterus', {
        label: 'Uterus & Endometrium (TVS)',
        normalClassic:
          'Transvaginal scan performed with empty urinary bladder using high-frequency endovaginal probe. Uterus is {{sizeClause}}, anteverted with homogeneous myometrium and regular central endometrial stripe. No focal myometrial mass.',
        normalCompact:
          'TVS (empty bladder): Uterus {{sizeClause}}; anteverted; homogeneous myometrium; regular central endometrial stripe.',
      }),
      pickOrgan(la, 'la_right_ovary', {
        label: 'Right Ovary & Adnexa (TVS)',
        normalClassic:
          'Right ovary is {{sizeClause}} with normal baseline antral follicles. No adnexal cyst or mass seen.',
        normalCompact: 'Right ovary {{sizeClause}}; normal baseline follicles; no cyst/mass.',
      }),
      pickOrgan(la, 'la_left_ovary', {
        label: 'Left Ovary & Adnexa (TVS)',
        normalClassic:
          'Left ovary is {{sizeClause}} with normal baseline antral follicles. No adnexal cyst or mass seen.',
        normalCompact: 'Left ovary {{sizeClause}}; normal baseline follicles; no cyst/mass.',
      }),
      pickOrgan(la, 'la_pod_rif', {
        label: 'Pouch of Douglas (POD) & Cervix',
        normalClassic:
          'Pouch of Douglas is clear with no free fluid. Cervical canal and internal os appear unremarkable.',
        normalCompact: 'POD clear (no free fluid); cervix unremarkable.',
      }),
    ],
  };

  return {
    hbsTemplate,
    follicularTemplate,
    tvsPelvisTemplate,
    obsDopplerBppTemplate,
    chestPleuraTemplate,
  };
}
