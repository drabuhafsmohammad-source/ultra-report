import type { OrganDefinition, ScanTemplate } from '../types/usg';
import {
  buildBladderDiverticulumPreset,
  buildBladderParityPresets,
  buildOvaryAdnexaExtraPresets,
  buildPelvicPeritoneumExtraPresets,
  buildProstateExtraPresets,
  buildUnilateralKidneyPresets,
  buildUterusExtraPresets,
} from './sharedPathologies';

export const QUICK_ADVICE_CHIPS: string[] = [
  'Clinical correlation is advised.',
  'Follow-up scan after 2 weeks.',
  'Follow-up scan after 4–6 weeks.',
  'Further evaluation with CT or MRI is advised.',
  'Correlate with LFT and fasting lipid profile.',
  'Correlate with renal function tests (RFT).',
  'Urine R/M/E & C/S correlation is advised.',
  'Obstetrician review is advised.',
  'Correlate with thyroid function tests (TSH, FT4).',
];

const BASE_SCAN_TEMPLATES: ScanTemplate[] = [
  {
    id: 'whole_abdomen',
    name: 'USG of Whole Abdomen',
    shortTitle: 'Whole Abdomen',
    category: 'Abdominal',
    kind: 'general',
    normalImpression: 'Normal sonographic study of Whole Abdomen.',
    organs: [
      {
        id: 'liver',
        label: 'Liver',
        sizePlaceholder: 'e.g. 13.5 cm',
        sizeUnitHint: 'cm',
        normalClassic:
          '{{sizeClause}} with homogeneous parenchymal echotexture. No focal lesion is seen. Intrahepatic biliary radicles and portal vein are not dilated.',
        normalCompact: '{{sizeClause}}; homogeneous parenchyma; no focal lesion; IHBR not dilated.',
        rsnaPoints: [
          { label: 'Size', normalText: 'Normal in size', isSizePoint: true },
          { label: 'Parenchyma', normalText: 'Homogeneous echotexture, no focal mass' },
          { label: 'Biliary / Vascular', normalText: 'IHBR not dilated; portal vein normal' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'liver_fatty',
            label: 'Fatty Liver (Gr-I / II / III)',
            tier: 'quick',
            rsnaKey: 'Parenchyma',
            exclusiveGroup: 'liver_diffuse',
            keywords: ['steatosis', 'fatty infiltration', 'nafld'],
            fields: [
              {
                key: 'liverSize',
                label: 'Size',
                type: 'select',
                options: ['normal in size', 'mildly enlarged'],
                defaultValue: 'normal in size',
              },
              {
                key: 'grade',
                label: 'Grade',
                type: 'select',
                options: ['Grade I', 'Grade II', 'Grade III'],
                defaultValue: 'Grade I',
              },
            ],
            findingTemplate:
              'Liver is {liverSize} and shows {gradeDescription}',
            impressionTemplate: '{grade} fatty infiltration of the liver.',
          },
          {
            id: 'liver_hepatomegaly',
            label: 'Hepatomegaly',
            tier: 'quick',
            rsnaKey: 'Size',
            exclusiveGroup: 'liver_diffuse',
            keywords: ['enlarged liver', 'span'],
            fields: [
              {
                key: 'size',
                label: 'Span',
                placeholder: '16.5',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'Liver is enlarged in size (span: {size} cm) with uniform echotexture.',
            impressionTemplate: 'Hepatomegaly.',
          },
          {
            id: 'liver_cld',
            label: 'Coarse Echotexture / CLD',
            tier: 'quick',
            rsnaKey: 'Parenchyma',
            exclusiveGroup: 'liver_diffuse',
            keywords: ['cirrhosis', 'chronic liver disease', 'nodular'],
            findingTemplate:
              'Liver shows coarse, heterogeneous echotexture with irregular nodular margins.',
            impressionTemplate: 'Chronic liver parenchymal disease (CLD).',
          },
          {
            id: 'liver_cyst',
            label: 'Simple Hepatic Cyst',
            tier: 'quick',
            rsnaKey: 'Focal Lesion',
            keywords: ['anechoic', 'liver cyst'],
            fields: [
              {
                key: 'size',
                label: 'Size',
                placeholder: '15',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
              {
                key: 'lobe',
                label: 'Lobe',
                type: 'select',
                options: ['right', 'left'],
                defaultValue: 'right',
              },
            ],
            findingTemplate:
              'A well-defined anechoic simple cyst measuring {size} mm is noted in the {lobe} lobe of the liver with posterior acoustic enhancement.',
            impressionTemplate: 'Simple hepatic cyst.',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'liver_hemangioma',
            label: 'Hemangioma',
            tier: 'advanced',
            rsnaKey: 'Focal Lesion',
            keywords: ['hyperechoic', 'hepatic hemangioma', 'benign'],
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
                key: 'lobe',
                label: 'Lobe',
                type: 'select',
                options: ['right', 'left'],
                defaultValue: 'right',
              },
            ],
            findingTemplate:
              'A well-defined, homogeneous hyperechoic lesion measuring {size} mm is seen in the {lobe} lobe, likely hemangioma.',
            impressionTemplate: 'Hepatic hemangioma.',
          },
          {
            id: 'liver_abscess',
            label: 'Liver Abscess',
            tier: 'advanced',
            rsnaKey: 'Focal Lesion',
            keywords: ['amoebic', 'pyogenic', 'collection', 'debris'],
            fields: [
              {
                key: 'size',
                label: 'Size',
                placeholder: '4.5',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
              {
                key: 'lobe',
                label: 'Lobe',
                type: 'select',
                options: ['right', 'left'],
                defaultValue: 'right',
              },
              {
                key: 'margin',
                label: 'Margins',
                type: 'select',
                options: ['ill-defined', 'well-defined'],
                defaultValue: 'ill-defined',
              },
            ],
            findingTemplate:
              'A focal hypoechoic lesion with {margin} margins and internal debris measuring {size} cm is noted in the {lobe} lobe, suggestive of liver abscess.',
            impressionTemplate: 'Liver abscess (clinical correlation advised).',
          },
          {
            id: 'liver_sol',
            label: 'Focal SOL / Mass',
            tier: 'advanced',
            rsnaKey: 'Focal Lesion',
            keywords: ['space occupying lesion', 'tumor', 'hcc', 'metastasis', 'mass'],
            fields: [
              {
                key: 'size',
                label: 'Size',
                placeholder: '3.8',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
              {
                key: 'lobe',
                label: 'Lobe',
                type: 'select',
                options: ['right', 'left'],
                defaultValue: 'right',
              },
              {
                key: 'margin',
                label: 'Margins',
                type: 'select',
                options: ['well-defined', 'ill-defined'],
                defaultValue: 'ill-defined',
              },
            ],
            findingTemplate:
              'A heterogeneous focal space-occupying lesion (SOL) with {margin} margins measuring {size} cm is seen in the {lobe} lobe.',
            impressionTemplate: 'Hepatic SOL (triphasic CT scan advised).',
          },
          {
            id: 'liver_granuloma',
            label: 'Calcified Granuloma',
            tier: 'advanced',
            rsnaKey: 'Focal Lesion',
            keywords: ['calcification', 'granuloma', 'shadowing'],
            fields: [
              {
                key: 'size',
                label: 'Size',
                placeholder: '6',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
              {
                key: 'lobe',
                label: 'Lobe',
                type: 'select',
                options: ['right', 'left'],
                defaultValue: 'right',
              },
            ],
            findingTemplate:
              'A tiny echogenic focus measuring {size} mm with posterior acoustic shadowing is noted in the {lobe} lobe, likely calcified granuloma.',
            impressionTemplate: 'Calcified hepatic granuloma.',
          },
          {
            id: 'liver_portal_htn',
            label: 'Portal Hypertension',
            tier: 'advanced',
            rsnaKey: 'Vascular',
            keywords: ['portal vein', 'dilated pv', 'phtn'],
            fields: [
              {
                key: 'size',
                label: 'PV Caliber',
                placeholder: '14',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'Portal vein is dilated (caliber: {size} mm) with reduced respiratory variation.',
            impressionTemplate: 'Features suggestive of portal hypertension.',
          },
          {
            id: 'liver_ihbr',
            label: 'IHBR Dilatation',
            tier: 'advanced',
            rsnaKey: 'Biliary',
            keywords: ['intrahepatic biliary', 'biliary radicles', 'obstructive jaundice'],
            fields: [
              {
                key: 'grade',
                label: 'Severity',
                type: 'select',
                options: ['Mild', 'Moderate'],
                defaultValue: 'Mild',
              },
            ],
            findingTemplate:
              '{grade} dilatation of the intrahepatic biliary radicles (IHBR) is noted.',
            impressionTemplate: 'Intrahepatic biliary dilatation.',
          },
        ],
      },
      {
        id: 'gall_bladder',
        label: 'Gallbladder & Biliary Tree',
        sizePlaceholder: 'Wall mm',
        sizeUnitHint: 'mm',
        normalClassic:
          'Well distended with normal wall thickness. Lumen is anechoic; no calculus, sludge, or polyp is seen. CBD is normal in caliber.',
        normalCompact: 'Well distended; normal wall; no calculus or sludge; CBD normal.',
        rsnaPoints: [
          { label: 'Distension & Wall', normalText: 'Well distended, normal wall thickness', isSizePoint: true },
          { label: 'Lumen', normalText: 'Clear, no calculus or sludge' },
          { label: 'CBD', normalText: 'Normal caliber' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'gb_stone',
            label: 'Cholelithiasis (Single/Multiple)',
            tier: 'quick',
            rsnaKey: 'Calculus',
            incompatibleWith: ['gb_post_chole'],
            keywords: ['gallstone', 'stone', 'calculi', 'gb stone'],
            fields: [
              {
                key: 'count',
                label: 'Count',
                type: 'select',
                options: ['single', 'multiple'],
                defaultValue: 'single',
              },
              {
                key: 'size',
                label: 'Largest',
                placeholder: '12',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'Gallbladder is well distended and shows {stonePhrase} with posterior acoustic shadowing.',
            impressionTemplate: 'Cholelithiasis.',
          },
          {
            id: 'gb_sludge',
            label: 'GB Sludge',
            tier: 'quick',
            rsnaKey: 'Lumen',
            incompatibleWith: ['gb_post_chole'],
            keywords: ['biliary sludge', 'microlithiasis'],
            findingTemplate:
              'Dependent, low-level echogenic mobile sludge is seen within the gallbladder lumen without acoustic shadowing.',
            impressionTemplate: 'Gallbladder sludge.',
          },
          {
            id: 'gb_polyp',
            label: 'GB Polyp',
            tier: 'quick',
            rsnaKey: 'Lumen',
            incompatibleWith: ['gb_post_chole'],
            keywords: ['polypoid', 'cholesterol polyp'],
            fields: [
              {
                key: 'size',
                label: 'Size',
                placeholder: '5',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'A small, non-mobile echogenic lesion measuring {size} mm is seen attached to the gallbladder wall without shadowing, likely polyp.',
            impressionTemplate: 'Gallbladder polyp (follow-up advised).',
          },
          {
            id: 'gb_cholecystitis',
            label: 'Acute Cholecystitis',
            tier: 'quick',
            rsnaKey: 'Wall',
            exclusiveGroup: 'gb_cholecystitis',
            incompatibleWith: ['gb_post_chole'],
            keywords: ['murphy', 'wall thickening', 'pericholecystic'],
            fields: [
              {
                key: 'size',
                label: 'Wall',
                placeholder: '5',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              "Gallbladder is distended with edematous, thickened wall ({size} mm), pericholecystic fluid, and positive sonographic Murphy's sign.",
            impressionTemplate: 'Features suggestive of acute cholecystitis.',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'gb_chronic_cholecystitis',
            label: 'Chronic Cholecystitis',
            tier: 'advanced',
            rsnaKey: 'Wall',
            exclusiveGroup: 'gb_cholecystitis',
            incompatibleWith: ['gb_post_chole'],
            keywords: ['contracted', 'thick wall'],
            fields: [
              {
                key: 'size',
                label: 'Wall',
                placeholder: '4.5',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'Gallbladder is contracted with diffusely thickened wall ({size} mm).',
            impressionTemplate: 'Chronic cholecystitis.',
          },
          {
            id: 'gb_cbd_stone',
            label: 'Choledocholithiasis (CBD Stone)',
            tier: 'advanced',
            rsnaKey: 'CBD',
            keywords: ['common bile duct', 'cbd dilatation', 'biliary stone'],
            fields: [
              {
                key: 'size',
                label: 'CBD',
                placeholder: '10',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
              {
                key: 'stone_size',
                label: 'Stone',
                placeholder: '7',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'CBD is dilated ({size} mm) with an echogenic calculus measuring {stone_size} mm seen within its lumen.',
            impressionTemplate: 'Choledocholithiasis with CBD dilatation.',
          },
          {
            id: 'gb_adenomyomatosis',
            label: 'Adenomyomatosis',
            tier: 'advanced',
            rsnaKey: 'Wall',
            incompatibleWith: ['gb_post_chole'],
            keywords: ['comet tail', 'rokitansky aschoff', 'ring down'],
            fields: [
              {
                key: 'extent',
                label: 'Extent',
                type: 'select',
                options: ['Focal', 'Diffuse'],
                defaultValue: 'Focal',
              },
            ],
            findingTemplate:
              '{extent} GB wall thickening with comet-tail reverberation artifacts.',
            impressionTemplate: 'Gallbladder adenomyomatosis.',
          },
          {
            id: 'gb_post_chole',
            label: 'Post-Cholecystectomy Status',
            tier: 'advanced',
            rsnaKey: 'Status',
            incompatibleWith: [
              'gb_stone',
              'gb_sludge',
              'gb_polyp',
              'gb_cholecystitis',
              'gb_chronic_cholecystitis',
              'gb_adenomyomatosis',
            ],
            keywords: ['absent gb', 'operated', 'surgery', 'removed'],
            findingTemplate:
              'Gallbladder is not visualized (post-cholecystectomy status). CBD is normal in caliber.',
            impressionTemplate: 'Post-cholecystectomy status.',
          },
        ],
      },
      {
        id: 'pancreas',
        label: 'Pancreas',
        sizePlaceholder: 'Head mm',
        normalClassic:
          '{{sizeClause}} with uniform echotexture. Main pancreatic duct is not dilated. No focal mass or peripancreatic fluid collection.',
        normalCompact: '{{sizeClause}}; homogeneous; MPD not dilated.',
        rsnaPoints: [
          { label: 'Size & Contour', normalText: 'Normal in size and contour', isSizePoint: true },
          { label: 'Parenchyma & Duct', normalText: 'Uniform echotexture; MPD not dilated' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'pancreas_obscured',
            label: 'Obscured by Bowel Gas',
            tier: 'quick',
            rsnaKey: 'Visibility',
            exclusiveGroup: 'pancreas_state',
            incompatibleWith: ['pancreas_pseudocyst'],
            keywords: ['gas', 'not visualized', 'poor window'],
            fields: [
              {
                key: 'degree',
                label: 'Extent',
                type: 'select',
                options: ['partially', 'completely'],
                defaultValue: 'partially',
              },
            ],
            findingTemplate:
              'Pancreas is {degree} obscured by overlying bowel gas.',
            impressionTemplate: '',
          },
          {
            id: 'pancreas_acute',
            label: 'Acute Pancreatitis',
            tier: 'quick',
            rsnaKey: 'Parenchyma',
            exclusiveGroup: 'pancreas_state',
            keywords: ['bulky', 'peripancreatic fluid'],
            findingTemplate:
              'Pancreas appears bulky and hypoechoic with ill-defined margins and minimal peripancreatic fluid.',
            impressionTemplate: 'Features suggestive of acute pancreatitis.',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'pancreas_chronic',
            label: 'Chronic Pancreatitis',
            tier: 'advanced',
            rsnaKey: 'Parenchyma & Duct',
            exclusiveGroup: 'pancreas_state',
            keywords: ['atrophic', 'calcification', 'mpd', 'dilated duct'],
            fields: [
              {
                key: 'size',
                label: 'MPD',
                placeholder: '4.5',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'Pancreas is atrophic with heterogeneous echotexture, parenchymal calcifications, and dilated main pancreatic duct ({size} mm).',
            impressionTemplate: 'Chronic pancreatitis.',
          },
          {
            id: 'pancreas_pseudocyst',
            label: 'Pancreatic Pseudocyst',
            tier: 'advanced',
            rsnaKey: 'Focal Lesion',
            incompatibleWith: ['pancreas_obscured'],
            keywords: ['cyst', 'fluid collection'],
            fields: [
              {
                key: 'size',
                label: 'Size',
                placeholder: '5.0',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
              {
                key: 'location',
                label: 'Location',
                type: 'select',
                options: ['head', 'body', 'tail'],
                defaultValue: 'body',
              },
            ],
            findingTemplate:
              'A well-defined cystic lesion measuring {size} cm is noted in the {location} of pancreas, likely pseudocyst.',
            impressionTemplate: 'Pancreatic pseudocyst.',
          },
        ],
      },
      {
        id: 'spleen',
        label: 'Spleen',
        sizePlaceholder: 'e.g. 9.8 cm',
        sizeUnitHint: 'cm',
        normalClassic: '{{sizeClause}} with homogeneous parenchymal echotexture. No focal lesion is seen.',
        normalCompact: '{{sizeClause}}; homogeneous; no focal lesion.',
        rsnaPoints: [
          { label: 'Size', normalText: 'Normal in size', isSizePoint: true },
          { label: 'Parenchyma', normalText: 'Homogeneous, no focal lesion' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'spleen_enlarged',
            label: 'Splenomegaly',
            tier: 'quick',
            rsnaKey: 'Size',
            keywords: ['enlarged spleen'],
            fields: [
              {
                key: 'size',
                label: 'Length',
                placeholder: '14.0',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'Spleen is enlarged in size (measuring {size} cm) with homogeneous echotexture.',
            impressionTemplate: 'Splenomegaly.',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'spleen_cyst',
            label: 'Splenic Cyst',
            tier: 'advanced',
            rsnaKey: 'Focal Lesion',
            keywords: ['anechoic', 'simple cyst'],
            fields: [
              {
                key: 'size',
                label: 'Size',
                placeholder: '16',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'A well-defined anechoic cyst measuring {size} mm is noted in the spleen.',
            impressionTemplate: 'Simple splenic cyst.',
          },
          {
            id: 'spleen_splenunculus',
            label: 'Splenunculus (Accessory Spleen)',
            tier: 'advanced',
            rsnaKey: 'Variant',
            keywords: ['accessory', 'hilum', 'nodule'],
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
              'A small well-defined rounded isoechoic nodule measuring {size} mm is seen near the splenic hilum, likely splenunculus.',
            impressionTemplate: 'Splenunculus (normal variant).',
          },
        ],
      },
      {
        id: 'kidneys',
        label: 'Kidneys (Both)',
        sizePlaceholder: 'R / L cm',
        isPairedMeasurement: true,
        rightPlaceholder: 'R (cm)',
        leftPlaceholder: 'L (cm)',
        normalClassic:
          'Both kidneys are {{sizeClause}}, normal in position and outline with preserved corticomedullary differentiation. No calculus, mass, or hydronephrosis is seen.',
        normalCompact: 'Both kidneys {{sizeClause}}; normal CMD; no calculus or hydronephrosis.',
        rsnaPoints: [
          { label: 'Size & Outline', normalText: 'Both kidneys normal in size and contour', isSizePoint: true },
          { label: 'Parenchyma', normalText: 'Preserved corticomedullary differentiation' },
          { label: 'Collecting System', normalText: 'No calculus or hydronephrosis bilaterally' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'kid_stone',
            label: 'Renal Calculus',
            tier: 'quick',
            rsnaKey: 'Calculus',
            keywords: ['nephrolithiasis', 'kidney stone', 'stone'],
            fields: [
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
              {
                key: 'pole',
                label: 'Pole',
                type: 'select',
                options: ['upper', 'mid', 'lower'],
                defaultValue: 'lower',
              },
              {
                key: 'size',
                label: 'Size',
                placeholder: '6',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'An echogenic calculus measuring {size} mm with posterior acoustic shadowing is seen in the {pole} pole of the {side} kidney.',
            impressionTemplate: '{side} renal calculus ({size} mm).',
          },
          {
            id: 'kid_hdn',
            label: 'Hydronephrosis (Mild/Mod/Severe)',
            tier: 'quick',
            rsnaKey: 'Collecting System',
            exclusiveGroup: 'kid_pcs',
            sideExclusive: true,
            keywords: ['hdn', 'pcs dilatation', 'pelvicalyceal'],
            fields: [
              {
                key: 'grade',
                label: 'Grade',
                type: 'select',
                options: ['Mild', 'Moderate', 'Severe'],
                defaultValue: 'Mild',
              },
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
            ],
            findingTemplate:
              '{grade} dilatation of the pelvicalyceal system is noted in the {side} kidney.',
            impressionTemplate: '{grade} {side} hydronephrosis.',
          },
          {
            id: 'kid_cyst',
            label: 'Simple Cortical Cyst',
            tier: 'quick',
            rsnaKey: 'Focal Lesion',
            keywords: ['renal cyst', 'cortical cyst', 'bosniak'],
            fields: [
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
              {
                key: 'pole',
                label: 'Pole',
                type: 'select',
                options: ['upper', 'mid', 'lower'],
                defaultValue: 'upper',
              },
              {
                key: 'size',
                label: 'Size',
                placeholder: '20',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'A well-defined anechoic simple cortical cyst measuring {size} mm is seen in the {pole} pole of the {side} kidney.',
            impressionTemplate: 'Simple {side} renal cortical cyst.',
          },
          {
            id: 'kid_rpd',
            label: 'Renal Parenchymal Disease (Gr-I / II / III)',
            tier: 'quick',
            rsnaKey: 'Parenchyma',
            exclusiveGroup: 'kid_parenchyma',
            sideExclusive: true,
            keywords: ['rpd', 'ckd', 'echogenic kidney', 'cmd'],
            fields: [
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Bilateral', 'Right', 'Left'],
                defaultValue: 'Bilateral',
              },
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
            findingTemplate:
              '{side} kidney shows {grade} increased cortical echogenicity with {cmd} corticomedullary differentiation.',
            impressionTemplate: '{grade} renal parenchymal disease.',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'kid_aml',
            label: 'Angiomyolipoma (AML)',
            tier: 'advanced',
            rsnaKey: 'Focal Lesion',
            keywords: ['aml', 'hyperechoic renal lesion'],
            fields: [
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
              {
                key: 'size',
                label: 'Size',
                placeholder: '14',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'A well-defined hyperechoic cortical lesion measuring {size} mm is seen in the {side} kidney, likely angiomyolipoma.',
            impressionTemplate: 'Likely {side} renal angiomyolipoma.',
          },
          {
            id: 'kid_hun',
            label: 'Hydroureteronephrosis',
            tier: 'advanced',
            rsnaKey: 'Collecting System',
            exclusiveGroup: 'kid_pcs',
            sideExclusive: true,
            keywords: ['hun', 'hdun', 'dilated ureter', 'hydroureter'],
            fields: [
              {
                key: 'grade',
                label: 'Grade',
                type: 'select',
                options: ['Mild', 'Moderate', 'Severe'],
                defaultValue: 'Mild',
              },
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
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
            findingTemplate:
              '{grade} hydronephrosis with dilated proximal ureter ({size} mm) is seen on the {side} side.',
            impressionTemplate: '{grade} {side} hydroureteronephrosis.',
          },
          {
            id: 'kid_ectopic',
            label: 'Ectopic / Pelvic Kidney',
            tier: 'advanced',
            rsnaKey: 'Position',
            keywords: ['empty renal fossa', 'iliac', 'pelvic kidney'],
            fields: [
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
            ],
            findingTemplate:
              'The {side} renal fossa is empty; the {side} kidney is located in the pelvic or iliac region.',
            impressionTemplate: '{side} ectopic kidney.',
          },
          {
            id: 'kid_contracted',
            label: 'Contracted / Shrunken Kidney',
            tier: 'advanced',
            rsnaKey: 'Size & Parenchyma',
            exclusiveGroup: 'kid_parenchyma',
            sideExclusive: true,
            keywords: ['small kidney', 'end stage', 'esrd', 'shrunken'],
            fields: [
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
              {
                key: 'size',
                label: 'Length',
                placeholder: '7.2',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'The {side} kidney is small and contracted (measuring {size} cm) with increased echogenicity and loss of CMD.',
            impressionTemplate: '{side} contracted kidney.',
          },
          {
            id: 'kid_mass',
            label: 'Renal Mass / SOL',
            tier: 'advanced',
            rsnaKey: 'Focal Lesion',
            keywords: ['rcc', 'tumor', 'sol', 'renal cell'],
            fields: [
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
              {
                key: 'size',
                label: 'Size',
                placeholder: '4.2',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'A heterogeneous focal mass lesion measuring {size} cm is noted in the {side} kidney.',
            impressionTemplate: '{side} renal mass (CT evaluation advised).',
          },
        ],
      },
      {
        id: 'urinary_bladder',
        label: 'Urinary Bladder',
        sizePlaceholder: 'Wall mm',
        normalClassic:
          'Adequately distended with smooth, regular wall outline. Lumen is clear; no intraluminal calculus, mass, or debris is noted.',
        normalCompact: 'Adequately distended; smooth wall; no calculus or mass.',
        rsnaPoints: [
          { label: 'Wall', normalText: 'Smooth wall, normal thickness', isSizePoint: true },
          { label: 'Lumen', normalText: 'Clear, no calculus or mass' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'ub_cystitis',
            label: 'Cystitis',
            tier: 'quick',
            rsnaKey: 'Wall',
            incompatibleWith: ['ub_foley'],
            keywords: ['uti', 'thickened wall', 'debris'],
            fields: [
              {
                key: 'size',
                label: 'Wall',
                placeholder: '5.5',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'Urinary bladder shows diffusely thickened, irregular wall ({size} mm) with internal floating echoes and debris.',
            impressionTemplate: 'Features suggestive of cystitis.',
          },
          {
            id: 'ub_stone',
            label: 'Vesical Calculus',
            tier: 'quick',
            rsnaKey: 'Calculus',
            incompatibleWith: ['ub_foley'],
            keywords: ['bladder stone', 'stone'],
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
          },
          {
            id: 'ub_pvr',
            label: 'Significant PVR',
            tier: 'quick',
            rsnaKey: 'PVR',
            incompatibleWith: ['ub_foley'],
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
            findingTemplate:
              'Significant post-void residual urine ({size} ml) is noted.',
            impressionTemplate: 'Significant post-void residual urine.',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'ub_mass',
            label: 'Bladder Mass / Polyp',
            tier: 'advanced',
            rsnaKey: 'Lumen',
            incompatibleWith: ['ub_foley'],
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
          {
            id: 'ub_foley',
            label: "Foley's Catheter In-Situ",
            tier: 'advanced',
            rsnaKey: 'Status',
            incompatibleWith: ['ub_cystitis', 'ub_stone', 'ub_pvr', 'ub_mass', 'ub_diverticulum'],
            keywords: ['catheter', 'bulb', 'foley'],
            findingTemplate:
              "Urinary bladder is empty with Foley's catheter bulb seen in situ.",
            impressionTemplate: "Foley's catheter in situ.",
          },
          buildBladderDiverticulumPreset('ub', 'ub_foley'),
        ],
      },
      {
        id: 'prostate',
        label: 'Prostate',
        sexFilter: 'Male',
        sizePlaceholder: 'e.g. 22 gm',
        sizeUnitHint: 'gm',
        normalClassic:
          '{{sizeClause}} with homogeneous echotexture and intact capsule. No focal nodule is seen.',
        normalCompact: '{{sizeClause}}; homogeneous; intact capsule.',
        rsnaPoints: [
          { label: 'Size & Weight', normalText: 'Normal in size and volume', isSizePoint: true },
          { label: 'Echotexture', normalText: 'Homogeneous, intact capsule' },
        ],
        presets: [
          {
            id: 'pros_prostatomegaly',
            label: 'Prostatomegaly (Gr-I / II / III)',
            tier: 'quick',
            rsnaKey: 'Size',
            incompatibleWith: ['pros_post_turp'],
            keywords: ['bph', 'enlarged prostate', 'beg'],
            fields: [
              {
                key: 'grade',
                label: 'Grade',
                type: 'select',
                options: ['Grade I', 'Grade II', 'Grade III'],
                defaultValue: 'Grade I',
              },
              {
                key: 'size',
                label: 'Weight',
                placeholder: '38',
                unit: 'gm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'Prostate is enlarged ({grade}, measuring approx. {size} gm) with homogeneous echotexture and intact capsule.',
            impressionTemplate: '{grade} prostatomegaly.',
          },
          {
            id: 'pros_calcification',
            label: 'Prostatic Calcification',
            tier: 'quick',
            rsnaKey: 'Parenchyma',
            incompatibleWith: ['pros_post_turp'],
            keywords: ['calculi', 'corpora amylacea', 'calcific'],
            findingTemplate:
              'Few tiny echogenic calcific foci are noted within the prostate parenchyma.',
            impressionTemplate: 'Prostatic calcifications.',
          },
          ...buildProstateExtraPresets('pros', {
            includeCalcification: false,
            incompatibleBaseIds: ['pros_prostatomegaly', 'pros_calcification'],
          }),
        ],
      },
      {
        id: 'uterus',
        label: 'Uterus',
        sexFilter: 'Female',
        sizePlaceholder: 'e.g. 7.8 x 4.2 cm',
        normalClassic:
          'Anteverted, {{sizeClause}} with homogeneous myometrial echotexture. Endometrial echo is central and uniform in thickness. No focal mass is seen.',
        normalCompact: 'Anteverted; {{sizeClause}}; uniform myometrium & central endometrium.',
        rsnaPoints: [
          { label: 'Size & Position', normalText: 'Anteverted, normal in size', isSizePoint: true },
          { label: 'Myometrium', normalText: 'Homogeneous, no focal fibroid' },
          { label: 'Endometrium', normalText: 'Central, normal thickness' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'ut_bulky',
            label: 'Bulky Uterus',
            tier: 'quick',
            rsnaKey: 'Size',
            exclusiveGroup: 'ut_bulk',
            incompatibleWith: ['ut_post_hyst'],
            keywords: ['enlarged uterus'],
            fields: [
              {
                key: 'size',
                label: 'Size',
                placeholder: '9.6 x 5.2',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'Uterus is bulky in size (measuring {size} cm) with homogeneous myometrium.',
            impressionTemplate: 'Bulky uterus.',
          },
          {
            id: 'ut_fibroid',
            label: 'Uterine Fibroid (Myoma)',
            tier: 'quick',
            rsnaKey: 'Myometrium',
            incompatibleWith: ['ut_post_hyst'],
            keywords: ['leiomyoma', 'myoma', 'intramural', 'subserosal', 'submucosal'],
            fields: [
              {
                key: 'type',
                label: 'Type',
                type: 'select',
                options: ['intramural', 'subserosal', 'submucosal'],
                defaultValue: 'intramural',
              },
              {
                key: 'location',
                label: 'Location',
                type: 'select',
                options: ['anterior', 'posterior', 'fundal'],
                defaultValue: 'anterior',
              },
              {
                key: 'size',
                label: 'Size',
                placeholder: '3.5',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'A well-defined hypoechoic {type} fibroid measuring {size} cm is seen in the {location} myometrium.',
            impressionTemplate: 'Uterine fibroid ({size} cm).',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'ut_adenomyosis',
            label: 'Adenomyosis',
            tier: 'advanced',
            rsnaKey: 'Myometrium',
            exclusiveGroup: 'ut_bulk',
            incompatibleWith: ['ut_post_hyst'],
            keywords: ['venetian blind', 'asymmetric myometrium', 'bulky'],
            findingTemplate:
              "Uterus is globally bulky with asymmetric myometrial thickening and heterogeneous 'Venetian blind' echotexture.",
            impressionTemplate: 'Features suggestive of adenomyosis.',
          },
          ...buildUterusExtraPresets('ut', {
            includePostHyst: true,
            existingActiveIds: ['ut_bulky', 'ut_fibroid', 'ut_adenomyosis'],
          }),
        ],
      },
      {
        id: 'ovaries_adnexa',
        label: 'Ovaries & Adnexa',
        sexFilter: 'Female',
        sizePlaceholder: 'R / L cm',
        isPairedMeasurement: true,
        rightPlaceholder: 'R (cm)',
        leftPlaceholder: 'L (cm)',
        normalClassic:
          'Both ovaries are {{sizeClause}}, normal in outline and echo-pattern. No adnexal mass or free fluid in Pouch of Douglas.',
        normalCompact: 'Both ovaries {{sizeClause}}; no adnexal mass; POD clear.',
        rsnaPoints: [
          { label: 'Ovaries', normalText: 'Both ovaries normal in size and stroma', isSizePoint: true },
          { label: 'Adnexa / POD', normalText: 'No adnexal mass or free fluid in POD' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'ov_cyst',
            label: 'Simple Ovarian Cyst',
            tier: 'quick',
            rsnaKey: 'Ovaries',
            keywords: ['follicular cyst', 'anechoic cyst'],
            fields: [
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
              {
                key: 'size',
                label: 'Size',
                placeholder: '4.2',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'A well-defined anechoic simple cyst measuring {size} cm is noted in the {side} ovary.',
            impressionTemplate: '{side} simple ovarian cyst.',
          },
          {
            id: 'ov_pcod',
            label: 'PCOD / PCO',
            tier: 'quick',
            rsnaKey: 'Ovaries',
            keywords: ['pcos', 'polycystic', 'follicles'],
            findingTemplate:
              'Both ovaries are enlarged with multiple (>12) small peripheral follicles and echogenic central stroma.',
            impressionTemplate: 'Bilateral polycystic ovaries (PCOD).',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'ov_hemorrhagic_cyst',
            label: 'Hemorrhagic Ovarian Cyst',
            tier: 'advanced',
            rsnaKey: 'Ovaries',
            keywords: ['fishnet', 'reticular', 'corpus luteum'],
            fields: [
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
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
              "A cystic lesion measuring {size} cm with fine internal reticular echoes ('fishnet' pattern) is seen in the {side} ovary.",
            impressionTemplate: '{side} hemorrhagic ovarian cyst (follow-up advised).',
          },
          {
            id: 'ov_endometrioma',
            label: 'Endometrioma (Chocolate Cyst)',
            tier: 'advanced',
            rsnaKey: 'Ovaries',
            keywords: ['chocolate', 'ground glass', 'endometriosis'],
            fields: [
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
              {
                key: 'size',
                label: 'Size',
                placeholder: '4.8',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              "A well-defined unilocular cyst measuring {size} cm with diffuse homogeneous low-level internal echoes ('ground-glass' appearance) is seen in the {side} ovary.",
            impressionTemplate: 'Likely {side} ovarian endometrioma.',
          },
          {
            id: 'ov_dermoid',
            label: 'Dermoid Cyst (Teratoma)',
            tier: 'advanced',
            rsnaKey: 'Ovaries',
            keywords: ['teratoma', 'rokitansky', 'mature cystic'],
            fields: [
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
              {
                key: 'size',
                label: 'Size',
                placeholder: '5.0',
                unit: 'cm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'A complex cystic lesion measuring {size} cm with echogenic Rokitansky nodule and acoustic shadowing is seen in the {side} ovary.',
            impressionTemplate: 'Likely {side} ovarian dermoid cyst.',
          },
          ...buildOvaryAdnexaExtraPresets('paired'),
        ],
      },
      {
        id: 'peritoneum',
        label: 'Peritoneal Cavity & Bowel',
        normalClassic:
          'No free fluid in peritoneal cavity or pleural spaces. No significant para-aortic or mesenteric lymphadenopathy.',
        normalCompact: 'No ascites, pleural effusion, or lymphadenopathy.',
        rsnaPoints: [
          { label: 'Free Fluid', normalText: 'No ascites or pleural effusion' },
          { label: 'Bowel & Lymph Nodes', normalText: 'No significant lymphadenopathy or dilated appendix' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'perit_ascites',
            label: 'Ascites (Mild / Mod / Gross)',
            tier: 'quick',
            rsnaKey: 'Free Fluid',
            keywords: ['free fluid', 'peritoneal fluid'],
            fields: [
              {
                key: 'grade',
                label: 'Grade',
                type: 'select',
                options: ['Mild', 'Moderate', 'Gross'],
                defaultValue: 'Mild',
              },
            ],
            findingTemplate: '{grade} free fluid is noted in the peritoneal cavity.',
            impressionTemplate: '{grade} ascites.',
          },
          {
            id: 'perit_pleural',
            label: 'Pleural Effusion',
            tier: 'quick',
            rsnaKey: 'Pleural Space',
            keywords: ['pleura', 'chest fluid'],
            fields: [
              {
                key: 'grade',
                label: 'Grade',
                type: 'select',
                options: ['Mild', 'Moderate', 'Gross'],
                defaultValue: 'Mild',
              },
              {
                key: 'side',
                label: 'Side',
                type: 'select',
                options: ['Right', 'Left', 'Bilateral'],
                defaultValue: 'Right',
              },
            ],
            findingTemplate: '{grade} free fluid is noted in the {side} pleural space.',
            impressionTemplate: '{grade} {side} pleural effusion.',
          },
          {
            id: 'perit_appendicitis',
            label: 'Acute Appendicitis',
            tier: 'quick',
            rsnaKey: 'Bowel / RIF',
            keywords: ['appendix', 'rif', 'right iliac fossa', 'tubular'],
            fields: [
              {
                key: 'size',
                label: 'Diameter',
                placeholder: '8.5',
                unit: 'mm',
                type: 'text',
                defaultValue: '',
              },
            ],
            findingTemplate:
              'A blind-ending, non-compressible, aperistaltic tubular structure measuring {size} mm in outer diameter is noted in the right iliac fossa with surrounding echogenic fat.',
            impressionTemplate: 'Features suggestive of acute appendicitis.',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'perit_mesenteric_ln',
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
          },
          {
            id: 'perit_pod_fluid',
            label: 'Free Fluid in POD',
            tier: 'advanced',
            rsnaKey: 'Pelvis / POD',
            keywords: ['pouch of douglas', 'cul de sac', 'pelvic fluid'],
            fields: [
              {
                key: 'grade',
                label: 'Amount',
                type: 'select',
                options: ['Mild', 'Moderate', 'Gross'],
                defaultValue: 'Mild',
              },
            ],
            findingTemplate:
              '{grade} free fluid is noted in the Pouch of Douglas (POD).',
            impressionTemplate: 'Free fluid in POD.',
          },
          ...buildPelvicPeritoneumExtraPresets('peritoneum'),
        ],
      },
    ],
  },
  {
    id: 'kub_pvr',
    name: 'USG of KUB (with PVR)',
    shortTitle: 'KUB with PVR',
    category: 'Urology / Renal',
    kind: 'kub',
    normalImpression: 'Normal sonographic study of KUB region with insignificant post-void residual urine.',
    organs: [
      {
        id: 'right_kidney',
        label: 'Right Kidney',
        sizePlaceholder: 'e.g. 10.2 x 4.6 cm',
        normalClassic:
          '{{sizeClause}}, normal in position and outline with preserved corticomedullary differentiation. No calculus, mass, or hydronephrosis.',
        normalCompact: '{{sizeClause}}; normal CMD; no calculus or hydronephrosis.',
        rsnaPoints: [
          { label: 'Size', normalText: 'Normal in size', isSizePoint: true },
          { label: 'Parenchyma', normalText: 'Preserved CMD, normal cortical thickness' },
          { label: 'PCS', normalText: 'No calculus or hydronephrosis' },
        ],
        presets: [
          {
            id: 'rk_stone',
            label: 'Calculus',
            rsnaKey: 'Calculus',
            fields: [
              { key: 'pole', label: 'Location', type: 'select', options: ['upper pole', 'mid pole', 'lower pole', 'renal pelvis'], defaultValue: 'lower pole' },
              { key: 'size', label: 'Size', placeholder: '6', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate: 'A calculus measuring {{size}} mm with posterior acoustic shadow is seen in the {{pole}} of the right kidney.',
            impressionTemplate: 'Right renal calculus ({{size}} mm, {{pole}})',
          },
          {
            id: 'rk_hdn',
            label: 'Hydronephrosis',
            rsnaKey: 'PCS',
            fields: [{ key: 'grade', label: 'Severity', type: 'select', options: ['Mild', 'Moderate', 'Severe'], defaultValue: 'Mild' }],
            findingTemplate: '{{grade}} pelvicalyceal dilatation (hydronephrosis) is seen in the right kidney.',
            impressionTemplate: '{{grade}} right hydronephrosis',
          },
          {
            id: 'rk_cyst',
            label: 'Simple Cyst',
            rsnaKey: 'Focal Lesion',
            fields: [{ key: 'size', label: 'Size', placeholder: '18', unit: 'mm', type: 'text', defaultValue: '' }],
            findingTemplate: 'A simple cortical cyst measuring {{size}} mm is seen in the right kidney.',
            impressionTemplate: 'Right simple renal cyst ({{size}} mm)',
          },
          ...buildUnilateralKidneyPresets('Right'),
        ],
      },
      {
        id: 'left_kidney',
        label: 'Left Kidney',
        sizePlaceholder: 'e.g. 10.5 x 4.8 cm',
        normalClassic:
          '{{sizeClause}}, normal in position and outline with preserved corticomedullary differentiation. No calculus, mass, or hydronephrosis.',
        normalCompact: '{{sizeClause}}; normal CMD; no calculus or hydronephrosis.',
        rsnaPoints: [
          { label: 'Size', normalText: 'Normal in size', isSizePoint: true },
          { label: 'Parenchyma', normalText: 'Preserved CMD, normal cortical thickness' },
          { label: 'PCS', normalText: 'No calculus or hydronephrosis' },
        ],
        presets: [
          {
            id: 'lk_stone',
            label: 'Calculus',
            rsnaKey: 'Calculus',
            fields: [
              { key: 'pole', label: 'Location', type: 'select', options: ['upper pole', 'mid pole', 'lower pole', 'renal pelvis'], defaultValue: 'lower pole' },
              { key: 'size', label: 'Size', placeholder: '7', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate: 'A calculus measuring {{size}} mm with posterior acoustic shadow is seen in the {{pole}} of the left kidney.',
            impressionTemplate: 'Left renal calculus ({{size}} mm, {{pole}})',
          },
          {
            id: 'lk_hdn',
            label: 'Hydronephrosis',
            rsnaKey: 'PCS',
            fields: [{ key: 'grade', label: 'Severity', type: 'select', options: ['Mild', 'Moderate', 'Severe'], defaultValue: 'Mild' }],
            findingTemplate: '{{grade}} pelvicalyceal dilatation (hydronephrosis) is seen in the left kidney.',
            impressionTemplate: '{{grade}} left hydronephrosis',
          },
          {
            id: 'lk_cyst',
            label: 'Simple Cyst',
            rsnaKey: 'Focal Lesion',
            fields: [{ key: 'size', label: 'Size', placeholder: '20', unit: 'mm', type: 'text', defaultValue: '' }],
            findingTemplate: 'A simple cortical cyst measuring {{size}} mm is seen the left kidney.',
            impressionTemplate: 'Left simple renal cyst ({{size}} mm)',
          },
          ...buildUnilateralKidneyPresets('Left'),
        ],
      },
      {
        id: 'ureters',
        label: 'Ureters',
        normalClassic: 'Both ureters are not dilated along their visualized proximal and distal segments. No ureteric calculus identified.',
        normalCompact: 'Not dilated bilaterally; no ureteric calculus.',
        rsnaPoints: [{ label: 'Caliber & Lumen', normalText: 'Not dilated; no ureteric calculus seen' }],
        presets: [
          {
            id: 'ur_stone',
            label: 'Ureteric Calculus',
            rsnaKey: 'Calculus',
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
              { key: 'level', label: 'Level', type: 'select', options: ['proximal ureter', 'distal ureter', 'VUJ'], defaultValue: 'VUJ' },
              { key: 'size', label: 'Size', placeholder: '6', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate: 'An echogenic calculus measuring {{size}} mm is impacted at the {{side}} {{level}} with upstream mild hydroureter.',
            impressionTemplate: '{{side}} {{level}} calculus ({{size}} mm) with hydroureter',
          },
        ],
      },
      {
        id: 'kub_bladder',
        label: 'Urinary Bladder',
        sizePlaceholder: 'Wall mm',
        normalClassic: 'Well distended with smooth, uniform wall thickness. Lumen is clear with no calculus or mass.',
        normalCompact: 'Well distended; smooth wall; clear lumen.',
        rsnaPoints: [
          { label: 'Wall', normalText: 'Smooth, normal thickness', isSizePoint: true },
          { label: 'Lumen', normalText: 'Clear, no calculus or growth' },
        ],
        presets: [
          {
            id: 'kub_cystitis',
            label: 'Cystitis',
            rsnaKey: 'Wall',
            incompatibleWith: ['kub_foley'],
            findingTemplate: 'Diffusely thickened bladder wall with fine internal debris consistent with cystitis.',
            impressionTemplate: 'Cystitis',
          },
          {
            id: 'kub_vesical_stone',
            label: 'Vesical Calculus',
            rsnaKey: 'Calculus',
            incompatibleWith: ['kub_foley'],
            fields: [{ key: 'size', label: 'Size', placeholder: '12', unit: 'mm', type: 'text', defaultValue: '' }],
            findingTemplate: 'A mobile echogenic vesical calculus measuring {{size}} mm is seen within the lumen.',
            impressionTemplate: 'Vesical calculus ({{size}} mm)',
          },
          ...buildBladderParityPresets(
            'kub',
            { cystitisId: 'kub_cystitis', stoneId: 'kub_vesical_stone' },
            { includeStone: false, includePvr: false }
          ),
        ],
      },
      {
        id: 'kub_prostate',
        label: 'Prostate',
        sexFilter: 'Male',
        sizePlaceholder: 'e.g. 24 g',
        normalClassic: '{{sizeClause}} with homogeneous echotexture and intact capsule.',
        normalCompact: '{{sizeClause}}; homogeneous; intact capsule.',
        rsnaPoints: [
          { label: 'Volume', normalText: 'Normal in size', isSizePoint: true },
          { label: 'Parenchyma', normalText: 'Homogeneous, smooth capsule' },
        ],
        presets: [
          {
            id: 'kub_pros_g1',
            label: 'Prostatomegaly Gr I',
            rsnaKey: 'Volume',
            exclusiveGroup: 'kub_pros_grade',
            incompatibleWith: ['kub_pros_post_turp'],
            fields: [{ key: 'weight', label: 'Weight', placeholder: '35', unit: 'g', type: 'text', defaultValue: '' }],
            findingTemplate: 'Enlarged (approx. {{weight}} g) with homogeneous echotexture (Grade I prostatomegaly).',
            impressionTemplate: 'Grade I prostatomegaly ({{weight}} g)',
          },
          {
            id: 'kub_pros_g2',
            label: 'Prostatomegaly Gr II',
            rsnaKey: 'Volume',
            exclusiveGroup: 'kub_pros_grade',
            incompatibleWith: ['kub_pros_post_turp'],
            fields: [{ key: 'weight', label: 'Weight', placeholder: '52', unit: 'g', type: 'text', defaultValue: '' }],
            findingTemplate: 'Moderately enlarged (approx. {{weight}} g) indenting bladder base (Grade II prostatomegaly).',
            impressionTemplate: 'Grade II prostatomegaly ({{weight}} g)',
          },
          {
            id: 'kub_pros_g3',
            label: 'Prostatomegaly Gr III',
            rsnaKey: 'Volume',
            exclusiveGroup: 'kub_pros_grade',
            incompatibleWith: ['kub_pros_post_turp'],
            fields: [{ key: 'weight', label: 'Weight', placeholder: '72', unit: 'g', type: 'text', defaultValue: '' }],
            findingTemplate: 'Markedly enlarged (approx. {{weight}} g) with intravesical protrusion (Grade III prostatomegaly).',
            impressionTemplate: 'Grade III prostatomegaly ({{weight}} g)',
          },
          ...buildProstateExtraPresets('kub_pros', {
            includeCalcification: true,
            incompatibleBaseIds: ['kub_pros_g1', 'kub_pros_g2', 'kub_pros_g3'],
          }),
        ],
      },
    ],
  },
  {
    id: 'lower_abdomen',
    name: 'USG of Lower Abdomen / Pelvis',
    shortTitle: 'Lower Abdomen / Pelvis',
    category: 'Pelvic',
    kind: 'general',
    normalImpression: 'Normal sonographic study of Lower Abdomen / Pelvis.',
    organs: [
      {
        id: 'la_bladder',
        label: 'Urinary Bladder',
        sizePlaceholder: 'Wall mm',
        normalClassic: 'Adequately filled with smooth regular wall. No calculus, growth, or internal debris.',
        normalCompact: 'Adequately filled; smooth wall; clear lumen.',
        rsnaPoints: [
          { label: 'Wall & Lumen', normalText: 'Smooth wall, clear lumen', isSizePoint: true },
        ],
        presets: [
          {
            id: 'la_cystitis',
            label: 'Cystitis',
            incompatibleWith: ['la_foley'],
            findingTemplate: 'Thickened bladder wall with internal floating echoes suggestive of cystitis.',
            impressionTemplate: 'Cystitis',
          },
          ...buildBladderParityPresets(
            'la',
            { cystitisId: 'la_cystitis' },
            { includeStone: true, includePvr: true }
          ),
        ],
      },
      {
        id: 'la_prostate',
        label: 'Prostate & Seminal Vesicles',
        sexFilter: 'Male',
        sizePlaceholder: 'e.g. 20 g',
        normalClassic: 'Prostate is {{sizeClause}} with homogeneous echotexture and intact capsule. Seminal vesicles appear normal.',
        normalCompact: 'Prostate {{sizeClause}}; seminal vesicles normal.',
        rsnaPoints: [
          { label: 'Prostate', normalText: 'Normal in size and echotexture', isSizePoint: true },
          { label: 'Seminal Vesicles', normalText: 'Symmetrical and normal' },
        ],
        presets: [
          {
            id: 'la_bph',
            label: 'Prostatomegaly',
            incompatibleWith: ['la_pros_post_turp'],
            fields: [
              { key: 'grade', label: 'Grade', type: 'select', options: ['Grade I', 'Grade II', 'Grade III'], defaultValue: 'Grade I' },
              { key: 'weight', label: 'Weight', placeholder: '38', unit: 'g', type: 'text', defaultValue: '' },
            ],
            findingTemplate: 'Prostate is enlarged ({{grade}}, approx. {{weight}} g) with uniform echotexture.',
            impressionTemplate: '{{grade}} prostatomegaly ({{weight}} g)',
          },
          ...buildProstateExtraPresets('la_pros', {
            includeCalcification: true,
            incompatibleBaseIds: ['la_bph'],
          }),
        ],
      },
      {
        id: 'la_uterus',
        label: 'Uterus & Endometrium',
        sexFilter: 'Female',
        sizePlaceholder: 'e.g. 7.5 x 4.0 cm',
        normalClassic: 'Anteverted, {{sizeClause}} with homogeneous myometrium. Endometrial stripe is central and uniform (normal thickness).',
        normalCompact: 'Anteverted; {{sizeClause}}; normal myometrium & central endometrium.',
        rsnaPoints: [
          { label: 'Uterus', normalText: 'Anteverted, normal size and myometrium', isSizePoint: true },
          { label: 'Endometrium', normalText: 'Central, regular outline' },
        ],
        presets: [
          {
            id: 'la_fibroid',
            label: 'Uterine Fibroid',
            incompatibleWith: ['la_post_hyst'],
            fields: [{ key: 'size', label: 'Size', placeholder: '3.4', unit: 'cm', type: 'text', defaultValue: '' }],
            findingTemplate: 'Well-defined hypoechoic intramural uterine fibroid measuring {{size}} cm is noted.',
            impressionTemplate: 'Uterine fibroid ({{size}} cm)',
          },
          {
            id: 'la_adenomyosis',
            label: 'Adenomyosis',
            exclusiveGroup: 'la_ut_bulk',
            incompatibleWith: ['la_post_hyst'],
            findingTemplate: 'Uterus is globular and mildly bulky with heterogeneous asymmetric myometrium and indistinct junctional zone suggestive of adenomyosis.',
            impressionTemplate: 'Features suggestive of adenomyosis',
          },
          {
            id: 'la_bulky',
            label: 'Bulky Uterus',
            exclusiveGroup: 'la_ut_bulk',
            incompatibleWith: ['la_post_hyst'],
            fields: [{ key: 'size', label: 'Size', placeholder: '9.5 x 5.2', unit: 'cm', type: 'text', defaultValue: '' }],
            findingTemplate: 'Uterus is bulky measuring {{size}} cm with uniform myometrial echoes.',
            impressionTemplate: 'Bulky uterus',
          },
          ...buildUterusExtraPresets('la', {
            includePostHyst: true,
            existingActiveIds: ['la_fibroid', 'la_adenomyosis', 'la_bulky'],
          }),
        ],
      },
      {
        id: 'la_right_ovary',
        label: 'Right Ovary & Adnexa',
        sexFilter: 'Female',
        sizePlaceholder: 'e.g. 3.1 x 2.0 cm',
        normalClassic: '{{sizeClause}}, normal morphology. No cyst or adnexal mass.',
        normalCompact: '{{sizeClause}}; no cyst or mass.',
        rsnaPoints: [{ label: 'Morphology', normalText: 'Normal size and follicular pattern', isSizePoint: true }],
        presets: [
          {
            id: 'la_ro_cyst',
            label: 'Right Ovarian Cyst',
            fields: [
              { key: 'type', label: 'Type', type: 'select', options: ['simple', 'hemorrhagic', 'endometriotic'], defaultValue: 'simple' },
              { key: 'size', label: 'Size', placeholder: '4.5', unit: 'cm', type: 'text', defaultValue: '' },
            ],
            findingTemplate: 'A {{type}} cyst measuring {{size}} cm is seen in the right ovary.',
            impressionTemplate: 'Right {{type}} ovarian cyst ({{size}} cm)',
          },
          {
            id: 'la_ro_pco',
            label: 'PCO Pattern',
            findingTemplate: 'Mildly bulky right ovary with peripheral string-of-pearls follicles and echogenic central stroma.',
            impressionTemplate: 'Right polycystic ovarian morphology',
          },
          ...buildOvaryAdnexaExtraPresets('right'),
        ],
      },
      {
        id: 'la_left_ovary',
        label: 'Left Ovary & Adnexa',
        sexFilter: 'Female',
        sizePlaceholder: 'e.g. 3.0 x 1.9 cm',
        normalClassic: '{{sizeClause}}, normal morphology. No cyst or adnexal mass.',
        normalCompact: '{{sizeClause}}; no cyst or mass.',
        rsnaPoints: [{ label: 'Morphology', normalText: 'Normal size and follicular pattern', isSizePoint: true }],
        presets: [
          {
            id: 'la_lo_cyst',
            label: 'Left Ovarian Cyst',
            fields: [
              { key: 'type', label: 'Type', type: 'select', options: ['simple', 'hemorrhagic', 'endometriotic'], defaultValue: 'simple' },
              { key: 'size', label: 'Size', placeholder: '4.0', unit: 'cm', type: 'text', defaultValue: '' },
            ],
            findingTemplate: 'A {{type}} cyst measuring {{size}} cm is seen in the left ovary.',
            impressionTemplate: 'Left {{type}} ovarian cyst ({{size}} cm)',
          },
          {
            id: 'la_lo_pco',
            label: 'PCO Pattern',
            findingTemplate: 'Mildly bulky left ovary with peripheral small follicles and echogenic central stroma.',
            impressionTemplate: 'Left polycystic ovarian morphology',
          },
          ...buildOvaryAdnexaExtraPresets('left'),
        ],
      },
      {
        id: 'la_pod_rif',
        label: 'POD & Iliac Fossae',
        normalClassic: 'Pouch of Douglas is free of fluid. No focal collection, mass, or probe tenderness in either iliac fossa.',
        normalCompact: 'POD clear; no iliac fossa mass or fluid.',
        rsnaPoints: [
          { label: 'POD', normalText: 'No free fluid' },
          { label: 'Iliac Fossae', normalText: 'No mass, collection, or dilated appendix' },
        ],
        presets: [
          {
            id: 'la_pod_fluid',
            label: 'Free Fluid in POD',
            fields: [{ key: 'grade', label: 'Amount', type: 'select', options: ['Mild', 'Moderate'], defaultValue: 'Mild' }],
            findingTemplate: '{{grade}} free fluid is noted in the Pouch of Douglas.',
            impressionTemplate: '{{grade}} free fluid in POD',
          },
          {
            id: 'la_appendicitis',
            label: 'Acute Appendicitis',
            fields: [{ key: 'diam', label: 'Diameter', placeholder: '8.5', unit: 'mm', type: 'text', defaultValue: '' }],
            findingTemplate: 'A blind-ending non-compressible tubular structure measuring {{diam}} mm in outer diameter is noted in the RIF with surrounding echogenic fat and probe tenderness.',
            impressionTemplate: 'Features suggestive of acute appendicitis',
          },
          ...buildPelvicPeritoneumExtraPresets('la_pod_rif'),
        ],
      },
    ],
  },
  {
    id: 'early_pregnancy',
    name: 'USG of Early Pregnancy (1st Trimester / Dating Scan)',
    shortTitle: 'Early Pregnancy',
    category: 'Obstetrics',
    kind: 'early_pregnancy',
    normalImpression: 'Single live early intrauterine pregnancy.',
    organs: [
      {
        id: 'ep_gsac',
        label: 'Uterus & Gestational Sac',
        sizePlaceholder: 'MSD mm',
        sizeUnitHint: 'mm',
        normalClassic:
          'Gravid uterus with normal myometrium showing a single regular intrauterine gestational sac with well-formed decidual reaction. No subchorionic hemorrhage.',
        normalCompact: 'Gravid uterus; single regular intrauterine G-sac; no SCH.',
        rsnaPoints: [
          { label: 'Uterus & G-Sac', normalText: 'Gravid uterus; single intrauterine sac with regular outline', isSizePoint: true },
          { label: 'Decidual Reaction', normalText: 'Adequate; no subchorionic hemorrhage' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'ep_sch',
            label: 'Subchorionic Hemorrhage (SCH)',
            tier: 'quick',
            rsnaKey: 'Subchorionic Space',
            keywords: ['hematoma', 'sch', 'threatened abortion', 'collection'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '2.4 x 1.1', unit: 'cm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A crescentic hypoechoic subchorionic collection measuring {size} cm is noted adjacent to the gestational sac.',
            impressionTemplate: 'Subchorionic hemorrhage (threatened abortion).',
          },
          {
            id: 'ep_early_twin',
            label: 'Early Twin Pregnancy',
            tier: 'quick',
            rsnaKey: 'Gestational Sacs',
            suppressLiveSummary: true,
            exclusiveGroup: 'ep_outcome',
            keywords: ['twin', 'multiple', 'dcda', 'mcda', 'chorionicity'],
            fields: [
              { key: 'type', label: 'Chorionicity', type: 'select', options: ['DCDA', 'MCDA', 'MCMA'], defaultValue: 'DCDA' },
            ],
            findingTemplate:
              'Two intrauterine gestational sacs seen (Chorionicity: {type}) with live fetal poles.',
            impressionTemplate: 'Live twin intrauterine pregnancy ({type}).',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'ep_ectopic',
            label: 'Ectopic Pregnancy',
            tier: 'advanced',
            rsnaKey: 'Adnexa / Ectopic',
            suppressLiveSummary: true,
            exclusiveGroup: 'ep_outcome',
            incompatibleWith: ['ep_sch'],
            keywords: ['tubal', 'extrauterine', 'adnexal mass', 'ruptured ectopic'],
            fields: [
              { key: 'size', label: 'Mass', placeholder: '3.2', unit: 'cm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
              { key: 'fluid', label: 'POD Fluid', type: 'select', options: ['minimal', 'mild', 'moderate', 'marked'], defaultValue: 'mild' },
            ],
            findingTemplate:
              'Uterus is empty with thickened decidualized endometrium. A complex adnexal mass (extrauterine gestational sac) measuring {size} cm is noted in the {side} adnexa with {fluid} free fluid in POD.',
            impressionTemplate: 'Features suggestive of {side} ectopic pregnancy (urgent clinical correlation advised).',
          },
          {
            id: 'ep_molar',
            label: 'Molar Pregnancy (GTD)',
            tier: 'advanced',
            rsnaKey: 'Endometrial Cavity',
            suppressLiveSummary: true,
            exclusiveGroup: 'ep_outcome',
            incompatibleWith: ['ep_sch'],
            keywords: ['hydatidiform mole', 'snowstorm', 'gtd', 'choriocarcinoma'],
            findingTemplate:
              "Uterus is enlarged for dates and filled with heterogeneous echogenic mass containing multiple tiny anechoic cystic spaces ('snowstorm' appearance).",
            impressionTemplate: 'Features suggestive of complete hydatidiform mole (Beta-hCG correlation advised).',
          },
          {
            id: 'ep_pul',
            label: 'Pregnancy of Unknown Location (PUL)',
            tier: 'advanced',
            rsnaKey: 'Gestational Sac',
            suppressLiveSummary: true,
            exclusiveGroup: 'ep_outcome',
            incompatibleWith: ['ep_sch'],
            keywords: ['pul', 'no sac', 'early scan', 'beta hcg'],
            findingTemplate:
              'No definite intrauterine or extrauterine gestational sac is visualized at present.',
            impressionTemplate: 'Pregnancy of unknown location (correlate with Beta-hCG and follow-up TVS).',
          },
        ],
      },
      {
        id: 'ep_embryo',
        label: 'Yolk Sac, Fetal Pole & Cardiac Activity',
        normalClassic:
          'Yolk sac is seen and normal. A single fetal pole is visualized showing regular cardiac activity.',
        normalCompact: 'Yolk sac normal; single fetal pole with regular cardiac activity.',
        rsnaPoints: [
          { label: 'Yolk Sac & Fetal Pole', normalText: 'Yolk sac seen, normal; single fetal pole visualized', isSizePoint: true },
          { label: 'Cardiac Activity', normalText: 'Present and regular' },
        ],
        presets: [
          {
            id: 'ep_no_fetal_pole',
            label: 'Fetal Pole Not Seen (Repeat Scan)',
            tier: 'quick',
            rsnaKey: 'Embryo / Fetal Pole',
            suppressLiveSummary: true,
            exclusiveGroup: 'ep_embryo_viability',
            keywords: ['no fetal pole', 'not seen', 'early scan', 'indeterminate', 'repeat scan'],
            findingTemplate:
              'Yolk sac is seen. No definite fetal pole is visualized at present (early gestation; not conclusive for blighted ovum).',
            impressionTemplate:
              'Early intrauterine gestational sac; fetal pole not yet seen (repeat scan in 7–10 days advised to confirm viability).',
          },
          {
            id: 'ep_no_cardiac_early',
            label: 'Cardiac Activity Not Seen (Indeterminate)',
            tier: 'quick',
            rsnaKey: 'Cardiac Activity',
            suppressLiveSummary: true,
            exclusiveGroup: 'ep_embryo_viability',
            keywords: ['no cardiac', 'cardiac activity not seen', 'indeterminate viability', 'repeat scan'],
            findingTemplate:
              'Yolk sac and a small fetal pole are visualized; fetal cardiac activity is not yet clearly detected (indeterminate viability).',
            impressionTemplate:
              'Early intrauterine pregnancy with indeterminate viability — cardiac activity not yet detected (repeat scan in 7–10 days advised).',
          },
          {
            id: 'ep_bradycardia',
            label: 'Fetal Bradycardia',
            tier: 'quick',
            rsnaKey: 'Cardiac Activity',
            exclusiveGroup: 'ep_embryo_viability',
            keywords: ['slow heart rate', 'fhr'],
            fields: [{ key: 'bpm', label: 'FHR', placeholder: '92', unit: 'bpm', type: 'text', defaultValue: '' }],
            findingTemplate: 'Fetal cardiac activity is present but slow ({bpm} bpm); close interval follow-up advised.',
            impressionTemplate: 'Embryonic bradycardia ({bpm} bpm).',
          },
          {
            id: 'ep_enlarged_ys',
            label: 'Enlarged / Calcified Yolk Sac',
            tier: 'advanced',
            rsnaKey: 'Yolk Sac',
            keywords: ['yolk sac', 'abnormal yolk sac'],
            fields: [{ key: 'size', label: 'Diameter', placeholder: '7.2', unit: 'mm', type: 'text', defaultValue: '' }],
            findingTemplate: 'Yolk sac appears enlarged measuring {size} mm; interval follow-up scan advised.',
            impressionTemplate: 'Enlarged yolk sac ({size} mm) — interval follow-up advised.',
          },
        ],
      },
      {
        id: 'ep_adnexa',
        label: 'Adnexa, Ovaries & POD',
        sizePlaceholder: 'Cervix mm',
        normalClassic:
          'Both ovaries and adnexa appear normal with no adnexal mass. No free fluid in Pouch of Douglas.',
        normalCompact: 'Adnexa normal; no POD free fluid.',
        rsnaPoints: [
          { label: 'Adnexa & Ovaries', normalText: 'Normal ovaries, no adnexal mass' },
          { label: 'POD', normalText: 'No free fluid in Pouch of Douglas', isSizePoint: true },
        ],
        presets: [
          {
            id: 'ep_corpus_luteum',
            label: 'Corpus Luteum Cyst',
            tier: 'quick',
            rsnaKey: 'Ovaries',
            keywords: ['luteal cyst', 'ovary'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
              { key: 'size', label: 'Size', placeholder: '26', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate: 'A corpus luteal cyst measuring {size} mm is seen in the {side} ovary.',
            impressionTemplate: '{side} corpus luteum cyst ({size} mm).',
          },
          {
            id: 'ep_pod_fluid',
            label: 'Free Fluid in POD',
            tier: 'quick',
            rsnaKey: 'POD',
            keywords: ['pouch of douglas', 'pelvic fluid'],
            fields: [{ key: 'grade', label: 'Amount', type: 'select', options: ['Minimal', 'Mild', 'Moderate'], defaultValue: 'Mild' }],
            findingTemplate: '{grade} free fluid is noted in the Pouch of Douglas.',
            impressionTemplate: '{grade} free fluid in POD.',
          },
          {
            id: 'ep_os_open',
            label: 'Cervical Funneling / Open Os',
            tier: 'advanced',
            rsnaKey: 'Cervix',
            keywords: ['short cervix', 'incompetence', 'open os'],
            findingTemplate: 'Mild funneling at the internal cervical os with shortened cervical length.',
            impressionTemplate: 'Shortened cervix with internal os funneling.',
          },
        ],
      },
    ],
  },
  {
    id: 'abortion_loss',
    name: 'USG of Abortion / Early Pregnancy Loss',
    shortTitle: 'Abortion / Pregnancy Loss',
    category: 'Obstetrics',
    kind: 'general',
    normalImpression:
      'Empty uterine cavity; no retained products of conception (complete abortion / post-evacuation).',
    organs: [
      {
        id: 'ab_uterus',
        label: 'Uterus & Endometrial Cavity',
        sizePlaceholder: 'ET mm',
        normalClassic:
          'Uterus is anteverted and mildly bulky with empty, thin linear endometrial cavity. No retained products of conception (RPOC) are seen.',
        normalCompact: 'Anteverted, mildly bulky uterus; empty linear endometrium; no RPOC.',
        rsnaPoints: [
          { label: 'Uterus', normalText: 'Anteverted, mildly bulky, homogeneous myometrium' },
          { label: 'Endometrial Cavity', normalText: 'Empty, thin linear stripe; no RPOC seen', isSizePoint: true },
        ],
        presets: [
          {
            id: 'ab_rpoc',
            label: 'Incomplete Abortion (RPOC)',
            tier: 'quick',
            rsnaKey: 'Endometrial Cavity',
            exclusiveGroup: 'ab_type',
            keywords: ['incomplete', 'retained products', 'rpoc', 'clots'],
            fields: [
              { key: 'size', label: 'Thickness', placeholder: '22', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Endometrial cavity is distended with heterogeneous echogenic contents and clots measuring {size} mm, suggestive of retained products of conception (RPOC).',
            impressionTemplate: 'Incomplete abortion with retained products of conception (RPOC).',
          },
          {
            id: 'ab_complete',
            label: 'Complete Abortion',
            tier: 'quick',
            rsnaKey: 'Endometrial Cavity',
            exclusiveGroup: 'ab_type',
            keywords: ['empty uterus', 'complete miscarriage', 'thin endometrium'],
            fields: [
              { key: 'size', label: 'ET', placeholder: '6', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Uterus is mildly bulky with empty, thin linear endometrial cavity ({size} mm). No retained products of conception seen.',
            impressionTemplate: 'Complete abortion.',
          },
          {
            id: 'ab_missed',
            label: 'Missed Abortion (Embryonic Demise)',
            tier: 'quick',
            rsnaKey: 'Gestational Sac & Embryo',
            exclusiveGroup: 'ab_type',
            keywords: ['missed miscarriage', 'absent cardiac', 'demise', 'non viable'],
            fields: [
              { key: 'size', label: 'CRL', placeholder: '12', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'ga', label: 'Est. GA', placeholder: '7 wks 3 days', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Single intrauterine gestational sac with fetal pole (CRL: {size} mm, ~{ga}). Fetal cardiac activity is absent.',
            impressionTemplate: 'Missed abortion (early embryonic demise, ~{ga}).',
          },
          {
            id: 'ab_blighted',
            label: 'Blighted Ovum (Anembryonic)',
            tier: 'quick',
            rsnaKey: 'Gestational Sac',
            exclusiveGroup: 'ab_type',
            keywords: ['empty sac', 'anembryonic', 'no fetal pole'],
            fields: [
              { key: 'size', label: 'MSD', placeholder: '26', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A single empty intrauterine gestational sac (MSD: {size} mm) is seen without any definite yolk sac or fetal pole.',
            impressionTemplate: 'Anembryonic pregnancy (Blighted ovum).',
          },
          {
            id: 'ab_inevitable',
            label: 'Inevitable Abortion',
            tier: 'quick',
            rsnaKey: 'Gestational Sac & Lower Segment',
            exclusiveGroup: 'ab_type',
            keywords: ['low sac', 'open os', 'cervical canal'],
            findingTemplate:
              'Deformed gestational sac is seen displaced into the lower uterine segment / cervical canal with open internal cervical os.',
            impressionTemplate: 'Inevitable abortion (clinical correlation advised).',
          },
          {
            id: 'ab_threatened',
            label: 'Threatened Abortion (Live Sac + SCH)',
            tier: 'advanced',
            rsnaKey: 'Gestational Sac & Subchorionic Space',
            exclusiveGroup: 'ab_type',
            keywords: ['sch', 'subchorionic hemorrhage', 'threatened'],
            fields: [
              { key: 'size', label: 'SCH Size', placeholder: '2.4 x 1.1', unit: 'cm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Live intrauterine gestational sac with a crescentic hypoechoic subchorionic hemorrhage measuring {size} cm adjacent to the sac.',
            impressionTemplate: 'Threatened abortion with subchorionic hemorrhage.',
          },
          {
            id: 'ab_septic',
            label: 'Septic Abortion',
            tier: 'advanced',
            rsnaKey: 'Endometrial Cavity',
            exclusiveGroup: 'ab_type',
            keywords: ['infection', 'gas', 'foul', 'endometritis', 'septic'],
            findingTemplate:
              'Bulky, tender uterus with thickened heterogeneous endometrial contents, bright echogenic gas foci, and surrounding pelvic inflammatory changes.',
            impressionTemplate: 'Features suggestive of septic abortion (urgent clinical correlation advised).',
          },
          {
            id: 'ab_molar',
            label: 'Molar Pregnancy (GTD)',
            tier: 'advanced',
            rsnaKey: 'Endometrial Cavity',
            exclusiveGroup: 'ab_type',
            keywords: ['hydatidiform mole', 'snowstorm', 'gtd'],
            findingTemplate:
              "Uterus is enlarged and filled with heterogeneous echogenic mass containing multiple tiny anechoic cystic spaces ('snowstorm' appearance).",
            impressionTemplate: 'Features suggestive of complete hydatidiform mole (Beta-hCG correlation advised).',
          },
        ],
      },
      {
        id: 'ab_cervix',
        label: 'Cervix & Internal Os',
        sizePlaceholder: 'Length mm',
        normalClassic: 'Cervix appears normal in length and echotexture with closed internal cervical os.',
        normalCompact: 'Cervix normal; internal cervical os closed.',
        rsnaPoints: [{ label: 'Cervical Canal & Os', normalText: 'Closed internal os; clear cervical canal', isSizePoint: true }],
        presets: [
          {
            id: 'ab_os_open',
            label: 'Open / Dilated Internal Os',
            tier: 'quick',
            rsnaKey: 'Internal Os',
            keywords: ['dilated cervix', 'open os', 'inevitable'],
            fields: [{ key: 'size', label: 'Dilatation', placeholder: '12', unit: 'mm', type: 'text', defaultValue: '' }],
            findingTemplate: 'Internal cervical os is dilated ({size} mm) with cervical shortening.',
            impressionTemplate: 'Dilated internal cervical os.',
          },
          {
            id: 'ab_cervical_products',
            label: 'Products / Clots in Cervical Canal',
            tier: 'quick',
            rsnaKey: 'Cervical Canal',
            keywords: ['clots', 'rpoc in cervix', 'expulsion'],
            findingTemplate: 'Heterogeneous echogenic products or blood clots are seen passing through the dilated cervical canal.',
            impressionTemplate: 'Products of conception / clots in the cervical canal.',
          },
        ],
      },
      {
        id: 'ab_adnexa',
        label: 'Adnexa, Ovaries & POD',
        normalClassic:
          'Both ovaries and adnexa appear normal with no ectopic gestational sac or adnexal mass. No free fluid in Pouch of Douglas.',
        normalCompact: 'Adnexa normal; no ectopic mass; POD clear.',
        rsnaPoints: [
          { label: 'Adnexa & Ovaries', normalText: 'Normal ovaries; no ectopic gestational sac' },
          { label: 'POD', normalText: 'No free fluid in Pouch of Douglas' },
        ],
        presets: [
          {
            id: 'ab_pod_fluid',
            label: 'Free Fluid / Hemoperitoneum in POD',
            tier: 'quick',
            rsnaKey: 'POD',
            keywords: ['free fluid', 'hemoperitoneum', 'blood', 'cul de sac'],
            fields: [
              { key: 'grade', label: 'Amount', type: 'select', options: ['Minimal', 'Mild', 'Moderate', 'Marked'], defaultValue: 'Mild' },
            ],
            findingTemplate: '{grade} free fluid with low-level internal echoes is noted in the Pouch of Douglas.',
            impressionTemplate: '{grade} free fluid in POD.',
          },
          {
            id: 'ab_corpus_luteum',
            label: 'Corpus Luteum Cyst',
            tier: 'quick',
            rsnaKey: 'Ovaries',
            keywords: ['luteal cyst', 'ovary'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
              { key: 'size', label: 'Size', placeholder: '26', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate: 'A corpus luteal cyst measuring {size} mm is seen in the {side} ovary.',
            impressionTemplate: '{side} corpus luteum cyst ({size} mm).',
          },
          {
            id: 'ab_ectopic',
            label: 'Ectopic Pregnancy (Rule Out)',
            tier: 'advanced',
            rsnaKey: 'Adnexa',
            keywords: ['tubal', 'extrauterine', 'adnexal mass'],
            fields: [
              { key: 'size', label: 'Mass', placeholder: '3.2', unit: 'cm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
            ],
            findingTemplate:
              'A complex adnexal mass (extrauterine gestational sac) measuring {size} cm is noted in the {side} adnexa.',
            impressionTemplate: 'Suspicious for {side} ectopic pregnancy (urgent clinical correlation advised).',
          },
        ],
      },
    ],
  },
  {
    id: 'pregnancy_profile',
    name: 'USG of Pregnancy Profile (2nd & 3rd Trimester)',
    shortTitle: 'Pregnancy Profile',
    category: 'Obstetrics',
    kind: 'pregnancy_profile',
    normalImpression: 'Single live intrauterine pregnancy with normal interval growth.',
    organs: [
      {
        id: 'pp_fetus',
        label: 'Fetal Viability',
        normalClassic:
          'Single live intrauterine fetus showing regular cardiac pulsation and active spontaneous somatic movements.',
        normalCompact: 'Single live fetus; regular FHR; active movements.',
        rsnaPoints: [
          { label: 'Viability & Activity', normalText: 'Single live fetus with regular cardiac activity and active fetal movements' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'pp_nuchal_cord',
            label: 'Nuchal Cord',
            tier: 'quick',
            rsnaKey: 'Umbilical Cord',
            keywords: ['cord around neck', 'loop', 'nuchal'],
            fields: [
              { key: 'count', label: 'Loops', type: 'select', options: ['Single', 'Double', 'Multiple'], defaultValue: 'Single' },
            ],
            findingTemplate: '{count} loop(s) of umbilical cord noted around the fetal neck.',
            impressionTemplate: '{count} loop(s) of nuchal cord.',
          },
          {
            id: 'pp_iugr',
            label: 'IUGR / FGR',
            tier: 'quick',
            rsnaKey: 'Fetal Growth',
            exclusiveGroup: 'pp_growth',
            keywords: ['growth restriction', 'small for gestational age', 'sga', 'doppler'],
            findingTemplate:
              'Fetal biometry lags behind gestational age (EFW < 10th percentile), suggestive of fetal growth restriction.',
            impressionTemplate: 'Intrauterine growth restriction (Doppler study advised).',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'pp_iud',
            label: 'Intrauterine Fetal Demise (IUD)',
            tier: 'advanced',
            rsnaKey: 'Viability',
            suppressLiveSummary: true,
            keywords: ['stillbirth', 'spalding', 'absent cardiac', 'demise', 'iud'],
            fields: [
              { key: 'status', label: 'Spalding Sign', type: 'select', options: ['is noted', 'is not seen'], defaultValue: 'is not seen' },
              { key: 'ga', label: 'Est. GA', placeholder: '28 wks 4 days', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Fetal cardiac activity and somatic movements are absent. Overlapping of skull bones (Spalding sign) {status}.',
            impressionTemplate: 'Intrauterine fetal demise (IUD) corresponding to {ga}.',
          },
          {
            id: 'pp_macrosomia',
            label: 'Macrosomia / LGA',
            tier: 'advanced',
            rsnaKey: 'Fetal Growth',
            exclusiveGroup: 'pp_growth',
            keywords: ['large baby', 'lga', 'gdm', 'high efw'],
            fields: [
              { key: 'efw', label: 'EFW', placeholder: '4150', unit: 'gm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Estimated fetal weight ({efw} gm) is above the 90th percentile for gestational age.',
            impressionTemplate: 'Fetal macrosomia (large for gestational age).',
          },
        ],
      },
      {
        id: 'pp_presentation',
        label: 'Presentation',
        normalClassic: 'Fetal presentation is cephalic.',
        normalCompact: 'Cephalic presentation.',
        rsnaPoints: [
          { label: 'Lie & Presentation', normalText: 'Cephalic presentation' },
        ],
        presets: [
          {
            id: 'pp_unstable_lie',
            label: 'Variable / Unstable Lie',
            tier: 'advanced',
            rsnaKey: 'Lie & Presentation',
            keywords: ['unstable lie', 'variable presentation'],
            findingTemplate: 'Fetal presentation is variable at the time of examination.',
            impressionTemplate: 'Variable fetal lie / presentation.',
          },
        ],
      },
      {
        id: 'pp_placenta',
        label: 'Placenta',
        normalClassic:
          'Placenta is situated normally away from the internal cervical os with maturation appropriate for gestational age. No retroplacental hematoma.',
        normalCompact: 'Upper segment placenta; clear of internal os; no hematoma.',
        rsnaPoints: [
          { label: 'Location & Maturity', normalText: 'Upper uterine segment, away from internal os' },
          { label: 'Retroplacental Space', normalText: 'Clear, no abruption' },
        ],
        presets: [
          // Tier 1: Quick Chip
          {
            id: 'pp_previa',
            label: 'Placenta Previa',
            tier: 'quick',
            rsnaKey: 'Placenta',
            keywords: ['low lying', 'marginal', 'complete previa', 'bleeding'],
            fields: [
              { key: 'type', label: 'Type', type: 'select', options: ['Low-lying', 'Marginal', 'Complete'], defaultValue: 'Low-lying' },
              { key: 'distance', label: 'Dist. from Os', placeholder: '12', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Placenta is {type} ({osRelation}).',
            impressionTemplate: 'Placenta previa ({type}).',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'pp_abruption',
            label: 'Placental Abruption',
            tier: 'advanced',
            rsnaKey: 'Retroplacental Space',
            keywords: ['abruptio', 'retroplacental hematoma', 'hemorrhage'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '4.5 x 2.2', unit: 'cm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A retroplacental hypoechoic to heterogeneous collection measuring {size} cm is noted behind the placenta.',
            impressionTemplate: 'Features suggestive of placental abruption (urgent obstetric correlation advised).',
          },
          {
            id: 'pp_accreta',
            label: 'Placenta Accreta Spectrum (Suspected)',
            tier: 'advanced',
            rsnaKey: 'Placenta & Scar',
            keywords: ['pas', 'lacunae', 'increta', 'percreta', 'scar'],
            findingTemplate:
              'Loss of retroplacental clear zone with multiple irregular placental lacunae and myometrial thinning over prior scar.',
            impressionTemplate: 'Features suspicious for placenta accreta spectrum (MRI and Doppler evaluation advised).',
          },
        ],
      },
      {
        id: 'pp_liquor',
        label: 'Amniotic Fluid (Liquor)',
        normalClassic: 'Amniotic fluid volume is adequate for gestational age with clear echogenicity.',
        normalCompact: 'Adequate amniotic fluid volume.',
        rsnaPoints: [{ label: 'Volume', normalText: 'Adequate for gestational age' }],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'pp_oligo',
            label: 'Oligohydramnios',
            tier: 'quick',
            rsnaKey: 'Volume',
            exclusiveGroup: 'pp_liquor_vol',
            keywords: ['low liquor', 'reduced afi', 'low sdp'],
            fields: [
              { key: 'grade', label: 'Severity', type: 'select', options: ['Mild', 'Moderate', 'Severe'], defaultValue: 'Moderate' },
            ],
            findingTemplate: 'Amniotic fluid volume is reduced{liquorDetail}.',
            impressionTemplate: '{grade} Oligohydramnios{liquorImpSuffix}.',
          },
          {
            id: 'pp_poly',
            label: 'Polyhydramnios',
            tier: 'quick',
            rsnaKey: 'Volume',
            exclusiveGroup: 'pp_liquor_vol',
            keywords: ['high liquor', 'excess fluid', 'increased afi'],
            fields: [
              { key: 'grade', label: 'Severity', type: 'select', options: ['Mild', 'Moderate', 'Severe'], defaultValue: 'Mild' },
            ],
            findingTemplate: 'Amniotic fluid volume is increased{liquorDetail}.',
            impressionTemplate: '{grade} Polyhydramnios{liquorImpSuffix}.',
          },
        ],
      },
      {
        id: 'pp_anatomy',
        label: 'Fetal Gross Anatomy & Spine',
        normalClassic:
          'Visualized fetal cranium, spine, four-chamber cardiac view, stomach bubble, kidneys, and urinary bladder appear grossly normal for gestational age.',
        normalCompact: 'Gross fetal anatomy (cranium, spine, heart, stomach, kidneys, bladder) appears normal.',
        rsnaPoints: [
          { label: 'Cranium & Spine', normalText: 'Intact calvarium and regular spinal alignment' },
          { label: 'Thorax & Abdomen', normalText: 'Four-chamber heart, stomach bubble, kidneys, and bladder visualized' },
        ],
        presets: [
          {
            id: 'pp_gross_anomaly',
            label: 'Gross Fetal Anomaly',
            tier: 'advanced',
            rsnaKey: 'Congenital Anomaly',
            keywords: ['anencephaly', 'hydrocephalus', 'spina bifida', 'hydronephrosis', 'gastroschisis', 'malformation'],
            fields: [
              {
                key: 'anomaly_type',
                label: 'Anomaly',
                type: 'select',
                options: [
                  'Anencephaly',
                  'Hydrocephalus',
                  'Spina Bifida',
                  'Bilateral Hydronephrosis',
                  'Gastroschisis',
                ],
                defaultValue: 'Hydrocephalus',
              },
            ],
            findingTemplate: 'Sonographic features of {anomaly_type} are noted.',
            impressionTemplate: 'Gross congenital anomaly: {anomaly_type} (targeted anomaly scan advised).',
          },
        ],
      },
      {
        id: 'pp_cervix',
        label: 'Maternal Cervix & Adnexa',
        normalClassic: 'Internal cervical os is closed. No gross adnexal mass detected.',
        normalCompact: 'Internal os closed; adnexa unremarkable.',
        rsnaPoints: [{ label: 'Cervix', normalText: 'Closed internal os' }],
        presets: [
          {
            id: 'pp_short_cx',
            label: 'Short Cervix / Funneling',
            tier: 'advanced',
            rsnaKey: 'Cervix',
            keywords: ['cervical incompetence', 'funneling', 'shortened', 'preterm'],
            fields: [{ key: 'size', label: 'Length', placeholder: '21', unit: 'mm', type: 'text', defaultValue: '' }],
            findingTemplate: 'Cervical length is shortened ({size} mm) with internal os funneling.',
            impressionTemplate: 'Short cervix with internal os funneling.',
          },
        ],
      },
    ],
  },
  {
    id: 'postpartum',
    name: 'USG of Postpartum / Puerperium',
    shortTitle: 'Postpartum / Puerperium',
    category: 'Obstetrics',
    kind: 'postpartum',
    normalImpression: 'Normal postpartum sonographic study with no retained products of conception.',
    organs: [
      {
        id: 'post_uterus',
        label: 'Uterus',
        sizePlaceholder: 'e.g. 12.5 x 6.8 cm',
        sizeUnitHint: 'cm',
        normalClassic:
          'Uterus is involuting as expected for postpartum status with homogeneous myometrium.',
        normalCompact: 'Involuting postpartum uterus; homogeneous myometrium.',
        rsnaPoints: [
          { label: 'Size & Involution', normalText: 'Involuting as expected for postpartum status', isSizePoint: true },
          { label: 'Myometrium', normalText: 'Homogeneous echotexture' },
        ],
        presets: [
          {
            id: 'post_subinvolution',
            label: 'Subinvolution of Uterus',
            tier: 'advanced',
            rsnaKey: 'Size & Involution',
            keywords: ['bulky uterus', 'delayed involution', 'enlarged'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '15.2 x 8.4', unit: 'cm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Uterus appears larger than expected for the postpartum day (measuring {size} cm) with bulky myometrium.',
            impressionTemplate: 'Postpartum subinvolution of uterus.',
          },
        ],
      },
      {
        id: 'post_endometrium',
        label: 'Endometrial Cavity',
        sizePlaceholder: 'ET mm',
        sizeUnitHint: 'mm',
        normalClassic:
          'Empty or contains minimal linear lochia; no retained products of conception seen.',
        normalCompact: 'Empty or minimal lochia; no RPOC seen.',
        rsnaPoints: [
          { label: 'Cavity', normalText: 'Empty or minimal linear lochia, no retained products', isSizePoint: true },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'post_rpoc',
            label: 'Retained Products of Conception (RPOC)',
            tier: 'quick',
            rsnaKey: 'Endometrial Cavity',
            keywords: ['rpoc', 'placental tissue', 'pph', 'retained'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '3.2 x 2.1', unit: 'cm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A heterogeneous echogenic mass measuring {size} cm is seen within the endometrial cavity, suggestive of retained products of conception.',
            impressionTemplate: 'Retained products of conception (RPOC).',
          },
          {
            id: 'post_endometritis',
            label: 'Endometritis / Lochiometra',
            tier: 'quick',
            rsnaKey: 'Endometrial Cavity',
            keywords: ['infection', 'gas', 'puerperal sepsis', 'lochiometra', 'fluid'],
            fields: [
              { key: 'size', label: 'Distension', placeholder: '18', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Endometrial cavity is distended ({size} mm) with turbid fluid, internal echoes, and echogenic gas foci.',
            impressionTemplate: 'Features suggestive of postpartum endometritis and lochiometra.',
          },
        ],
      },
      {
        id: 'post_lscs_scar',
        label: 'LSCS Scar Site',
        deliveryModeFilter: 'Post-LSCS',
        normalClassic:
          'Lower uterine segment scar site appears intact with no significant hematoma.',
        normalCompact: 'LUS scar site intact; no hematoma.',
        rsnaPoints: [
          { label: 'LUS Scar', normalText: 'Intact lower uterine segment scar; no bladder flap hematoma' },
        ],
        presets: [
          // Tier 1: Quick Chip
          {
            id: 'post_bladder_flap',
            label: 'LSCS Bladder Flap Hematoma',
            tier: 'quick',
            rsnaKey: 'Bladder Flap',
            keywords: ['hematoma', 'lus', 'cesarean', 'collection'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '4.8 x 3.2', unit: 'cm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A heterogeneous collection measuring {size} cm is noted anterior to the lower uterine segment (between uterus and urinary bladder), likely bladder flap hematoma.',
            impressionTemplate: 'Post-LSCS bladder flap hematoma ({size} cm).',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'post_scar_dehiscence',
            label: 'Uterine Scar Dehiscence',
            tier: 'advanced',
            rsnaKey: 'Myometrial Scar',
            keywords: ['defect', 'rupture', 'discontinuity', 'lscs'],
            fields: [
              { key: 'size', label: 'Defect', placeholder: '14', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A focal myometrial defect measuring {size} mm is noted at the lower uterine segment LSCS scar site.',
            impressionTemplate: 'Suspicious for uterine scar dehiscence (correlate clinically).',
          },
        ],
      },
      {
        id: 'post_adnexa',
        label: 'Adnexa & Ovaries',
        normalClassic: 'Both ovaries and adnexa appear normal.',
        normalCompact: 'Adnexa and ovaries normal.',
        rsnaPoints: [{ label: 'Ovaries & Adnexa', normalText: 'Normal bilaterally' }],
        presets: [
          {
            id: 'post_ovt',
            label: 'Postpartum Ovarian Vein Thrombosis',
            tier: 'advanced',
            rsnaKey: 'Vascular & Adnexa',
            keywords: ['ovt', 'thrombus', 'vein', 'sepsis', 'dvt'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
            ],
            findingTemplate:
              'A tubular, non-compressible echogenic intraluminal thrombus is suspected along the {side} ovarian vein.',
            impressionTemplate: 'Suspicious for {side} ovarian vein thrombosis (CT and Doppler advised).',
          },
        ],
      },
      {
        id: 'post_pod',
        label: 'POD / Peritoneal Cavity',
        normalClassic: 'No significant free fluid or collection in the Pouch of Douglas or peritoneal cavity.',
        normalCompact: 'No significant free fluid or collection.',
        rsnaPoints: [{ label: 'Peritoneal Cavity & POD', normalText: 'No significant free fluid or collection' }],
        presets: [
          {
            id: 'post_hemoperitoneum',
            label: 'Hemoperitoneum / Free Fluid',
            tier: 'advanced',
            rsnaKey: 'Free Fluid',
            keywords: ['blood', 'morison', 'ascites', 'collection', 'pod'],
            fields: [
              { key: 'grade', label: 'Grade', type: 'select', options: ['Mild', 'Moderate', 'Gross'], defaultValue: 'Moderate' },
            ],
            findingTemplate:
              "{grade} free fluid with internal low-level echoes is noted in the Pouch of Douglas and Morison's pouch.",
            impressionTemplate: '{grade} pelvic and peritoneal free fluid (rule out hemoperitoneum).',
          },
        ],
      },
      {
        id: 'post_incision',
        label: 'Anterior Abdominal Wall / Incision Site',
        deliveryModeFilter: 'Post-LSCS',
        normalClassic: 'Normal; no subcutaneous hematoma, seroma, or collection at the incision site.',
        normalCompact: 'Incision site normal; no subcutaneous collection.',
        rsnaPoints: [{ label: 'Subcutaneous Plane', normalText: 'Normal incision site, no collection' }],
        presets: [
          // Tier 1: Quick Chip
          {
            id: 'post_incisional_collection',
            label: 'Incisional / Wound Hematoma or Seroma',
            tier: 'quick',
            rsnaKey: 'Incision Site',
            keywords: ['wound', 'seroma', 'abscess', 'stitch', 'subcutaneous'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '3.5 x 1.8', unit: 'cm', type: 'text', defaultValue: '' },
              { key: 'type', label: 'Type', type: 'select', options: ['hematoma', 'seroma', 'abscess'], defaultValue: 'hematoma' },
            ],
            findingTemplate:
              'A subcutaneous {type} measuring {size} cm is seen at the anterior abdominal wall incision site.',
            impressionTemplate: 'Anterior abdominal wall incisional {type}.',
          },
        ],
      },
    ],
  },
  {
    id: 'thyroid',
    name: 'USG of Thyroid & Neck',
    shortTitle: 'Thyroid & Neck',
    category: 'Small Parts & Superficial',
    kind: 'general',
    normalImpression: 'Normal sonographic study of Thyroid & Neck.',
    organs: [
      {
        id: 'th_right',
        label: 'Right Lobe',
        sizePlaceholder: 'e.g. 4.2 x 1.5 x 1.4 cm',
        sizeUnitHint: 'cm',
        normalClassic:
          '{{sizeClause}}, shape, and homogeneous parenchymal echotexture. No focal nodule or cyst seen.',
        normalCompact: '{{sizeClause}}; homogeneous echotexture; no focal nodule or cyst.',
        rsnaPoints: [
          { label: 'Dimensions', normalText: 'Normal in size and shape', isSizePoint: true },
          { label: 'Parenchyma', normalText: 'Homogeneous echotexture; no focal nodule or cyst' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'th_nodule',
            label: 'Solitary Thyroid Nodule (TI-RADS)',
            tier: 'quick',
            rsnaKey: 'Focal Nodule',
            incompatibleWith: ['th_post_thyroidectomy'],
            keywords: ['tirads', 'tr1', 'tr2', 'tr3', 'tr4', 'tr5', 'solid', 'spongiform', 'fnac'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right'], defaultValue: 'Right' },
              { key: 'size', label: 'Size', placeholder: '14 x 10', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'composition', label: 'Composition', type: 'select', options: ['Solid', 'Mixed', 'Spongiform'], defaultValue: 'Solid' },
              { key: 'echogenicity', label: 'Echo', type: 'select', options: ['Isoechoic', 'Hypoechoic', 'Hyperechoic'], defaultValue: 'Hypoechoic' },
              { key: 'tirads', label: 'TI-RADS', type: 'select', options: ['TR1', 'TR2', 'TR3', 'TR4', 'TR5'], defaultValue: 'TR3' },
            ],
            findingTemplate:
              'A well-defined {echogenicity} {composition} nodule measuring {size} mm is noted in the {side} lobe of the thyroid ({tirads}).',
            impressionTemplate: '{side} thyroid nodule ({tirads} — correlate clinically; FNAC if indicated).',
          },
          {
            id: 'th_mng',
            label: 'Multinodular Goiter (MNG)',
            tier: 'quick',
            rsnaKey: 'Parenchyma',
            exclusiveGroup: 'th_r_diffuse',
            keywords: ['goiter', 'goitre', 'multiple nodules', 'mng'],
            fields: [
              { key: 'size', label: 'Largest', placeholder: '18', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
            ],
            findingTemplate:
              'Both lobes of the thyroid are enlarged with heterogeneous echotexture and multiple variable-sized nodules (largest measuring {size} mm in the {side} lobe).',
            impressionTemplate: 'Multinodular goiter (MNG).',
          },
          {
            id: 'th_thyroiditis',
            label: "Thyroiditis (Hashimoto's / Diffuse)",
            tier: 'quick',
            rsnaKey: 'Parenchyma',
            exclusiveGroup: 'th_r_diffuse',
            keywords: ['hashimoto', 'autoimmune', 'anti-tpo', 'diffuse', 'micronodular'],
            fields: [
              {
                key: 'sizeStatus',
                label: 'Gland Size',
                type: 'select',
                options: ['diffusely enlarged', 'normal in size'],
                defaultValue: 'diffusely enlarged',
              },
            ],
            findingTemplate:
              'Both thyroid lobes are {sizeStatus} with coarse, heterogeneous, hypoechoic echotexture and micronodular pattern (increased vascularity on Doppler if applicable).',
            impressionTemplate: 'Features suggestive of diffuse thyroiditis (correlate with thyroid profile & anti-TPO).',
          },
          {
            id: 'th_colloid_cyst',
            label: 'Colloid Cyst',
            tier: 'quick',
            rsnaKey: 'Focal Cyst',
            incompatibleWith: ['th_post_thyroidectomy'],
            keywords: ['comet tail', 'tr1', 'anechoic', 'benign cyst'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '8', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right'], defaultValue: 'Right' },
            ],
            findingTemplate:
              'A well-defined anechoic cyst measuring {size} mm with internal echogenic comet-tail artifact is seen in the {side} lobe, likely colloid cyst (TR1).',
            impressionTemplate: '{side} thyroid colloid cyst (TI-RADS 1).',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'th_graves',
            label: "Graves' Disease (Thyroid Inferno)",
            tier: 'advanced',
            rsnaKey: 'Vascularity',
            exclusiveGroup: 'th_r_diffuse',
            keywords: ['hyperthyroid', 'thyroid inferno', 'toxic goiter', 'tft'],
            findingTemplate:
              "Thyroid gland is diffusely enlarged and hypoechoic with markedly increased parenchymal vascularity ('thyroid inferno').",
            impressionTemplate: "Features suggestive of Graves' disease (correlate with TFT).",
          },
          {
            id: 'th_cervical_ln',
            label: 'Cervical Lymphadenopathy',
            tier: 'advanced',
            rsnaKey: 'Lymph Nodes',
            keywords: ['neck node', 'level', 'hilum', 'lymph node'],
            fields: [
              { key: 'size', label: 'Largest', placeholder: '16 x 8', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
              { key: 'level', label: 'Level', type: 'select', options: ['I', 'II', 'III', 'IV', 'V', 'VI'], defaultValue: 'II' },
              { key: 'hilum', label: 'Hilum', type: 'select', options: ['preserved fatty hilum', 'lost fatty hilum'], defaultValue: 'preserved fatty hilum' },
            ],
            findingTemplate:
              'Multiple enlarged oval or rounded hypoechoic cervical lymph nodes (largest measuring {size} mm) are noted in the {side} neck (level {level}), {hilum}.',
            impressionTemplate: '{side} cervical lymphadenopathy.',
          },
          {
            id: 'th_tgdc',
            label: 'Thyroglossal Duct Cyst',
            tier: 'advanced',
            rsnaKey: 'Midline Neck',
            keywords: ['midline cyst', 'hyoid', 'suprahyoid', 'infrahyoid'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '18', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A well-defined midline cystic lesion measuring {size} mm is seen in the midline neck, likely thyroglossal duct cyst.',
            impressionTemplate: 'Thyroglossal duct cyst.',
          },
          {
            id: 'th_post_thyroidectomy',
            label: 'Post-Thyroidectomy Status',
            tier: 'advanced',
            rsnaKey: 'Status',
            exclusiveGroup: 'th_r_diffuse',
            incompatibleWith: ['th_nodule', 'th_colloid_cyst'],
            keywords: ['absent thyroid', 'surgery', 'thyroid bed', 'resection'],
            findingTemplate:
              'Thyroid gland is not visualized (post-thyroidectomy status). Thyroid bed appears clear with no residual or recurrent mass.',
            impressionTemplate: 'Post-thyroidectomy status.',
          },
        ],
      },
      {
        id: 'th_left',
        label: 'Left Lobe',
        sizePlaceholder: 'e.g. 4.1 x 1.4 x 1.3 cm',
        sizeUnitHint: 'cm',
        normalClassic:
          '{{sizeClause}}, shape, and homogeneous parenchymal echotexture. No focal nodule or cyst seen.',
        normalCompact: '{{sizeClause}}; homogeneous echotexture; no focal nodule or cyst.',
        rsnaPoints: [
          { label: 'Dimensions', normalText: 'Normal in size and shape', isSizePoint: true },
          { label: 'Parenchyma', normalText: 'Homogeneous echotexture; no focal nodule or cyst' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'th_l_nodule',
            label: 'Solitary Thyroid Nodule (TI-RADS)',
            tier: 'quick',
            rsnaKey: 'Focal Nodule',
            incompatibleWith: ['th_l_post_thyroidectomy'],
            keywords: ['tirads', 'tr1', 'tr2', 'tr3', 'tr4', 'tr5', 'solid', 'spongiform'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Left'], defaultValue: 'Left' },
              { key: 'size', label: 'Size', placeholder: '13 x 9', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'composition', label: 'Composition', type: 'select', options: ['Solid', 'Mixed', 'Spongiform'], defaultValue: 'Solid' },
              { key: 'echogenicity', label: 'Echo', type: 'select', options: ['Isoechoic', 'Hypoechoic', 'Hyperechoic'], defaultValue: 'Hypoechoic' },
              { key: 'tirads', label: 'TI-RADS', type: 'select', options: ['TR1', 'TR2', 'TR3', 'TR4', 'TR5'], defaultValue: 'TR3' },
            ],
            findingTemplate:
              'A well-defined {echogenicity} {composition} nodule measuring {size} mm is noted in the {side} lobe of the thyroid ({tirads}).',
            impressionTemplate: '{side} thyroid nodule ({tirads} — correlate clinically; FNAC if indicated).',
          },
          {
            id: 'th_l_mng',
            label: 'Multinodular Goiter (MNG)',
            tier: 'quick',
            rsnaKey: 'Parenchyma',
            exclusiveGroup: 'th_l_diffuse',
            keywords: ['goiter', 'goitre', 'mng'],
            fields: [
              { key: 'size', label: 'Largest', placeholder: '16', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Left', 'Right'], defaultValue: 'Left' },
            ],
            findingTemplate:
              'Both lobes of the thyroid are enlarged with heterogeneous echotexture and multiple variable-sized nodules (largest measuring {size} mm in the {side} lobe).',
            impressionTemplate: 'Multinodular goiter (MNG).',
          },
          {
            id: 'th_l_thyroiditis',
            label: "Thyroiditis (Hashimoto's / Diffuse)",
            tier: 'quick',
            rsnaKey: 'Parenchyma',
            exclusiveGroup: 'th_l_diffuse',
            keywords: ['hashimoto', 'diffuse', 'anti-tpo'],
            fields: [
              {
                key: 'sizeStatus',
                label: 'Gland Size',
                type: 'select',
                options: ['diffusely enlarged', 'normal in size'],
                defaultValue: 'diffusely enlarged',
              },
            ],
            findingTemplate:
              'Both thyroid lobes are {sizeStatus} with coarse, heterogeneous, hypoechoic echotexture and micronodular pattern (increased vascularity on Doppler if applicable).',
            impressionTemplate: 'Features suggestive of diffuse thyroiditis (correlate with thyroid profile & anti-TPO).',
          },
          {
            id: 'th_l_colloid_cyst',
            label: 'Colloid Cyst',
            tier: 'quick',
            rsnaKey: 'Focal Cyst',
            incompatibleWith: ['th_l_post_thyroidectomy'],
            keywords: ['comet tail', 'tr1', 'benign cyst'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '7', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Left'], defaultValue: 'Left' },
            ],
            findingTemplate:
              'A well-defined anechoic cyst measuring {size} mm with internal echogenic comet-tail artifact is seen in the {side} lobe, likely colloid cyst (TR1).',
            impressionTemplate: '{side} thyroid colloid cyst (TI-RADS 1).',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'th_l_graves',
            label: "Graves' Disease (Thyroid Inferno)",
            tier: 'advanced',
            rsnaKey: 'Vascularity',
            exclusiveGroup: 'th_l_diffuse',
            keywords: ['hyperthyroid', 'thyroid inferno', 'tft'],
            findingTemplate:
              "Thyroid gland is diffusely enlarged and hypoechoic with markedly increased parenchymal vascularity ('thyroid inferno').",
            impressionTemplate: "Features suggestive of Graves' disease (correlate with TFT).",
          },
          {
            id: 'th_l_post_thyroidectomy',
            label: 'Post-Thyroidectomy Status',
            tier: 'advanced',
            rsnaKey: 'Status',
            exclusiveGroup: 'th_l_diffuse',
            incompatibleWith: ['th_l_nodule', 'th_l_colloid_cyst'],
            keywords: ['absent thyroid', 'surgery', 'resection'],
            findingTemplate:
              'Thyroid gland is not visualized (post-thyroidectomy status). Thyroid bed appears clear with no residual or recurrent mass.',
            impressionTemplate: 'Post-thyroidectomy status.',
          },
        ],
      },
      {
        id: 'th_isthmus',
        label: 'Isthmus',
        sizePlaceholder: 'e.g. 3.2 mm',
        sizeUnitHint: 'mm',
        normalClassic: 'Normal in thickness (< 4 mm) and echotexture.',
        normalCompact: 'Normal thickness (< 4 mm) and echotexture.',
        rsnaPoints: [{ label: 'Thickness & Echotexture', normalText: 'Normal thickness (< 4 mm) and echotexture', isSizePoint: true }],
        presets: [
          {
            id: 'th_isth_nodule',
            label: 'Isthmus Nodule (TI-RADS)',
            tier: 'quick',
            rsnaKey: 'Nodule',
            keywords: ['tirads', 'isthmus', 'nodule'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '10', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'composition', label: 'Composition', type: 'select', options: ['Solid', 'Mixed', 'Spongiform'], defaultValue: 'Solid' },
              { key: 'echogenicity', label: 'Echo', type: 'select', options: ['Isoechoic', 'Hypoechoic', 'Hyperechoic'], defaultValue: 'Isoechoic' },
              { key: 'tirads', label: 'TI-RADS', type: 'select', options: ['TR1', 'TR2', 'TR3', 'TR4', 'TR5'], defaultValue: 'TR3' },
            ],
            findingTemplate:
              'A well-defined {echogenicity} {composition} nodule measuring {size} mm is noted in the isthmus of the thyroid ({tirads}).',
            impressionTemplate: 'Thyroid isthmus nodule ({tirads} — correlate clinically; FNAC if indicated).',
          },
          {
            id: 'th_isth_thick',
            label: 'Thickened Isthmus',
            tier: 'quick',
            rsnaKey: 'Thickness',
            keywords: ['goiter', 'thickened'],
            fields: [{ key: 'size', label: 'AP Thickness', placeholder: '6.5', unit: 'mm', type: 'text', defaultValue: '' }],
            findingTemplate: 'Isthmus is mildly thickened measuring {size} mm in AP dimension.',
            impressionTemplate: 'Mildly thickened thyroid isthmus ({size} mm).',
          },
          {
            id: 'th_isth_tgdc',
            label: 'Thyroglossal Duct Cyst',
            tier: 'advanced',
            rsnaKey: 'Midline Cyst',
            keywords: ['midline', 'hyoid', 'tgdc'],
            fields: [{ key: 'size', label: 'Size', placeholder: '18', unit: 'mm', type: 'text', defaultValue: '' }],
            findingTemplate:
              'A well-defined midline cystic lesion measuring {size} mm is seen in the midline neck, likely thyroglossal duct cyst.',
            impressionTemplate: 'Thyroglossal duct cyst.',
          },
        ],
      },
      {
        id: 'th_nodes',
        label: 'Neck Vessels & Lymph Nodes',
        normalClassic: 'Major neck vessels are normal. No significant cervical lymphadenopathy is seen.',
        normalCompact: 'Major neck vessels normal; no cervical lymphadenopathy.',
        rsnaPoints: [
          { label: 'Neck Vessels', normalText: 'Major neck vessels (CCA & IJV) normal' },
          { label: 'Lymph Nodes', normalText: 'No significant cervical lymphadenopathy' },
        ],
        presets: [
          {
            id: 'th_nodes_cervical',
            label: 'Cervical Lymphadenopathy',
            tier: 'quick',
            rsnaKey: 'Lymph Nodes',
            keywords: ['reactive', 'neck node', 'level', 'hilum', 'pathological'],
            fields: [
              { key: 'size', label: 'Largest', placeholder: '16 x 8', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
              { key: 'level', label: 'Level', type: 'select', options: ['I', 'II', 'III', 'IV', 'V', 'VI'], defaultValue: 'II' },
              { key: 'hilum', label: 'Hilum', type: 'select', options: ['preserved fatty hilum', 'lost fatty hilum'], defaultValue: 'preserved fatty hilum' },
            ],
            findingTemplate:
              'Multiple enlarged oval or rounded hypoechoic cervical lymph nodes (largest measuring {size} mm) are noted in the {side} neck (level {level}), {hilum}.',
            impressionTemplate: '{side} cervical lymphadenopathy.',
          },
          {
            id: 'th_nodes_tgdc',
            label: 'Thyroglossal Duct Cyst',
            tier: 'advanced',
            rsnaKey: 'Midline Neck',
            keywords: ['midline cyst', 'hyoid', 'suprahyoid', 'infrahyoid'],
            fields: [{ key: 'size', label: 'Size', placeholder: '18', unit: 'mm', type: 'text', defaultValue: '' }],
            findingTemplate:
              'A well-defined midline cystic lesion measuring {size} mm is seen in the midline neck, likely thyroglossal duct cyst.',
            impressionTemplate: 'Thyroglossal duct cyst.',
          },
        ],
      },
    ],
  },
  {
    id: 'breast',
    name: 'USG of Breast & Axilla',
    shortTitle: 'Breast & Axilla',
    category: 'Small Parts & Superficial',
    kind: 'breast',
    normalImpression: 'Normal sonographic study of Breast & Axilla.',
    organs: [
      {
        id: 'br_skin',
        label: 'Skin & Nipple-Areolar Complex',
        normalClassic: 'Normal in thickness, no retraction or edema.',
        normalCompact: 'Normal thickness; no retraction or edema.',
        rsnaPoints: [{ label: 'Skin & NAC', normalText: 'Normal thickness, no retraction or edema' }],
        presets: [
          {
            id: 'br_skin_mastitis',
            label: 'Mastitis / Breast Abscess',
            tier: 'quick',
            rsnaKey: 'Inflammatory Change',
            keywords: ['cellulitis', 'skin thickening', 'edema', 'abscess', 'collection'],
            fields: [
              { key: 'type', label: 'Type', type: 'select', options: ['hypoechoic collection', 'abscess'], defaultValue: 'abscess' },
              { key: 'size', label: 'Size', placeholder: '3.2 x 1.8', unit: 'cm', type: 'text', defaultValue: '' },
              { key: 'clock', label: 'Clock Pos.', placeholder: "2 o'clock", type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
            ],
            findingTemplate:
              'Diffuse skin thickening and increased echogenicity of subcutaneous fat with a {type} measuring {size} cm at the {clock} position of the {side} breast.',
            impressionTemplate: '{side} breast mastitis with {type}.',
          },
          {
            id: 'br_skin_gynecomastia',
            label: 'Gynecomastia (Male)',
            tier: 'advanced',
            rsnaKey: 'Subareolar Tissue',
            keywords: ['male breast', 'subareolar', 'proliferation'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '22 x 9', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Bilateral' },
            ],
            findingTemplate:
              'Subareolar proliferation of hypoechoic fibroglandular tissue measuring {size} mm is noted in the {side} breast.',
            impressionTemplate: '{side} gynecomastia.',
          },
        ],
      },
      {
        id: 'br_parenchyma',
        label: 'Breast Parenchyma (Right / Left)',
        sizePlaceholder: 'Size',
        rightPlaceholder: 'R',
        leftPlaceholder: 'L',
        normalClassic:
          'Normal fibroglandular echotexture. No focal solid mass, cystic lesion, or ductal dilatation is seen.',
        normalCompact: 'Normal fibroglandular echotexture; no mass, cyst, or ductal dilatation.',
        rsnaPoints: [
          { label: 'Fibroglandular Tissue', normalText: 'Normal homogeneous fibroglandular echotexture' },
          { label: 'Focal Lesions & Ducts', normalText: 'No focal solid mass, cyst, or ductal dilatation' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'br_fibroadenoma',
            label: 'Fibroadenoma',
            tier: 'quick',
            rsnaKey: 'Solid Mass',
            keywords: ['benign nodule', 'oval mass', 'birads 2', 'birads 3', 'solid'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
              { key: 'clock', label: 'Clock Pos.', placeholder: "2 o'clock", type: 'text', defaultValue: '' },
              { key: 'size', label: 'Size', placeholder: '18 x 11', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A well-circumscribed, oval, wider-than-tall, homogeneous hypoechoic solid lesion measuring {size} mm is noted at the {clock} position of the {side} breast, likely fibroadenoma.',
            impressionTemplate: 'Likely {side} breast fibroadenoma (BI-RADS 2 or 3).',
          },
          {
            id: 'br_simple_cyst',
            label: 'Simple Breast Cyst',
            tier: 'quick',
            rsnaKey: 'Cystic Lesion',
            keywords: ['anechoic', 'benign cyst', 'birads 2'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
              { key: 'clock', label: 'Clock Pos.', placeholder: "10 o'clock", type: 'text', defaultValue: '' },
              { key: 'size', label: 'Size', placeholder: '12', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A well-defined anechoic simple cyst measuring {size} mm with thin wall and posterior acoustic enhancement is noted at the {clock} position of the {side} breast.',
            impressionTemplate: 'Simple {side} breast cyst (BI-RADS 2).',
          },
          {
            id: 'br_fibrocystic',
            label: 'Fibrocystic Change',
            tier: 'quick',
            rsnaKey: 'Parenchyma',
            keywords: ['fcc', 'fibroadenosis', 'multiple tiny cysts', 'birads 2'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Bilateral' },
              { key: 'size', label: 'Largest Cyst', placeholder: '6', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Diffuse heterogeneous fibroglandular parenchyma with multiple tiny scattered simple cysts (largest {size} mm) noted in the {side} breast.',
            impressionTemplate: 'Fibrocystic changes of the {side} breast (BI-RADS 2).',
          },
          {
            id: 'br_mastitis',
            label: 'Mastitis / Breast Abscess',
            tier: 'quick',
            rsnaKey: 'Inflammatory Collection',
            keywords: ['infection', 'abscess', 'collection', 'lactational'],
            fields: [
              { key: 'type', label: 'Type', type: 'select', options: ['hypoechoic collection', 'abscess'], defaultValue: 'abscess' },
              { key: 'size', label: 'Size', placeholder: '3.5 x 2.0', unit: 'cm', type: 'text', defaultValue: '' },
              { key: 'clock', label: 'Clock Pos.', placeholder: "3 o'clock", type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
            ],
            findingTemplate:
              'Diffuse skin thickening and increased echogenicity of subcutaneous fat with a {type} measuring {size} cm at the {clock} position of the {side} breast.',
            impressionTemplate: '{side} breast mastitis with {type}.',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'br_malignant',
            label: 'Suspicious Solid Mass (Malignant Features)',
            tier: 'advanced',
            rsnaKey: 'Suspicious Mass',
            keywords: ['cancer', 'carcinoma', 'spiculated', 'taller than wide', 'birads 4', 'birads 5', 'biopsy'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '24 x 28', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'clock', label: 'Clock Pos.', placeholder: "11 o'clock", type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
            ],
            findingTemplate:
              'An irregular, taller-than-wide, hypoechoic solid mass with indistinct or spiculated margins and posterior acoustic shadowing measuring {size} mm is noted at the {clock} position of the {side} breast.',
            impressionTemplate: 'Suspicious {side} breast mass (BI-RADS 4 or 5 — biopsy and histopathology strongly advised).',
          },
          {
            id: 'br_duct_ectasia',
            label: 'Duct Ectasia',
            tier: 'advanced',
            rsnaKey: 'Mammary Ducts',
            keywords: ['dilated duct', 'retroareolar', 'nipple discharge', 'debris'],
            fields: [
              { key: 'size', label: 'Max Duct', placeholder: '3.8', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
              { key: 'debris', label: 'Debris', type: 'select', options: ['without', 'with'], defaultValue: 'without' },
            ],
            findingTemplate:
              'Mildly dilated retroareolar mammary ducts (measuring up to {size} mm) {debris} internal echogenic debris noted in the {side} breast.',
            impressionTemplate: '{side} mammary duct ectasia.',
          },
          {
            id: 'br_axillary_ln_parenchyma',
            label: 'Axillary Lymphadenopathy',
            tier: 'advanced',
            rsnaKey: 'Axillary Nodes',
            keywords: ['axilla', 'lymph node', 'cortex', 'hilum'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
              { key: 'size', label: 'Size', placeholder: '18 x 11', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'hilum', label: 'Hilum / Cortex', type: 'select', options: ['preserved fatty hilum', 'thickened cortex', 'lost fatty hilum'], defaultValue: 'preserved fatty hilum' },
            ],
            findingTemplate:
              'Enlarged {side} axillary lymph node(s) measuring {size} mm with {hilum}.',
            impressionTemplate: '{side} axillary lymphadenopathy.',
          },
          {
            id: 'br_gynecomastia',
            label: 'Gynecomastia (Male)',
            tier: 'advanced',
            rsnaKey: 'Subareolar Tissue',
            keywords: ['male breast', 'subareolar', 'fibroglandular'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '22 x 9', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Bilateral' },
            ],
            findingTemplate:
              'Subareolar proliferation of hypoechoic fibroglandular tissue measuring {size} mm is noted in the {side} breast.',
            impressionTemplate: '{side} gynecomastia.',
          },
        ],
      },
      {
        id: 'br_axilla',
        label: 'Axillae (Right / Left)',
        normalClassic: 'No significant axillary lymphadenopathy is seen.',
        normalCompact: 'No significant axillary lymphadenopathy.',
        rsnaPoints: [{ label: 'Axillary Lymph Nodes', normalText: 'No significant axillary lymphadenopathy' }],
        presets: [
          {
            id: 'br_axillary_ln',
            label: 'Axillary Lymphadenopathy',
            tier: 'quick',
            rsnaKey: 'Axillary Nodes',
            keywords: ['axilla', 'lymph node', 'reactive', 'metastatic', 'cortex', 'hilum'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
              { key: 'size', label: 'Size', placeholder: '18 x 11', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'hilum', label: 'Hilum / Cortex', type: 'select', options: ['preserved fatty hilum', 'thickened cortex', 'lost fatty hilum'], defaultValue: 'preserved fatty hilum' },
            ],
            findingTemplate:
              'Enlarged {side} axillary lymph node(s) measuring {size} mm with {hilum}.',
            impressionTemplate: '{side} axillary lymphadenopathy.',
          },
        ],
      },
    ],
  },
  {
    id: 'scrotum',
    name: 'USG of Scrotum / Testis',
    shortTitle: 'Scrotum / Testis',
    category: 'Small Parts & Superficial',
    kind: 'general',
    normalImpression: 'Normal sonographic study of Scrotum & Testes.',
    organs: [
      {
        id: 'scr_testes',
        label: 'Right & Left Testes',
        sizePlaceholder: 'R / L cm',
        sizeUnitHint: 'cm',
        isPairedMeasurement: true,
        rightPlaceholder: 'R (cm)',
        leftPlaceholder: 'L (cm)',
        normalClassic:
          'Both testes are {{sizeClause}}, shape, and homogeneous echotexture. No focal lesion or calcification seen. Normal parenchymal vascularity (if Doppler performed).',
        normalCompact: 'Both testes {{sizeClause}}; homogeneous; normal vascularity; no focal lesion.',
        rsnaPoints: [
          { label: 'Size & Echotexture', normalText: 'Both testes normal in size, shape, and homogeneous echotexture', isSizePoint: true },
          { label: 'Vascularity & Focal Lesion', normalText: 'Normal parenchymal vascularity; no focal mass or calcification' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'scr_epididymo_orchitis',
            label: 'Epididymo-orchitis',
            tier: 'quick',
            rsnaKey: 'Inflammation',
            exclusiveGroup: 'scr_acute_scrotum',
            incompatibleWith: ['scr_undescended'],
            sideExclusive: true,
            keywords: ['orchitis', 'infection', 'hyperemia', 'scrotal pain'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
            ],
            findingTemplate:
              'The {side} epididymis and testis appear enlarged, bulky, and heterogeneously hypoechoic with scrotal wall thickening and minimal reactive hydrocele (increased vascularity on Doppler).',
            impressionTemplate: 'Features suggestive of {side} epididymo-orchitis.',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'scr_torsion',
            label: 'Testicular Torsion (Emergency)',
            tier: 'advanced',
            rsnaKey: 'Doppler Study',
            exclusiveGroup: 'scr_acute_scrotum',
            incompatibleWith: ['scr_undescended'],
            sideExclusive: true,
            keywords: ['absent flow', 'emergency', 'acute scrotum', 'ischemia'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
              { key: 'flow', label: 'Doppler Flow', type: 'select', options: ['absent', 'markedly reduced'], defaultValue: 'absent' },
            ],
            findingTemplate:
              'The {side} testis is enlarged and heterogeneous with {flow} intratesticular color Doppler flow compared to the contralateral side.',
            impressionTemplate: 'Features highly suspicious for {side} testicular torsion (URGENT surgical evaluation advised).',
          },
          {
            id: 'scr_undescended',
            label: 'Undescended Testis (Cryptorchidism)',
            tier: 'advanced',
            rsnaKey: 'Position',
            incompatibleWith: ['scr_epididymo_orchitis', 'scr_torsion', 'scr_mass', 'scr_microlithiasis'],
            sideExclusive: true,
            keywords: ['cryptorchidism', 'empty scrotum', 'inguinal canal', 'udt'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
              { key: 'size', label: 'Size', placeholder: '18 x 10', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'The {side} hemiscrotum is empty. An oval hypoechoic structure measuring {size} mm resembling the testis is located in the {side} inguinal canal.',
            impressionTemplate: '{side} undescended testis (inguinal).',
          },
          {
            id: 'scr_mass',
            label: 'Testicular Mass / Tumor',
            tier: 'advanced',
            rsnaKey: 'Focal Lesion',
            incompatibleWith: ['scr_undescended'],
            sideExclusive: true,
            keywords: ['tumor', 'seminoma', 'sol', 'neoplasm', 'cancer'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left'], defaultValue: 'Right' },
              { key: 'size', label: 'Size', placeholder: '2.8 x 2.1', unit: 'cm', type: 'text', defaultValue: '' },
              { key: 'margin', label: 'Margins', type: 'select', options: ['ill-defined', 'well-defined'], defaultValue: 'ill-defined' },
            ],
            findingTemplate:
              'A heterogeneous intratesticular mass with {margin} margins measuring {size} cm is noted in the {side} testis.',
            impressionTemplate: '{side} testicular mass (urological evaluation & tumor markers advised).',
          },
          {
            id: 'scr_microlithiasis',
            label: 'Testicular Microlithiasis',
            tier: 'advanced',
            rsnaKey: 'Calcifications',
            incompatibleWith: ['scr_undescended'],
            sideExclusive: true,
            keywords: ['punctate', 'calcification', 'starry sky'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Bilateral' },
            ],
            findingTemplate:
              'Multiple (>5 per field) tiny punctate echogenic non-shadowing foci are scattered throughout the {side} testicular parenchyma.',
            impressionTemplate: '{side} testicular microlithiasis.',
          },
        ],
      },
      {
        id: 'scr_epididymis',
        label: 'Epididymis (Right & Left)',
        sizePlaceholder: 'R / L mm',
        sizeUnitHint: 'mm',
        isPairedMeasurement: true,
        rightPlaceholder: 'R (mm)',
        leftPlaceholder: 'L (mm)',
        normalClassic: '{{sizeClause}} and echotexture.',
        normalCompact: 'Both epididymides {{sizeClause}} and echotexture.',
        rsnaPoints: [{ label: 'Epididymis', normalText: 'Normal in size and echotexture bilaterally', isSizePoint: true }],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'scr_epi_cyst',
            label: 'Epididymal Cyst / Spermatocele',
            tier: 'quick',
            rsnaKey: 'Epididymal Head',
            keywords: ['spermatocele', 'cyst', 'head of epididymis'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '12', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
            ],
            findingTemplate:
              'A well-defined anechoic cyst measuring {size} mm is noted in the head of the {side} epididymis.',
            impressionTemplate: '{side} epididymal cyst.',
          },
          {
            id: 'scr_epi_orchitis',
            label: 'Epididymo-orchitis',
            tier: 'quick',
            rsnaKey: 'Inflammation',
            keywords: ['epididymitis', 'bulky epididymis', 'infection'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
            ],
            findingTemplate:
              'The {side} epididymis and testis appear enlarged, bulky, and heterogeneously hypoechoic with scrotal wall thickening and minimal reactive hydrocele (increased vascularity on Doppler).',
            impressionTemplate: 'Features suggestive of {side} epididymo-orchitis.',
          },
        ],
      },
      {
        id: 'scr_sac',
        label: 'Scrotal Sac & Wall',
        normalClassic: 'Normal scrotal wall thickness. No significant hydrocele or varicocele is seen.',
        normalCompact: 'Normal scrotal wall; no hydrocele or varicocele.',
        rsnaPoints: [
          { label: 'Scrotal Wall', normalText: 'Normal wall thickness' },
          { label: 'Tunica Sac & Plexus', normalText: 'No significant hydrocele or varicocele' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'scr_hydrocele',
            label: 'Hydrocele',
            tier: 'quick',
            rsnaKey: 'Tunica Vaginalis',
            keywords: ['fluid', 'scrotal swelling', 'tunica'],
            fields: [
              { key: 'grade', label: 'Severity', type: 'select', options: ['Mild', 'Moderate', 'Gross'], defaultValue: 'Moderate' },
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
            ],
            findingTemplate:
              '{grade} anechoic fluid collection is noted in the {side} tunica vaginalis sac.',
            impressionTemplate: '{grade} {side} hydrocele.',
          },
          {
            id: 'scr_varicocele',
            label: 'Varicocele',
            tier: 'quick',
            rsnaKey: 'Pampiniform Plexus',
            keywords: ['dilated veins', 'valsalva', 'infertility', 'reflux'],
            fields: [
              { key: 'size', label: 'Max Vein', placeholder: '3.6', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'side', label: 'Side', type: 'select', options: ['Left', 'Right', 'Bilateral'], defaultValue: 'Left' },
              { key: 'grade', label: 'Grade', type: 'select', options: ['I', 'II', 'III'], defaultValue: 'II' },
            ],
            findingTemplate:
              'Multiple dilated, tortuous veins of the pampiniform plexus (max diameter {size} mm on Valsalva) are noted on the {side} side.',
            impressionTemplate: '{side} varicocele (Grade {grade}).',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'scr_hernia',
            label: 'Inguinoscrotal Hernia',
            tier: 'advanced',
            rsnaKey: 'Inguinal Canal & Sac',
            keywords: ['bowel loops', 'omentum', 'herniation', 'defect'],
            fields: [
              { key: 'side', label: 'Side', type: 'select', options: ['Right', 'Left', 'Bilateral'], defaultValue: 'Right' },
              { key: 'size', label: 'Defect', placeholder: '22', unit: 'mm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'Herniation of bowel loops and omentum is seen extending into the {side} scrotal sac through a defect measuring {size} mm.',
            impressionTemplate: '{side} inguinoscrotal hernia.',
          },
        ],
      },
    ],
  },
  {
    id: 'soft_tissue',
    name: 'USG of Soft Tissue / Superficial Swelling',
    shortTitle: 'Soft Tissue / Swelling',
    category: 'Small Parts & Superficial',
    kind: 'soft_tissue',
    normalImpression: 'Normal high-frequency sonographic study of the examined superficial soft tissue region.',
    organs: [
      {
        id: 'st_findings',
        label: 'Findings',
        sizePlaceholder: 'Depth / area',
        normalClassic:
          'High-frequency ultrasound scan of the {site} shows normal skin, subcutaneous tissue, and underlying muscle planes. No definite focal mass, cystic lesion, fluid collection, or hernia defect is seen.',
        normalCompact:
          'Normal skin, subcutaneous tissue, and muscle planes at {site}; no mass, cyst, collection, or hernia.',
        rsnaPoints: [
          { label: 'Skin & Subcutaneous Plane', normalText: 'Normal skin and subcutaneous tissue planes' },
          { label: 'Underlying Muscle & Lesion', normalText: 'Intact muscle planes; no focal mass, cyst, collection, or hernia defect' },
        ],
        presets: [
          // Tier 1: Quick Chips
          {
            id: 'st_lipoma',
            label: 'Lipoma',
            tier: 'quick',
            rsnaKey: 'Subcutaneous Mass',
            keywords: ['fatty mass', 'compressible', 'striations', 'lump'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '3.4 x 1.2', unit: 'cm', type: 'text', defaultValue: '' },
              { key: 'site', label: 'Site', placeholder: 'Right Forearm', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A well-defined, elongated, compressible isoechoic to hyperechoic subcutaneous mass with linear echogenic striations measuring {size} cm is noted in the {site}, likely lipoma.',
            impressionTemplate: 'Subcutaneous lipoma at {site}.',
          },
          {
            id: 'st_sebaceous',
            label: 'Sebaceous / Epidermoid Cyst',
            tier: 'quick',
            rsnaKey: 'Subcutaneous Cyst',
            keywords: ['epidermal inclusion', 'punctum', 'debris', 'cyst'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '18 x 12', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'site', label: 'Site', placeholder: 'Scalp', type: 'text', defaultValue: '' },
              { key: 'tract', label: 'Skin Tract', type: 'select', options: ['without', 'with'], defaultValue: 'without' },
            ],
            findingTemplate:
              'A well-defined rounded hypoechoic subcutaneous lesion measuring {size} mm with internal debris and posterior acoustic enhancement ({tract} tract to skin) is noted at {site}.',
            impressionTemplate: 'Epidermoid or sebaceous cyst at {site}.',
          },
          {
            id: 'st_abscess',
            label: 'Abscess / Localized Collection',
            tier: 'quick',
            rsnaKey: 'Fluid Collection',
            keywords: ['pus', 'infection', 'cellulitis', 'collection', 'volume'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '3.5 x 2.1', unit: 'cm', type: 'text', defaultValue: '' },
              { key: 'vol', label: 'Volume', placeholder: '12', unit: 'ml', type: 'text', defaultValue: '' },
              { key: 'site', label: 'Site', placeholder: 'Upper Back', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'An ill-defined hypoechoic fluid collection with internal moving echoes and debris measuring {size} cm (approx. volume {vol} ml) is noted in the subcutaneous plane at {site} with surrounding inflammatory changes.',
            impressionTemplate: 'Subcutaneous abscess or localized collection at {site}.',
          },
          {
            id: 'st_ganglion',
            label: 'Ganglion Cyst',
            tier: 'quick',
            rsnaKey: 'Periarticular Cyst',
            keywords: ['wrist', 'tendon sheath', 'joint', 'dorsum'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '14 x 9', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'site', label: 'Site', placeholder: 'Right Wrist', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A well-defined anechoic to hypoechoic cystic lesion measuring {size} mm is noted adjacent to the joint or tendon sheath at {site}, likely ganglion cyst.',
            impressionTemplate: 'Ganglion cyst at {site}.',
          },
          // Tier 2: Advanced Dropdown (+ More)
          {
            id: 'st_hernia',
            label: 'Abdominal Wall / Inguinal Hernia',
            tier: 'advanced',
            rsnaKey: 'Fascial Defect & Hernia',
            keywords: ['umbilical', 'inguinal', 'incisional', 'ventral', 'valsalva', 'reducible'],
            fields: [
              { key: 'size', label: 'Defect', placeholder: '18', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'site', label: 'Site', placeholder: 'Umbilical Region', type: 'text', defaultValue: '' },
              { key: 'content', label: 'Content', type: 'select', options: ['omentum', 'bowel loops', 'omentum and bowel loops'], defaultValue: 'omentum' },
              { key: 'status', label: 'Status', type: 'select', options: ['Reducible', 'Irreducible'], defaultValue: 'Reducible' },
            ],
            findingTemplate:
              'A fascial defect measuring {size} mm is noted at the {site} with herniation of {content} on Valsalva maneuver; appears {status}.',
            impressionTemplate: '{status} {site} hernia (defect: {size} mm).',
          },
          {
            id: 'st_lymph_node',
            label: 'Reactive / Pathological Lymph Node',
            tier: 'advanced',
            rsnaKey: 'Lymph Node',
            keywords: ['node', 'adenopathy', 'inguinal', 'neck', 'axilla', 'hilum'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '16 x 8', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'site', label: 'Site', placeholder: 'Right Inguinal Region', type: 'text', defaultValue: '' },
              { key: 'hilum', label: 'Hilum', type: 'select', options: ['preserved', 'lost'], defaultValue: 'preserved' },
            ],
            findingTemplate:
              'An enlarged hypoechoic lymph node measuring {size} mm is noted in the {site} region with {hilum} fatty hilum.',
            impressionTemplate: 'Enlarged lymph node at {site}.',
          },
          {
            id: 'st_hematoma',
            label: 'Subcutaneous Hematoma',
            tier: 'advanced',
            rsnaKey: 'Collection',
            keywords: ['trauma', 'blood', 'bruise', 'collection'],
            fields: [
              { key: 'size', label: 'Size', placeholder: '4.2 x 2.0', unit: 'cm', type: 'text', defaultValue: '' },
              { key: 'site', label: 'Site', placeholder: 'Right Thigh', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A heterogeneous hypoechoic subcutaneous collection measuring {size} cm is noted at {site}, likely hematoma.',
            impressionTemplate: 'Subcutaneous hematoma at {site}.',
          },
          {
            id: 'st_foreign_body',
            label: 'Foreign Body',
            tier: 'advanced',
            rsnaKey: 'Foreign Body',
            keywords: ['splinter', 'glass', 'thorn', 'metal', 'needle', 'depth'],
            fields: [
              { key: 'size', label: 'Length', placeholder: '9', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'depth', label: 'Depth', placeholder: '6', unit: 'mm', type: 'text', defaultValue: '' },
              { key: 'site', label: 'Site', placeholder: 'Left Sole', type: 'text', defaultValue: '' },
            ],
            findingTemplate:
              'A linear echogenic structure measuring {size} mm with posterior acoustic shadowing or reverberation and surrounding hypoechoic halo is noted at a depth of {depth} mm at {site}.',
            impressionTemplate: 'Retained soft tissue foreign body at {site}.',
          },
        ],
      },
    ],
  },
];

function createWholeAbdomenPregnancyTemplate(base: ScanTemplate[]): ScanTemplate {
  const wa = base.find((t) => t.id === 'whole_abdomen')!;
  const pp = base.find((t) => t.id === 'pregnancy_profile')!;
  const pick = (
    tpl: ScanTemplate,
    id: string,
    overrides: Partial<OrganDefinition>
  ): OrganDefinition => {
    const src = tpl.organs.find((o) => o.id === id)!;
    return { ...src, ...overrides };
  };

  return {
    id: 'whole_abdomen_pregnancy',
    name: 'USG of Whole Abdomen with Pregnancy',
    shortTitle: 'Whole Abd. + Pregnancy',
    category: 'Obstetrics',
    kind: 'whole_abdomen_pregnancy',
    normalImpression:
      'Normal abdominal sonographic study with single live intrauterine pregnancy.',
    organs: [
      pick(wa, 'liver', {
        normalClassic:
          '{{sizeClause}} with homogeneous echotexture. No focal lesion; IHBR and portal vein normal.',
        normalCompact: '{{sizeClause}}; homogeneous; no focal lesion; IHBR normal.',
      }),
      pick(wa, 'gall_bladder', {
        normalClassic:
          'Well distended with normal wall thickness; clear lumen; no calculus or sludge. CBD normal.',
        normalCompact: 'Well distended; normal wall; no calculus or sludge; CBD normal.',
      }),
      pick(wa, 'pancreas', {
        normalClassic:
          '{{sizeClause}} with uniform echotexture; MPD not dilated; no focal mass.',
        normalCompact: '{{sizeClause}}; uniform; MPD not dilated.',
      }),
      pick(wa, 'spleen', {
        normalClassic: '{{sizeClause}} with homogeneous echotexture; no focal lesion.',
        normalCompact: '{{sizeClause}}; homogeneous; no focal lesion.',
      }),
      pick(wa, 'kidneys', {
        normalClassic:
          'Both kidneys are {{sizeClause}} with preserved CMD; no calculus or hydronephrosis.',
        normalCompact: 'Both kidneys {{sizeClause}}; preserved CMD; no calculus or hydronephrosis.',
      }),
      pick(wa, 'urinary_bladder', {
        normalClassic: 'Adequately filled with smooth wall; clear lumen; no calculus or mass.',
        normalCompact: 'Adequately filled; smooth wall; clear lumen.',
      }),
      pick(pp, 'pp_fetus', {
        normalClassic:
          'Single live intrauterine fetus showing regular cardiac pulsation and active somatic movements.',
        normalCompact: 'Single live fetus; regular FHR; active movements.',
      }),
      pick(pp, 'pp_presentation', {}),
      pick(pp, 'pp_placenta', {
        normalClassic:
          'Placenta is situated anterior. No retroplacental hematoma.',
        normalCompact: 'Anterior placenta; no hematoma.',
      }),
      pick(pp, 'pp_liquor', {
        normalClassic: 'Amniotic fluid volume is adequate for gestational age.',
        normalCompact: 'Adequate amniotic fluid volume.',
      }),
      pick(pp, 'pp_cervix', {
        normalClassic:
          'Internal cervical os is closed. No gross adnexal mass detected.',
        normalCompact: 'Internal os closed; adnexa unremarkable.',
      }),
    ],
  };
}

const wholeAbdomenPregnancyTemplate = createWholeAbdomenPregnancyTemplate(BASE_SCAN_TEMPLATES);
const ppIdx = BASE_SCAN_TEMPLATES.findIndex((t) => t.id === 'pregnancy_profile');

export const INITIAL_SCAN_TEMPLATES: ScanTemplate[] = [
  ...BASE_SCAN_TEMPLATES.slice(0, ppIdx + 1),
  wholeAbdomenPregnancyTemplate,
  ...BASE_SCAN_TEMPLATES.slice(ppIdx + 1),
];
