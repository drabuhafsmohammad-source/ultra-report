import type { AbnormalPreset } from '../types/usg';

/**
 * Parameterized pathology preset builders shared across `whole_abdomen`, `kub_pvr`,
 * and `lower_abdomen` to keep clinical wording consistent without duplication.
 */

export function buildUnilateralKidneyPresets(side: 'Right' | 'Left'): AbnormalPreset[] {
  const prefix = side === 'Right' ? 'rk' : 'lk';
  const sideLower = side.toLowerCase();

  return [
    {
      id: `${prefix}_rpd`,
      label: 'Renal Parenchymal Disease (Gr-I / II / III)',
      tier: 'quick',
      rsnaKey: 'Parenchyma',
      exclusiveGroup: `${prefix}_parenchyma`,
      keywords: ['rpd', 'ckd', 'echogenic kidney', 'cmd'],
      fields: [
        {
          key: 'grade',
          label: 'Grade',
          type: 'select',
          options: ['Grade I', 'Grade II', 'Grade III'],
          defaultValue: 'Grade I',
        },
        {
          key: 'cmd',
          label: 'CMD',
          type: 'select',
          options: ['maintained', 'reduced'],
          defaultValue: 'reduced',
        },
      ],
      findingTemplate: `The ${sideLower} kidney shows {{grade}} increased cortical echogenicity with {{cmd}} corticomedullary differentiation.`,
      impressionTemplate: `{{grade}} ${sideLower} renal parenchymal disease`,
    },
    {
      id: `${prefix}_aml`,
      label: 'Angiomyolipoma (AML)',
      tier: 'advanced',
      rsnaKey: 'Focal Lesion',
      keywords: ['aml', 'hyperechoic renal lesion'],
      fields: [
        {
          key: 'size',
          label: 'Size',
          placeholder: '14',
          unit: 'mm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate: `A well-defined hyperechoic cortical lesion measuring {{size}} mm is seen in the ${sideLower} kidney, likely angiomyolipoma.`,
      impressionTemplate: `Likely ${sideLower} renal angiomyolipoma`,
    },
    {
      id: `${prefix}_hun`,
      label: 'Hydroureteronephrosis',
      tier: 'advanced',
      rsnaKey: 'PCS',
      exclusiveGroup: `${prefix}_pcs`,
      keywords: ['hun', 'hdun', 'dilated ureter', 'hydroureter'],
      fields: [
        {
          key: 'grade',
          label: 'Severity',
          type: 'select',
          options: ['Mild', 'Moderate', 'Severe'],
          defaultValue: 'Mild',
        },
        {
          key: 'size',
          label: 'Ureter',
          placeholder: '7',
          unit: 'mm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate: `{{grade}} hydronephrosis with dilated proximal ureter ({{size}} mm) is seen in the ${sideLower} kidney.`,
      impressionTemplate: `{{grade}} ${sideLower} hydroureteronephrosis`,
    },
    {
      id: `${prefix}_ectopic`,
      label: 'Ectopic / Pelvic Kidney',
      tier: 'advanced',
      rsnaKey: 'Position',
      keywords: ['empty renal fossa', 'iliac', 'pelvic kidney'],
      findingTemplate: `The ${sideLower} renal fossa is empty; the ${sideLower} kidney is located in the pelvic or iliac region.`,
      impressionTemplate: `${side} ectopic kidney`,
    },
    {
      id: `${prefix}_contracted`,
      label: 'Contracted / Shrunken Kidney',
      tier: 'advanced',
      rsnaKey: 'Size & Parenchyma',
      exclusiveGroup: `${prefix}_parenchyma`,
      keywords: ['small kidney', 'end stage', 'esrd', 'shrunken'],
      fields: [
        {
          key: 'size',
          label: 'Length',
          placeholder: '7.2',
          unit: 'cm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate: `The ${sideLower} kidney is small and contracted (measuring {{size}} cm) with increased echogenicity and loss of CMD.`,
      impressionTemplate: `${side} contracted kidney`,
    },
    {
      id: `${prefix}_mass`,
      label: 'Renal Mass / SOL',
      tier: 'advanced',
      rsnaKey: 'Focal Lesion',
      keywords: ['rcc', 'tumor', 'sol', 'renal cell'],
      suggestedAdvice: ['Further evaluation with CT or MRI is advised.'],
      fields: [
        {
          key: 'size',
          label: 'Size',
          placeholder: '4.2',
          unit: 'cm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate: `A heterogeneous focal mass lesion measuring {{size}} cm is noted in the ${sideLower} kidney.`,
      impressionTemplate: `${side} renal mass (CT evaluation advised)`,
    },
    {
      id: `${prefix}_staghorn`,
      label: 'Staghorn Calculus',
      tier: 'advanced',
      rsnaKey: 'Calculus',
      keywords: ['staghorn', 'branched calculus', 'pelvicalyceal stone'],
      suggestedAdvice: ['Correlate with renal function tests (RFT).', 'Urine R/M/E & C/S correlation is advised.'],
      fields: [
        { key: 'size', label: 'Span', placeholder: '34', unit: 'mm', type: 'text', defaultValue: '' },
      ],
      findingTemplate: `A large branched echogenic staghorn calculus measuring {{size}} mm with dense posterior acoustic shadowing is seen filling the ${sideLower} renal pelvicalyceal system.`,
      impressionTemplate: `${side} staghorn renal calculus`,
    },
    {
      id: `${prefix}_pyelo`,
      label: 'Acute Pyelonephritis / Pyonephrosis',
      tier: 'advanced',
      rsnaKey: 'Parenchyma & PCS',
      keywords: ['pyelonephritis', 'pyonephrosis', 'uti', 'infected kidney', 'debris'],
      suggestedAdvice: ['Urine R/M/E & C/S correlation is advised.', 'Correlate with renal function tests (RFT).'],
      fields: [
        {
          key: 'variant',
          label: 'Type',
          type: 'select',
          options: ['edematous bulky parenchyma (acute pyelonephritis)', 'dilated PCS with internal echogenic debris (pyonephrosis)'],
          defaultValue: 'edematous bulky parenchyma (acute pyelonephritis)',
        },
      ],
      findingTemplate: `The ${sideLower} kidney shows {{variant}}.`,
      impressionTemplate: `Features suggestive of ${sideLower} renal infection — {{variant}}`,
    },
    {
      id: `${prefix}_adpkd`,
      label: 'Polycystic Kidney Disease (ADPKD)',
      tier: 'advanced',
      rsnaKey: 'Parenchyma',
      exclusiveGroup: `${prefix}_parenchyma`,
      keywords: ['adpkd', 'pkd', 'polycystic kidney', 'multiple cysts'],
      suggestedAdvice: ['Correlate with renal function tests (RFT).'],
      findingTemplate: `The ${sideLower} kidney is enlarged and replaced by innumerable variable-sized anechoic cortical and medullary cysts distorting normal parenchyma.`,
      impressionTemplate: `${side} polycystic kidney disease (ADPKD)`,
    },
    {
      id: `${prefix}_duplex`,
      label: 'Duplex Kidney / Bifid Renal Pelvis',
      tier: 'advanced',
      rsnaKey: 'Variant',
      keywords: ['duplex', 'bifid pelvis', 'double collecting', 'horseshoe'],
      findingTemplate: `The ${sideLower} kidney shows two separate central echogenic sinus complexes separated by a parenchymal bridge, consistent with duplex collecting system / bifid renal pelvis.`,
      impressionTemplate: `${side} duplex renal collecting system`,
    },
    {
      id: `${prefix}_post_neph`,
      label: 'Post-Nephrectomy Status (Absent Kidney)',
      tier: 'advanced',
      rsnaKey: 'Status',
      incompatibleWith: [`${prefix}_rpd`, `${prefix}_aml`, `${prefix}_hun`, `${prefix}_contracted`, `${prefix}_mass`, `${prefix}_staghorn`, `${prefix}_pyelo`, `${prefix}_adpkd`],
      keywords: ['nephrectomy', 'absent kidney', 'solitary kidney', 'operated'],
      findingTemplate: `The ${sideLower} kidney is not visualized in the renal fossa (consistent with post-nephrectomy status).`,
      impressionTemplate: `${side} post-nephrectomy status`,
    },
  ];
}

export function buildBladderDiverticulumPreset(
  prefix: 'ub' | 'kub' | 'la',
  foleyId: string
): AbnormalPreset {
  return {
    id: `${prefix}_diverticulum`,
    label: 'Trabeculated Bladder / Diverticulum',
    tier: 'advanced',
    rsnaKey: 'Wall & Contour',
    incompatibleWith: [foleyId],
    keywords: ['trabeculation', 'diverticulum', 'outlet obstruction', 'boo'],
    fields: [
      {
        key: 'variant',
        label: 'Feature',
        type: 'select',
        options: ['trabeculated wall', 'trabeculated wall with bladder diverticulum'],
        defaultValue: 'trabeculated wall with bladder diverticulum',
      },
      {
        key: 'size',
        label: 'Diverticulum / Wall',
        placeholder: '22',
        unit: 'mm',
        type: 'text',
        defaultValue: '',
      },
    ],
    findingTemplate:
      'Urinary bladder shows diffusely thickened, {variant}{diverticulumDetail}, suggestive of chronic bladder outlet obstruction.',
    impressionTemplate: 'Trabeculated urinary bladder (rule out bladder outlet obstruction).',
  };
}

export function buildBladderParityPresets(
  prefix: 'kub' | 'la',
  existingIds: { cystitisId: string; stoneId?: string },
  options: { includeStone: boolean; includePvr: boolean }
): AbnormalPreset[] {
  const foleyId = `${prefix}_foley`;
  const massId = `${prefix}_mass`;
  const divId = `${prefix}_diverticulum`;
  const stoneId = existingIds.stoneId || `${prefix}_stone`;
  const pvrId = `${prefix}_pvr`;

  const activeIds = [existingIds.cystitisId, stoneId, massId, divId];
  if (options.includePvr) activeIds.push(pvrId);

  const presets: AbnormalPreset[] = [];

  if (options.includeStone) {
    presets.push({
      id: stoneId,
      label: 'Vesical Calculus',
      tier: 'quick',
      rsnaKey: 'Calculus',
      incompatibleWith: [foleyId],
      keywords: ['bladder stone', 'stone', 'vesical calculus'],
      fields: [
        {
          key: 'size',
          label: 'Size',
          placeholder: '10',
          unit: 'mm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate:
        'A mobile echogenic calculus measuring {size} mm with posterior shadowing is seen within the urinary bladder.',
      impressionTemplate: 'Vesical calculus ({size} mm).',
    });
  }

  if (options.includePvr) {
    presets.push({
      id: pvrId,
      label: 'Significant PVR',
      tier: 'quick',
      rsnaKey: 'PVR',
      incompatibleWith: [foleyId],
      keywords: ['post void residual', 'retention', 'residual urine'],
      fields: [
        {
          key: 'size',
          label: 'PVR',
          placeholder: '85',
          unit: 'ml',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate: 'Significant post-void residual urine ({size} ml) is noted.',
      impressionTemplate: 'Significant post-void residual urine.',
    });
  }

  presets.push(
    {
      id: massId,
      label: 'Bladder Mass / Polyp',
      tier: 'advanced',
      rsnaKey: 'Lumen',
      incompatibleWith: [foleyId],
      keywords: ['tcc', 'growth', 'tumor', 'polypoid'],
      fields: [
        {
          key: 'size',
          label: 'Size',
          placeholder: '18',
          unit: 'mm',
          type: 'text',
          defaultValue: '',
        },
        {
          key: 'wall',
          label: 'Wall',
          type: 'select',
          options: ['posterior', 'right lateral', 'left lateral', 'anterior', 'base'],
          defaultValue: 'posterior',
        },
      ],
      findingTemplate:
        'A focal echogenic soft tissue mass or polypoid lesion measuring {size} mm is seen projecting from the {wall} wall of the bladder.',
      impressionTemplate: 'Urinary bladder mass (cystoscopy advised).',
    },
    buildBladderDiverticulumPreset(prefix, foleyId),
    {
      id: `${prefix}_clots`,
      label: 'Intraluminal Blood Clots / Hematoma',
      tier: 'advanced',
      rsnaKey: 'Lumen',
      incompatibleWith: [foleyId],
      keywords: ['hematuria', 'clot retention', 'blood clot', 'echogenic mass'],
      fields: [{ key: 'size', label: 'Size', placeholder: '28', unit: 'mm', type: 'text', defaultValue: '' }],
      findingTemplate:
        'Mobile, avascular heterogeneous echogenic blood clots (measuring up to {size} mm) are seen within the urinary bladder lumen.',
      impressionTemplate: 'Intraluminal urinary bladder blood clots.',
    },
    {
      id: `${prefix}_ureterocele`,
      label: 'Ureterocele',
      tier: 'advanced',
      rsnaKey: 'VUJ / Trigone',
      incompatibleWith: [foleyId],
      keywords: ['cobra head', 'ureterocele', 'vuj cyst'],
      fields: [
        { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
        { key: 'size', label: 'Size', placeholder: '14', unit: 'mm', type: 'text', defaultValue: '' },
      ],
      findingTemplate:
        'A thin-walled cystic dilatation ({size} mm) of the intravesical distal ureter is seen at the {side} vesicoureteric junction, consistent with ureterocele.',
      impressionTemplate: '{side} ureterocele.',
    },
    {
      id: `${prefix}_retention`,
      label: 'Overdistended Bladder / Urinary Retention',
      tier: 'advanced',
      rsnaKey: 'Volume',
      incompatibleWith: [foleyId],
      keywords: ['acute retention', 'neurogenic bladder', 'overdistended'],
      fields: [{ key: 'vol', label: 'Volume', placeholder: '750', unit: 'ml', type: 'text', defaultValue: '' }],
      findingTemplate:
        'Urinary bladder is grossly overdistended reaching the umbilical/suprapubic level (estimated volume {vol} ml), suggestive of urinary retention.',
      impressionTemplate: 'Grossly overdistended urinary bladder (urinary retention).',
    },
    {
      id: foleyId,
      label: "Foley's Catheter In-Situ",
      tier: 'advanced',
      rsnaKey: 'Status',
      incompatibleWith: activeIds,
      keywords: ['catheter', 'bulb', 'foley'],
      findingTemplate: "Urinary bladder is empty with Foley's catheter bulb seen in situ.",
      impressionTemplate: "Foley's catheter in situ.",
    }
  );

  return presets;
}

export function buildProstateExtraPresets(
  prefix: 'pros' | 'kub_pros' | 'la_pros',
  options: { includeCalcification: boolean; incompatibleBaseIds: string[] }
): AbnormalPreset[] {
  const postTurpId = `${prefix}_post_turp`;
  const cystId = `${prefix}_cyst`;
  const calcId = `${prefix}_calc`;
  const presets: AbnormalPreset[] = [];

  if (options.includeCalcification) {
    presets.push({
      id: calcId,
      label: 'Prostatic Calcification',
      tier: 'quick',
      rsnaKey: 'Parenchyma',
      incompatibleWith: [postTurpId],
      keywords: ['calculi', 'corpora amylacea', 'calcific'],
      findingTemplate: 'Few tiny echogenic calcific foci are noted within the prostate parenchyma.',
      impressionTemplate: 'Prostatic calcifications.',
    });
  }

  presets.push(
    {
      id: cystId,
      label: 'Prostatic / Utricle Cyst',
      tier: 'advanced',
      rsnaKey: 'Parenchyma',
      incompatibleWith: [postTurpId],
      keywords: ['prostate cyst', 'utricle cyst', 'mullerian cyst'],
      fields: [
        {
          key: 'size',
          label: 'Size',
          placeholder: '12',
          unit: 'mm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate: 'A small well-defined anechoic prostatic cyst measuring {size} mm is noted.',
      impressionTemplate: 'Prostatic cyst.',
    },
    {
      id: postTurpId,
      label: 'Post-TURP Status',
      tier: 'advanced',
      rsnaKey: 'Status',
      incompatibleWith: [...options.incompatibleBaseIds, cystId, ...(options.includeCalcification ? [calcId] : [])],
      keywords: ['turp', 'prostatectomy', 'resection defect'],
      findingTemplate:
        'Prostate shows a wide, open prostatic urethra / TURP defect at the bladder neck consistent with post-TURP status.',
      impressionTemplate: 'Post-TURP status.',
    }
  );

  return presets;
}

export function buildUterusExtraPresets(
  prefix: 'ut' | 'la',
  options: { includePostHyst: boolean; existingActiveIds: string[] }
): AbnormalPreset[] {
  const postHystId = `${prefix}_post_hyst`;
  const prolapseId = `${prefix}_prolapse`;
  const retroId = `${prefix}_retroverted`;
  const polypId = `${prefix}_endo_polyp`;
  const thickId = `${prefix}_endo_thick`;
  const iucdId = `${prefix}_iucd`;
  const anomalyId = `${prefix}_anomaly`;
  const nabothianId = `${prefix}_nabothian`;
  const pyometraId = `${prefix}_pyometra`;

  const extraActiveIds = [
    prolapseId,
    retroId,
    polypId,
    thickId,
    iucdId,
    anomalyId,
    nabothianId,
    pyometraId,
  ];

  const presets: AbnormalPreset[] = [
    {
      id: prolapseId,
      label: 'Low-Lying / Prolapsed Uterus',
      tier: 'quick',
      rsnaKey: 'Position & Descent',
      keywords: ['prolapse', 'low lying', 'low-lying', 'procidentia', 'descent', 'uv prolapse'],
      fields: [
        {
          key: 'grade',
          label: 'Degree',
          type: 'select',
          options: [
            'Low-lying uterus (mild pelvic descent)',
            'Grade I uterovaginal prolapse',
            'Grade II uterovaginal prolapse',
            'Grade III uterovaginal prolapse (procidentia)',
          ],
          defaultValue: 'Low-lying uterus (mild pelvic descent)',
        },
      ],
      incompatibleWith: [postHystId],
      findingTemplate:
        'Uterus appears low-lying in the pelvis with downward cervical descent ({grade}).',
      impressionTemplate: '{grade} (clinical POP-Q correlation advised).',
    },
    {
      id: retroId,
      label: 'Retroverted Uterus',
      tier: 'advanced',
      rsnaKey: 'Position',
      keywords: ['rvf', 'retroflexed', 'retroverted', 'retroversion'],
      incompatibleWith: [postHystId],
      findingTemplate: 'Uterus is retroverted in position with normal size and homogeneous myometrium.',
      impressionTemplate: 'Retroverted uterus.',
    },
    {
      id: polypId,
      label: 'Endometrial Polyp',
      tier: 'advanced',
      rsnaKey: 'Endometrium',
      keywords: ['polyp', 'aub', 'endometrial lesion'],
      incompatibleWith: [postHystId],
      fields: [
        {
          key: 'size',
          label: 'Size',
          placeholder: '12',
          unit: 'mm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate:
        'A well-defined focal echogenic lesion measuring {size} mm is seen within the endometrial cavity, suggestive of endometrial polyp.',
      impressionTemplate: 'Endometrial polyp.',
    },
    {
      id: thickId,
      label: 'Thickened Endometrium / Hyperplasia',
      tier: 'advanced',
      rsnaKey: 'Endometrium',
      keywords: ['endometrial hyperplasia', 'thick endometrium', 'pmp', 'et'],
      incompatibleWith: [postHystId],
      fields: [
        {
          key: 'size',
          label: 'ET',
          placeholder: '16',
          unit: 'mm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate:
        'Endometrial stripe is diffusely thickened and echogenic (measuring {size} mm) with cystic spaces, suggestive of endometrial hyperplasia.',
      impressionTemplate: 'Thickened endometrium (clinical correlation advised).',
    },
    {
      id: iucdId,
      label: 'IUCD In-Situ',
      tier: 'advanced',
      rsnaKey: 'Endometrium',
      keywords: ['cu-t', 'copper t', 'iud', 'coil', 'contraceptive'],
      incompatibleWith: [postHystId],
      fields: [
        {
          key: 'position',
          label: 'Position',
          type: 'select',
          options: [
            'normally sited in the upper endometrial cavity',
            'low-lying (displaced toward the lower uterine segment)',
          ],
          defaultValue: 'normally sited in the upper endometrial cavity',
        },
      ],
      findingTemplate:
        'An echogenic intrauterine contraceptive device (IUCD) is visualized {position}.',
      impressionTemplate: 'IUCD in situ ({position}).',
    },
    {
      id: anomalyId,
      label: 'Congenital Uterine Anomaly',
      tier: 'advanced',
      rsnaKey: 'Morphology',
      keywords: ['bicornuate', 'septate', 'arcuate', 'mullerian'],
      incompatibleWith: [postHystId],
      fields: [
        {
          key: 'variant',
          label: 'Type',
          type: 'select',
          options: ['bicornuate', 'septate', 'arcuate'],
          defaultValue: 'bicornuate',
        },
      ],
      findingTemplate:
        'Uterine fundus and endometrial cavity appear duplicated or indented, suggestive of a {variant} uterus.',
      impressionTemplate: 'Congenital uterine anomaly ({variant} uterus).',
    },
    {
      id: nabothianId,
      label: 'Nabothian Cyst(s)',
      tier: 'advanced',
      rsnaKey: 'Cervix',
      keywords: ['cervical cyst', 'nabothian', 'cervix'],
      incompatibleWith: [postHystId],
      fields: [
        {
          key: 'size',
          label: 'Largest',
          placeholder: '8',
          unit: 'mm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate:
        'Small well-defined anechoic Nabothian cyst(s) (measuring up to {size} mm) are noted in the uterine cervix.',
      impressionTemplate: 'Nabothian cyst(s) in the cervix.',
    },
    {
      id: pyometraId,
      label: 'Pyometra / Hematometra',
      tier: 'advanced',
      rsnaKey: 'Endometrium',
      keywords: ['fluid in cavity', 'hematometra', 'pyometra', 'endometrial collection'],
      incompatibleWith: [postHystId],
      fields: [
        {
          key: 'collectionType',
          label: 'Fluid',
          type: 'select',
          options: [
            'echogenic fluid with debris (pyometra)',
            'anechoic fluid collection (hematometra)',
          ],
          defaultValue: 'echogenic fluid with debris (pyometra)',
        },
        {
          key: 'size',
          label: 'AP Distension',
          placeholder: '18',
          unit: 'mm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate:
        'Endometrial cavity is distended (AP: {size} mm) with {collectionType}.',
      impressionTemplate: 'Endometrial cavity distension — {collectionType}.',
    },
    {
      id: `${prefix}_multi_fibroid`,
      label: 'Multiple Uterine Fibroids',
      tier: 'quick',
      rsnaKey: 'Myometrium',
      keywords: ['multiple myomas', 'fibroids', 'leiomyomas', 'multinodular uterus'],
      incompatibleWith: [postHystId],
      fields: [
        {
          key: 'type',
          label: 'Predominant',
          type: 'select',
          options: ['intramural', 'intramural and subserosal', 'intramural and submucosal'],
          defaultValue: 'intramural',
        },
        {
          key: 'size',
          label: 'Largest',
          placeholder: '4.2',
          unit: 'cm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate:
        'Uterus is bulky with heterogeneous nodular contour showing multiple hypoechoic {type} fibroids (largest measuring {size} cm).',
      impressionTemplate: 'Multiple uterine fibroids (largest {size} cm).',
    },
    {
      id: `${prefix}_atrophic`,
      label: 'Small Atrophic (Postmenopausal) Uterus',
      tier: 'advanced',
      rsnaKey: 'Size',
      keywords: ['senile', 'atrophic', 'postmenopausal', 'small uterus'],
      incompatibleWith: [postHystId],
      fields: [{ key: 'size', label: 'Size', placeholder: '4.6 x 2.2', unit: 'cm', type: 'text', defaultValue: '' }],
      findingTemplate:
        'Uterus is small and involuted (measuring {size} cm) with thin linear endometrial echo (< 4 mm), consistent with postmenopausal status.',
      impressionTemplate: 'Postmenopausal / senile atrophic uterus.',
    },
    {
      id: `${prefix}_cx_mass`,
      label: 'Bulky Heterogeneous Cervix / Cervical Mass',
      tier: 'advanced',
      rsnaKey: 'Cervix',
      keywords: ['ca cervix', 'cervical mass', 'cervical growth', 'cervicitis'],
      incompatibleWith: [postHystId],
      suggestedAdvice: ['Clinical correlation is advised.', 'Further evaluation with CT or MRI is advised.'],
      fields: [{ key: 'size', label: 'Size', placeholder: '3.6 x 3.1', unit: 'cm', type: 'text', defaultValue: '' }],
      findingTemplate:
        'Uterine cervix is bulky and irregular with a heterogeneous hypoechoic mass lesion measuring {size} cm.',
      impressionTemplate: 'Suspicious cervical mass lesion (per speculum examination, biopsy & MRI pelvis advised).',
    },
    {
      id: `${prefix}_pid`,
      label: 'Pelvic Inflammatory Disease (PID)',
      tier: 'advanced',
      rsnaKey: 'Pelvis & Adnexa',
      keywords: ['pid', 'endometritis', 'salpingitis', 'pelvic tenderness'],
      incompatibleWith: [postHystId],
      findingTemplate:
        'Uterus appears mildly bulky and tender with indistinct endometrial-myometrial interface, bilateral adnexal congestion, and minimal turbid free fluid in the Pouch of Douglas.',
      impressionTemplate: 'Features suggestive of pelvic inflammatory disease (PID).',
    },
  ];

  if (options.includePostHyst) {
    presets.push({
      id: postHystId,
      label: 'Post-Hysterectomy Status',
      tier: 'advanced',
      rsnaKey: 'Status',
      incompatibleWith: [...options.existingActiveIds, ...extraActiveIds],
      keywords: ['absent uterus', 'tah', 'vault', 'surgery'],
      findingTemplate: 'Uterus is not visualized (post-hysterectomy status). Vault appears normal.',
      impressionTemplate: 'Post-hysterectomy status.',
    });
  }

  return presets;
}

export function buildOvaryAdnexaExtraPresets(
  mode: 'paired' | 'right' | 'left'
): AbnormalPreset[] {
  const prefix = mode === 'paired' ? 'ov' : mode === 'right' ? 'la_ro' : 'la_lo';
  const sideLabel = mode === 'right' ? 'Right' : 'Left';
  const sideLower = sideLabel.toLowerCase();
  const isPaired = mode === 'paired';

  const sideField = {
    key: 'side',
    label: 'Side',
    type: 'select' as const,
    options: ['Right', 'Left', 'Bilateral'],
    defaultValue: 'Right',
  };

  const presets: AbnormalPreset[] = [];

  if (!isPaired) {
    presets.push(
      {
        id: `${prefix}_hemorrhagic`,
        label: 'Hemorrhagic Ovarian Cyst',
        tier: 'advanced',
        rsnaKey: 'Ovaries',
        exclusiveGroup: `${prefix}_cyst_kind`,
        keywords: ['fishnet', 'reticular', 'corpus luteum'],
        fields: [
          {
            key: 'size',
            label: 'Size',
            placeholder: '4.5',
            unit: 'cm',
            type: 'text',
            defaultValue: '',
          },
        ],
        findingTemplate: `A cystic lesion measuring {size} cm with fine internal reticular echoes ('fishnet' pattern) is seen in the ${sideLower} ovary.`,
        impressionTemplate: `${sideLabel} hemorrhagic ovarian cyst (follow-up advised).`,
      },
      {
        id: `${prefix}_endometrioma`,
        label: 'Endometrioma (Chocolate Cyst)',
        tier: 'advanced',
        rsnaKey: 'Ovaries',
        exclusiveGroup: `${prefix}_cyst_kind`,
        keywords: ['chocolate', 'ground glass', 'endometriosis'],
        fields: [
          {
            key: 'size',
            label: 'Size',
            placeholder: '4.8',
            unit: 'cm',
            type: 'text',
            defaultValue: '',
          },
        ],
        findingTemplate: `A well-defined unilocular cyst measuring {size} cm with diffuse homogeneous low-level internal echoes ('ground-glass' appearance) is seen in the ${sideLower} ovary.`,
        impressionTemplate: `Likely ${sideLower} ovarian endometrioma.`,
      },
      {
        id: `${prefix}_dermoid`,
        label: 'Dermoid Cyst (Teratoma)',
        tier: 'advanced',
        rsnaKey: 'Ovaries',
        keywords: ['teratoma', 'rokitansky', 'mature cystic'],
        fields: [
          {
            key: 'size',
            label: 'Size',
            placeholder: '5.0',
            unit: 'cm',
            type: 'text',
            defaultValue: '',
          },
        ],
        findingTemplate: `A complex cystic lesion measuring {size} cm with echogenic Rokitansky nodule and acoustic shadowing is seen in the ${sideLower} ovary.`,
        impressionTemplate: `Likely ${sideLower} ovarian dermoid cyst.`,
      }
    );
  }

  presets.push(
    {
      id: `${prefix}_hydrosalpinx`,
      label: 'Hydrosalpinx / Pyosalpinx',
      tier: 'advanced',
      rsnaKey: 'Adnexa',
      keywords: ['hydrosalpinx', 'pyosalpinx', 'fallopian tube', 'cogwheel', 'pid'],
      fields: [
        ...(isPaired ? [sideField] : []),
        {
          key: 'type',
          label: 'Type',
          type: 'select',
          options: ['hydrosalpinx', 'pyosalpinx'],
          defaultValue: 'hydrosalpinx',
        },
        {
          key: 'size',
          label: 'Caliber',
          placeholder: '16',
          unit: 'mm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate: isPaired
        ? 'A dilated, tortuous, tubular fluid-filled structure (caliber: {size} mm) with incomplete septations is noted in the {side} adnexa, consistent with {type}.'
        : `A dilated, tortuous, tubular fluid-filled structure (caliber: {size} mm) with incomplete septations is noted in the ${sideLower} adnexa, consistent with {type}.`,
      impressionTemplate: isPaired ? '{side} {type}.' : `${sideLabel} {type}.`,
    },
    {
      id: `${prefix}_toa`,
      label: 'Tubo-Ovarian Mass / Abscess (TOA)',
      tier: 'advanced',
      rsnaKey: 'Adnexa',
      keywords: ['toa', 'pid', 'tubo-ovarian', 'pelvic inflammatory'],
      fields: [
        ...(isPaired ? [sideField] : []),
        {
          key: 'size',
          label: 'Size',
          placeholder: '5.5',
          unit: 'cm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate: isPaired
        ? 'A complex multilocular thick-walled adnexal mass with internal echogenic debris measuring {size} cm is noted in the {side} adnexa, suggestive of tubo-ovarian abscess (TOA).'
        : `A complex multilocular thick-walled adnexal mass with internal echogenic debris measuring {size} cm is noted in the ${sideLower} adnexa, suggestive of tubo-ovarian abscess (TOA).`,
      impressionTemplate: isPaired
        ? '{side} tubo-ovarian mass / abscess (clinical correlation advised).'
        : `${sideLabel} tubo-ovarian mass / abscess (clinical correlation advised).`,
    },
    {
      id: `${prefix}_torsion`,
      label: 'Ovarian Torsion',
      tier: 'advanced',
      rsnaKey: 'Ovaries & Doppler',
      keywords: ['torsion', 'edematous ovary', 'whirlpool', 'acute pelvic pain'],
      fields: isPaired
        ? [
            {
              key: 'side',
              label: 'Side',
              type: 'select',
              options: ['Right', 'Left'],
              defaultValue: 'Right',
            },
          ]
        : [],
      findingTemplate: isPaired
        ? 'The {side} ovary is markedly enlarged and edematous with peripherally displaced follicles and reduced or absent color Doppler vascularity, suspicious for ovarian torsion.'
        : `The ${sideLower} ovary is markedly enlarged and edematous with peripherally displaced follicles and reduced or absent color Doppler vascularity, suspicious for ovarian torsion.`,
      impressionTemplate: isPaired
        ? 'Suspicious for {side} ovarian torsion (urgent clinical/surgical correlation).'
        : `Suspicious for ${sideLower} ovarian torsion (urgent clinical/surgical correlation).`,
    },
    {
      id: `${prefix}_post_ooph`,
      label: 'Post-Oophorectomy Status',
      tier: 'advanced',
      rsnaKey: 'Status',
      keywords: ['oophorectomy', 'absent ovary', 'salpingo-oophorectomy'],
      fields: isPaired ? [sideField] : [],
      findingTemplate: isPaired
        ? 'The {side} ovary is not visualized (consistent with post-oophorectomy status).'
        : `The ${sideLower} ovary is not visualized (consistent with post-oophorectomy status).`,
      impressionTemplate: isPaired
        ? '{side} post-oophorectomy status.'
        : `${sideLabel} post-oophorectomy status.`,
    },
    {
      id: `${prefix}_follicle`,
      label: 'Dominant Ovarian Follicle (Physiological)',
      tier: 'advanced',
      rsnaKey: 'Ovaries',
      keywords: ['dominant follicle', 'ovulation', 'physiological cyst', 'maturing follicle'],
      fields: [
        ...(isPaired ? [{ ...sideField, options: ['Right', 'Left'] }] : []),
        { key: 'size', label: 'Diameter', placeholder: '19', unit: 'mm', type: 'text', defaultValue: '' },
      ],
      findingTemplate: isPaired
        ? 'A smooth, thin-walled anechoic dominant follicle measuring {size} mm is seen in the {side} ovary.'
        : `A smooth, thin-walled anechoic dominant follicle measuring {size} mm is seen in the ${sideLower} ovary.`,
      impressionTemplate: isPaired
        ? '{side} dominant ovarian follicle ({size} mm — physiological).'
        : `${sideLabel} dominant ovarian follicle ({size} mm — physiological).`,
    },
    {
      id: `${prefix}_complex_mass`,
      label: 'Complex / Multilocular Ovarian Cystadenoma',
      tier: 'advanced',
      rsnaKey: 'Ovaries',
      keywords: ['cystadenoma', 'multilocular', 'septated cyst', 'orads', 'malignant ovarian'],
      suggestedAdvice: ['Further evaluation with CT or MRI is advised.'],
      fields: [
        ...(isPaired ? [sideField] : []),
        { key: 'size', label: 'Size', placeholder: '7.4 x 5.8', unit: 'cm', type: 'text', defaultValue: '' },
      ],
      findingTemplate: isPaired
        ? 'A large multilocular septated cystic lesion measuring {size} cm with internal echoes / papillary projections is noted in the {side} adnexa.'
        : `A large multilocular septated cystic lesion measuring {size} cm with internal echoes / papillary projections is noted in the ${sideLower} adnexa.`,
      impressionTemplate: isPaired
        ? 'Complex {side} ovarian cystic mass (correlate with CA-125 & pelvic MRI).'
        : `Complex ${sideLower} ovarian cystic mass (correlate with CA-125 & pelvic MRI).`,
    }
  );

  return presets;
}

export function buildPelvicPeritoneumExtraPresets(
  organId: 'peritoneum' | 'la_pod_rif'
): AbnormalPreset[] {
  const prefix = organId === 'peritoneum' ? 'perit' : 'la';
  const presets: AbnormalPreset[] = [];

  if (organId === 'la_pod_rif') {
    presets.push({
      id: 'la_mesenteric_ln',
      label: 'Mesenteric Lymphadenitis',
      tier: 'advanced',
      rsnaKey: 'Lymph Nodes',
      keywords: ['lymph nodes', 'adenitis', 'rif', 'periumbilical'],
      fields: [
        {
          key: 'size',
          label: 'Largest',
          placeholder: '14',
          unit: 'mm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate:
        'Multiple enlarged, oval hypoechoic mesenteric lymph nodes (largest measuring {size} mm) are noted in the right iliac fossa and periumbilical region.',
      impressionTemplate: 'Mesenteric lymphadenitis.',
    });
  }

  presets.push(
    {
      id: `${prefix}_pelvic_abscess`,
      label: 'Pelvic Abscess / Collection',
      tier: 'advanced',
      rsnaKey: organId === 'peritoneum' ? 'Pelvis / POD' : 'POD',
      keywords: ['abscess', 'collection', 'pod collection'],
      fields: [
        {
          key: 'size',
          label: 'Size',
          placeholder: '4.5',
          unit: 'cm',
          type: 'text',
          defaultValue: '',
        },
      ],
      findingTemplate:
        'A thick-walled loculated fluid collection with internal echoes and debris measuring {size} cm is noted in the pelvis / Pouch of Douglas, suggestive of pelvic abscess.',
      impressionTemplate: 'Pelvic collection / abscess (clinical correlation advised).',
    },
    {
      id: `${prefix}_appendicular_lump`,
      label: 'Appendicular Lump / Mass',
      tier: 'quick',
      rsnaKey: 'RIF / Bowel',
      keywords: ['appendicular lump', 'appendicular mass', 'rif mass', 'phlegmon'],
      fields: [
        { key: 'size', label: 'Size', placeholder: '4.8 x 3.6', unit: 'cm', type: 'text', defaultValue: '' },
      ],
      findingTemplate:
        'An ill-defined heterogeneous inflammatory mass measuring {size} cm composed of adherent bowel loops, echogenic omentum, and minimal fluid is noted in the right iliac fossa, suggestive of appendicular lump.',
      impressionTemplate: 'Appendicular lump in right iliac fossa (clinical & surgical correlation advised).',
    },
    {
      id: `${prefix}_intussusception`,
      label: 'Intussusception (Target / Pseudokidney Sign)',
      tier: 'advanced',
      rsnaKey: 'Bowel',
      keywords: ['intussusception', 'target sign', 'doughnut sign', 'pseudokidney', 'ileocolic'],
      fields: [
        { key: 'size', label: 'Diameter', placeholder: '2.8', unit: 'cm', type: 'text', defaultValue: '' },
      ],
      findingTemplate:
        "A concentric alternating hyperechoic and hypoechoic bowel-within-bowel lesion ('target' / 'pseudokidney' sign, outer diameter {size} cm) is seen in the right abdomen, consistent with ileocolic intussusception.",
      impressionTemplate: 'Features consistent with intussusception (urgent pediatric/surgical evaluation advised).',
    },
    {
      id: `${prefix}_bowel_obstruction`,
      label: 'Intestinal Obstruction (Dilated Bowel Loops)',
      tier: 'advanced',
      rsnaKey: 'Bowel',
      keywords: ['saio', 'intestinal obstruction', 'dilated bowel', 'ileus', 'to and fro'],
      fields: [
        { key: 'size', label: 'Caliber', placeholder: '32', unit: 'mm', type: 'text', defaultValue: '' },
        { key: 'motility', label: 'Peristalsis', type: 'select', options: ['exaggerated to-and-fro', 'sluggish / absent'], defaultValue: 'exaggerated to-and-fro' },
      ],
      findingTemplate:
        'Multiple fluid-filled dilated small bowel loops (max caliber {size} mm) showing {motility} peristalsis are noted.',
      impressionTemplate: 'Dilated small bowel loops — suggestive of intestinal obstruction (erect abdominal X-ray / CT advised).',
    },
    {
      id: `${prefix}_ic_thickening`,
      label: 'Ileocecal Wall Thickening (Colitis / IC TB)',
      tier: 'advanced',
      rsnaKey: 'Bowel / RIF',
      keywords: ['ileocecal', 'ic tb', 'colitis', 'crohn', 'bowel wall thickening', 'typhlitis'],
      fields: [
        { key: 'size', label: 'Wall', placeholder: '7.5', unit: 'mm', type: 'text', defaultValue: '' },
      ],
      findingTemplate:
        'Circumferential mural thickening ({size} mm) of the terminal ileum and cecum is noted with surrounding echogenic fat and enlarged regional mesenteric lymph nodes.',
      impressionTemplate: 'Ileocecal bowel wall thickening with mesenteric lymphadenopathy (rule out infective colitis / ileocecal TB).',
    }
  );

  return presets;
}
