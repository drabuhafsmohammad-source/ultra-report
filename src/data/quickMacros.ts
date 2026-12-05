import type {
  BreastScanData,
  KubPvrData,
  PatientSex,
  PostpartumData,
  PregnancyBiometryData,
  SelectedPresetInstance,
} from '../types/usg';

export interface QuickMacro {
  id: string;
  label: string;
  description: string;
  /** Optional patient sex to ensure sex-filtered organs (e.g. Prostate / Uterus) are visible */
  requiredSex?: PatientSex;
  /** Organ preset selections to activate; organs omitted remain Normal */
  organs: Record<string, SelectedPresetInstance[]>;
  kubPvr?: Partial<KubPvrData>;
  pregnancy?: Partial<PregnancyBiometryData>;
  postpartum?: Partial<PostpartumData>;
  breast?: Partial<BreastScanData>;
  adviceList?: string[];
}

export const QUICK_MACROS_BY_TEMPLATE: Record<string, QuickMacro[]> = {
  whole_abdomen: [
    {
      id: 'wa_all_normal',
      label: 'All Normal',
      description: 'Reset all Whole Abdomen organs to normal',
      organs: {},
      adviceList: [],
    },
    {
      id: 'wa_fatty_1',
      label: 'Fatty Liver Gr-I',
      description: 'Grade I fatty liver, all other organs normal',
      organs: {
        liver: [
          {
            presetId: 'liver_fatty',
            values: { liverSize: 'normal in size', grade: 'Grade I' },
          },
        ],
      },
      adviceList: ['Clinical correlation is advised.', 'Correlate with LFT and fasting lipid profile.'],
    },
    {
      id: 'wa_fatty_2',
      label: 'Fatty Liver Gr-II',
      description: 'Grade II fatty liver, all other organs normal',
      organs: {
        liver: [
          {
            presetId: 'liver_fatty',
            values: { liverSize: 'normal in size', grade: 'Grade II' },
          },
        ],
      },
      adviceList: ['Clinical correlation is advised.', 'Correlate with LFT and fasting lipid profile.'],
    },
    {
      id: 'wa_cholelithiasis',
      label: 'Cholelithiasis',
      description: 'Single gallstone (12 mm), all other organs normal',
      organs: {
        gall_bladder: [
          {
            presetId: 'gb_stone',
            values: { count: 'single', size: '12' },
          },
        ],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'wa_calc_chole',
      label: 'Calculous Cholecystitis',
      description: 'GB calculus with acute/chronic wall thickening',
      organs: {
        gall_bladder: [
          { presetId: 'gb_stone', values: { count: 'multiple', size: '14' } },
          { presetId: 'gb_cholecystitis', values: { size: '5' } },
        ],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'wa_cld_combo',
      label: 'CLD + PHTN + Ascites',
      description: 'Decompensated CLD with portal hypertension, splenomegaly & ascites',
      organs: {
        liver: [
          { presetId: 'liver_cld', values: {} },
          { presetId: 'liver_portal_htn', values: { size: '14.5' } },
        ],
        spleen: [{ presetId: 'spleen_enlarged', values: { size: '14.2' } }],
        peritoneum: [{ presetId: 'perit_ascites', values: { grade: 'Moderate' } }],
      },
      adviceList: ['Clinical correlation is advised.', 'Correlate with LFT and fasting lipid profile.'],
    },
    {
      id: 'wa_dengue_leak',
      label: 'Dengue Plasma Leak',
      description: 'Edematous GB wall + right pleural effusion + mild ascites',
      organs: {
        gall_bladder: [{ presetId: 'gb_wall_edema', values: { size: '6.5' } }],
        peritoneum: [
          { presetId: 'perit_pleural', values: { grade: 'Mild', side: 'Right' } },
          { presetId: 'perit_ascites', values: { grade: 'Mild' } },
        ],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'wa_bph_pvr',
      label: 'BPH + PVR',
      description: 'Grade I prostatomegaly with significant post-void residual urine',
      requiredSex: 'Male',
      organs: {
        prostate: [
          {
            presetId: 'pros_prostatomegaly',
            values: { grade: 'Grade I', size: '38' },
          },
        ],
        urinary_bladder: [
          {
            presetId: 'ub_pvr',
            values: { size: '85' },
          },
        ],
      },
      adviceList: ['Clinical correlation is advised.', 'Urine R/M/E & C/S correlation is advised.'],
    },
  ],
  hbs: [
    {
      id: 'hbs_normal',
      label: 'All Normal',
      description: 'Normal Hepatobiliary System (HBS) study',
      organs: {},
      adviceList: [],
    },
    {
      id: 'hbs_fatty_1',
      label: 'Fatty Liver Gr-I',
      description: 'Grade I fatty liver, rest of HBS normal',
      organs: {
        liver: [{ presetId: 'liver_fatty', values: { liverSize: 'normal in size', grade: 'Grade I' } }],
      },
      adviceList: ['Correlate with LFT and fasting lipid profile.'],
    },
    {
      id: 'hbs_stone',
      label: 'Cholelithiasis',
      description: 'Gallbladder calculus, normal CBD & liver',
      organs: {
        gall_bladder: [{ presetId: 'gb_stone', values: { count: 'multiple', size: '12' } }],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'hbs_calc_chole',
      label: 'Calculous Cholecystitis',
      description: 'Gallstone with edematous thickened GB wall',
      organs: {
        gall_bladder: [
          { presetId: 'gb_stone', values: { count: 'single', size: '15' } },
          { presetId: 'gb_cholecystitis', values: { size: '5' } },
        ],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'hbs_hepatitis',
      label: 'Acute Hepatitis',
      description: 'Acute hepatitis with reactive GB wall edema',
      organs: {
        liver: [{ presetId: 'liver_hepatitis', values: {} }],
        gall_bladder: [{ presetId: 'gb_wall_edema', values: { size: '6' } }],
      },
      adviceList: ['Correlate with LFT and fasting lipid profile.'],
    },
  ],
  follicular_monitoring: [
    {
      id: 'fm_baseline_normal',
      label: 'Baseline / Antral',
      description: 'Small baseline antral follicles bilaterally',
      requiredSex: 'Female',
      organs: {},
      adviceList: [],
    },
    {
      id: 'fm_rt_dominant',
      label: 'Rt Dominant Follicle',
      description: 'Right mature follicle (19.5 mm) + trilaminar ET (9.5 mm)',
      requiredSex: 'Female',
      organs: {
        fm_uterus_et: [
          { presetId: 'fm_trilaminar_et', values: { size: '9.5', pattern: 'trilaminar (triple-line)' } },
        ],
        fm_right_ovary: [{ presetId: 'fm_ro_dominant', values: { size: '19.5' } }],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'fm_lt_dominant',
      label: 'Lt Dominant Follicle',
      description: 'Left mature follicle (19.0 mm) + trilaminar ET (9.2 mm)',
      requiredSex: 'Female',
      organs: {
        fm_uterus_et: [
          { presetId: 'fm_trilaminar_et', values: { size: '9.2', pattern: 'trilaminar (triple-line)' } },
        ],
        fm_left_ovary: [{ presetId: 'fm_lo_dominant', values: { size: '19.0' } }],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'fm_recent_ovulation',
      label: 'Recent Ovulation (Rt)',
      description: 'Collapsed corpus luteum + secretory ET + minimal POD fluid',
      requiredSex: 'Female',
      organs: {
        fm_uterus_et: [
          {
            presetId: 'fm_trilaminar_et',
            values: { size: '10.5', pattern: 'homogeneous secretory (post-ovulatory)' },
          },
        ],
        fm_right_ovary: [{ presetId: 'fm_ro_ovulated', values: { size: '16' } }],
        fm_pod: [{ presetId: 'fm_pod_ovulatory', values: {} }],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
  ],
  obs_doppler_bpp: [
    {
      id: 'dop_normal',
      label: 'Normal Doppler + BPP 8/8',
      description: 'Normal UA, MCA, UtA Doppler & Biophysical Profile 8/8',
      requiredSex: 'Female',
      organs: {},
      pregnancy: {
        fetalNumber: 'Single',
        presentation: 'Cephalic',
        cardiacActivity: 'Present',
        liquorVolume: 'Adequate',
      },
      adviceList: [],
    },
    {
      id: 'dop_fgr_brain_sparing',
      label: 'FGR + Brain Sparing',
      description: 'IUGR with elevated UA PI & fetal cerebral redistribution (CPR < 1.0)',
      requiredSex: 'Female',
      organs: {
        pp_fetus: [{ presetId: 'pp_iugr', values: { fetus: 'Single / Both' } }],
        dop_vessels: [
          { presetId: 'dop_ua_increased', values: { pi: '1.45', sd: '4.2' } },
          { presetId: 'dop_brain_sparing', values: { mcaPi: '1.05', cpr: '0.72' } },
        ],
      },
      adviceList: ['Obstetrician review is advised.'],
    },
    {
      id: 'dop_aedf_low_bpp',
      label: 'AEDF + Equivocal BPP',
      description: 'Absent end-diastolic flow in UA with BPP 6/8',
      requiredSex: 'Female',
      organs: {
        dop_vessels: [{ presetId: 'dop_aedf', values: {} }],
        dop_bpp: [
          {
            presetId: 'bpp_equivocal',
            values: {
              score: '6/8',
              param: 'absent fetal breathing episode during 30-min observation',
            },
          },
        ],
      },
      adviceList: ['Obstetrician review is advised.'],
    },
  ],
  chest_pleura: [
    {
      id: 'ch_normal',
      label: 'Normal Pleura',
      description: 'Bilateral clear pleural spaces, no effusion',
      organs: {},
      adviceList: [],
    },
    {
      id: 'ch_rt_effusion',
      label: 'Rt Pleural Effusion',
      description: 'Moderate right pleural effusion (~380 ml)',
      organs: {
        ch_right: [
          {
            presetId: 'ch_r_effusion',
            values: { grade: 'Moderate', vol: '380', mark: 'free-flowing' },
          },
        ],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'ch_bilat_effusion',
      label: 'Bilateral Effusion',
      description: 'Bilateral pleural effusion',
      organs: {
        ch_right: [
          {
            presetId: 'ch_r_effusion',
            values: { grade: 'Moderate', vol: '350', mark: 'free-flowing' },
          },
        ],
        ch_left: [
          {
            presetId: 'ch_l_effusion',
            values: { grade: 'Mild', vol: '180', mark: 'free-flowing' },
          },
        ],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
  ],
  kub_pvr: [
    {
      id: 'kub_normal',
      label: 'All Normal',
      description: 'Normal KUB study with insignificant PVR',
      organs: {},
      kubPvr: { preVoidMl: '320', postVoidMl: '15' },
      adviceList: [],
    },
    {
      id: 'kub_bph_pvr',
      label: 'BPH + Signif. PVR',
      description: 'Grade II prostatomegaly with significant residual urine',
      requiredSex: 'Male',
      organs: {
        kub_prostate: [{ presetId: 'kub_pros_g2', values: { weight: '52' } }],
      },
      kubPvr: { preVoidMl: '380', postVoidMl: '110' },
      adviceList: ['Clinical correlation is advised.', 'Urine R/M/E & C/S correlation is advised.'],
    },
    {
      id: 'kub_rt_stone_hdn',
      label: 'Rt Renal Stone + HDN',
      description: 'Right lower pole calculus with mild hydronephrosis',
      organs: {
        right_kidney: [
          { presetId: 'rk_stone', values: { pole: 'lower pole', size: '7' } },
          { presetId: 'rk_hdn', values: { grade: 'Mild' } },
        ],
      },
      kubPvr: { preVoidMl: '', postVoidMl: '' },
      adviceList: ['Clinical correlation is advised.', 'Urine R/M/E & C/S correlation is advised.'],
    },
    {
      id: 'kub_cystitis',
      label: 'Cystitis',
      description: 'Cystitis with thickened bladder wall',
      organs: {
        kub_bladder: [{ presetId: 'kub_cystitis', values: {} }],
      },
      adviceList: ['Urine R/M/E & C/S correlation is advised.'],
    },
  ],
  lower_abdomen: [
    {
      id: 'la_normal',
      label: 'All Normal',
      description: 'Normal pelvic / lower abdomen study',
      organs: {},
      adviceList: [],
    },
    {
      id: 'la_fibroid',
      label: 'Fibroid Uterus',
      description: 'Intramural uterine fibroid, rest normal',
      requiredSex: 'Female',
      organs: {
        la_uterus: [{ presetId: 'la_fibroid', values: { size: '3.4' } }],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'la_pcod',
      label: 'Bilateral PCOD',
      description: 'Bilateral polycystic ovarian morphology',
      requiredSex: 'Female',
      organs: {
        la_right_ovary: [{ presetId: 'la_ro_pco', values: {} }],
        la_left_ovary: [{ presetId: 'la_lo_pco', values: {} }],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'la_appendicitis',
      label: 'Acute Appendicitis',
      description: 'Acute appendicitis in RIF',
      organs: {
        la_pod_rif: [{ presetId: 'la_appendicitis', values: { diam: '8.5' } }],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
  ],
  early_pregnancy: [
    {
      id: 'ep_normal',
      label: 'Normal 1st Trimester',
      description: 'Live early intrauterine pregnancy with regular FHR',
      requiredSex: 'Female',
      organs: {},
      pregnancy: {
        cardiacActivity: 'Present',
        fhrBpm: '',
        yolkSac: 'Visualized, normal',
      },
      adviceList: [],
    },
    {
      id: 'ep_sch',
      label: 'Subchorionic Bleed',
      description: 'Live pregnancy with subchorionic hemorrhage',
      requiredSex: 'Female',
      organs: {
        ep_gsac: [{ presetId: 'ep_sch', values: { size: '2.4 x 1.1' } }],
      },
      pregnancy: { cardiacActivity: 'Present', fhrBpm: '148' },
      adviceList: ['Obstetrician review is advised.', 'Follow-up scan after 2 weeks.'],
    },
    {
      id: 'ep_no_fetal_pole',
      label: 'No Fetal Pole (Early)',
      description: 'Empty sac; too early to exclude viability',
      requiredSex: 'Female',
      organs: {
        ep_embryo: [{ presetId: 'ep_no_fetal_pole', values: {} }],
      },
      pregnancy: { gsdMm: '16', cardiacActivity: 'Absent', fhrBpm: '' },
      adviceList: ['Follow-up scan after 2 weeks.'],
    },
    {
      id: 'ep_no_cardiac_early',
      label: 'No Cardiac Activity (CRL < 7 mm)',
      description: 'Indeterminate early pole; repeat scan advised',
      requiredSex: 'Female',
      organs: {
        ep_embryo: [{ presetId: 'ep_no_cardiac_early', values: {} }],
      },
      pregnancy: { crlMm: '5', cardiacActivity: 'Absent', fhrBpm: '' },
      adviceList: ['Follow-up scan after 2 weeks.'],
    },
  ],
  abortion_loss: [
    {
      id: 'ab_rpoc_macro',
      label: 'Incomplete Abortion (RPOC)',
      description: 'Retained products of conception with open os',
      requiredSex: 'Female',
      organs: {
        ab_uterus: [{ presetId: 'ab_rpoc', values: { size: '22' } }],
        ab_cervix: [{ presetId: 'ab_os_open', values: { size: '12' } }],
      },
      adviceList: ['Obstetrician review is advised.'],
    },
    {
      id: 'ab_complete_macro',
      label: 'Complete Abortion',
      description: 'Empty uterus with thin linear endometrium',
      requiredSex: 'Female',
      organs: {
        ab_uterus: [{ presetId: 'ab_complete', values: { size: '6' } }],
      },
      adviceList: ['Obstetrician review is advised.'],
    },
    {
      id: 'ab_missed_macro',
      label: 'Missed Abortion',
      description: 'Early embryonic demise with absent cardiac activity',
      requiredSex: 'Female',
      organs: {
        ab_uterus: [{ presetId: 'ab_missed', values: { size: '12', ga: '7 wks 3 days' } }],
      },
      adviceList: ['Obstetrician review is advised.'],
    },
    {
      id: 'ab_blighted_macro',
      label: 'Blighted Ovum',
      description: 'Empty gestational sac without fetal pole',
      requiredSex: 'Female',
      organs: {
        ab_uterus: [{ presetId: 'ab_blighted', values: { size: '26' } }],
      },
      adviceList: ['Obstetrician review is advised.'],
    },
    {
      id: 'ab_inevitable_macro',
      label: 'Inevitable Abortion',
      description: 'Low displaced sac with dilated internal os',
      requiredSex: 'Female',
      organs: {
        ab_uterus: [{ presetId: 'ab_inevitable', values: {} }],
        ab_cervix: [{ presetId: 'ab_os_open', values: { size: '14' } }],
      },
      adviceList: ['Obstetrician review is advised.'],
    },
  ],
  pregnancy_profile: [
    {
      id: 'pp_normal_2_3',
      label: 'Normal 2nd/3rd Trimester',
      description: 'Single live cephalic fetus, upper placenta, adequate liquor',
      requiredSex: 'Female',
      organs: {},
      pregnancy: {
        isTwin: false,
        fetalNumber: 'Single',
        presentation: 'Cephalic',
        fetalMovements: 'Present / Active',
        cardiacActivity: 'Present',
        fhrBpm: '',
        placentaSite: 'Anterior',
        placentaGrade: '',
        placentaLowerEdge: '',
        liquorVolume: 'Adequate',
      },
      adviceList: [],
    },
    {
      id: 'pp_twin_dcda',
      label: 'Normal Twin (DCDA)',
      description: 'Live DCDA twin gestation with both fetuses normal',
      requiredSex: 'Female',
      organs: {},
      pregnancy: {
        isTwin: true,
        fetalNumber: 'Twin',
        twinChorionicity: 'DCDA',
        presentation: 'Cephalic',
        fhrBpm: '',
        placentaSite: 'Anterior',
        placentaGrade: '',
        placentaLowerEdge: '',
        liquorVolume: 'Adequate',
      },
      adviceList: [],
    },
    {
      id: 'pp_oligo',
      label: 'Oligohydramnios',
      description: 'Reduced amniotic fluid (AFI 4.5 cm)',
      requiredSex: 'Female',
      organs: {
        pp_liquor: [{ presetId: 'pp_oligo', values: { grade: 'Moderate' } }],
      },
      pregnancy: {
        liquorVolume: 'Reduced (Oligohydramnios)',
        afiCm: '4.5',
        sdpCm: '1.8',
      },
      adviceList: ['Obstetrician review is advised.'],
    },
    {
      id: 'pp_previa',
      label: 'Placenta Previa',
      description: 'Low-lying placenta near internal cervical os',
      requiredSex: 'Female',
      organs: {
        pp_placenta: [{ presetId: 'pp_previa', values: { type: 'Low-lying', distance: '12' } }],
      },
      pregnancy: {
        placentaLowerEdge: 'Low-lying',
      },
      adviceList: ['Obstetrician review is advised.', 'Follow-up scan after 4–6 weeks.'],
    },
  ],
  tvs_pelvis: [
    {
      id: 'tvs_normal',
      label: 'All Normal TVS Pelvis',
      description: 'Normal transvaginal pelvic scan (empty bladder)',
      requiredSex: 'Female',
      organs: {},
      adviceList: [],
    },
    {
      id: 'tvs_pcos',
      label: 'Bilateral PCOS (TVS)',
      description: 'Bilateral polycystic ovarian morphology on TVS',
      requiredSex: 'Female',
      organs: {
        la_right_ovary: [{ presetId: 'la_ro_pco', values: {} }],
        la_left_ovary: [{ presetId: 'la_lo_pco', values: {} }],
      },
      adviceList: ['Gynecological and hormonal correlation is advised.'],
    },
    {
      id: 'tvs_adenomyosis',
      label: 'Adenomyosis (TVS)',
      description: 'Bulky heterogeneous uterus suggestive of adenomyosis',
      requiredSex: 'Female',
      organs: {
        la_uterus: [{ presetId: 'la_adenomyosis', values: {} }],
      },
      adviceList: ['Gynecological review is advised.'],
    },
  ],
  whole_abdomen_early_pregnancy: [
    {
      id: 'waep_normal',
      label: 'All Normal + Live Early Preg.',
      description: 'Normal abdominal organs with live early intrauterine pregnancy',
      requiredSex: 'Female',
      organs: {},
      pregnancy: {
        fetalNumber: 'Single',
        cardiacActivity: 'Present',
        fhrBpm: '',
      },
      adviceList: [],
    },
    {
      id: 'waep_fatty_1',
      label: 'Fatty Liver Gr-I',
      description: 'Grade I fatty liver with live early intrauterine pregnancy',
      requiredSex: 'Female',
      organs: {
        liver: [
          {
            presetId: 'liver_fatty',
            values: { liverSize: 'normal in size', grade: 'Grade I' },
          },
        ],
      },
      adviceList: [],
    },
    {
      id: 'waep_cholelithiasis',
      label: 'Cholelithiasis + Early Preg.',
      description: 'Gallbladder calculus with live early intrauterine pregnancy',
      requiredSex: 'Female',
      organs: {
        gall_bladder: [
          {
            presetId: 'gb_stone',
            values: { count: 'single', size: '10' },
          },
        ],
      },
      adviceList: ['Surgical and obstetrician consultation is advised.'],
    },
  ],
  whole_abdomen_pregnancy: [
    {
      id: 'wap_normal',
      label: 'All Normal + Live Pregnancy',
      description: 'Normal abdominal organs with live intrauterine pregnancy',
      requiredSex: 'Female',
      organs: {},
      pregnancy: {
        isTwin: false,
        fetalNumber: 'Single',
        presentation: 'Cephalic',
        fetalMovements: 'Present / Active',
        cardiacActivity: 'Present',
        fhrBpm: '',
        placentaSite: 'Anterior',
        placentaGrade: '',
        placentaLowerEdge: '',
        liquorVolume: 'Adequate',
      },
      adviceList: [],
    },
    {
      id: 'wap_fatty_1',
      label: 'Fatty Liver Gr-I',
      description: 'Grade I fatty liver with live intrauterine pregnancy',
      requiredSex: 'Female',
      organs: {
        liver: [
          {
            presetId: 'liver_fatty',
            values: { liverSize: 'normal in size', grade: 'Grade I' },
          },
        ],
      },
      adviceList: [
        'Obstetrician review is advised.',
        'Correlate with LFT and fasting lipid profile.',
      ],
    },
    {
      id: 'wap_cholelithiasis',
      label: 'Cholelithiasis',
      description: 'Gallbladder calculus with live intrauterine pregnancy',
      requiredSex: 'Female',
      organs: {
        gall_bladder: [{ presetId: 'gb_stone', values: { count: 'single', size: '12' } }],
      },
      adviceList: ['Obstetrician review is advised.'],
    },
    {
      id: 'wap_rt_hdn',
      label: 'Rt Hydronephrosis',
      description: 'Mild right hydronephrosis in pregnancy, rest normal',
      requiredSex: 'Female',
      organs: {
        kidneys: [{ presetId: 'kid_hdn', values: { grade: 'Mild', side: 'Right' } }],
      },
      adviceList: ['Obstetrician review is advised.', 'Urine R/M/E & C/S correlation is advised.'],
    },
    {
      id: 'wap_oligo',
      label: 'Oligohydramnios',
      description: 'Reduced amniotic fluid (AFI 4.5 cm) with normal abdomen',
      requiredSex: 'Female',
      organs: {
        pp_liquor: [{ presetId: 'pp_oligo', values: { grade: 'Moderate' } }],
      },
      pregnancy: {
        liquorVolume: 'Reduced (Oligohydramnios)',
        afiCm: '4.5',
      },
      adviceList: ['Obstetrician review is advised.'],
    },
  ],
  postpartum: [
    {
      id: 'post_normal',
      label: 'Normal Postpartum',
      description: 'Normal involuting uterus, no retained products',
      requiredSex: 'Female',
      organs: {},
      adviceList: [],
    },
    {
      id: 'post_rpoc',
      label: 'RPOC',
      description: 'Retained products of conception in endometrial cavity',
      requiredSex: 'Female',
      organs: {
        post_endometrium: [{ presetId: 'post_rpoc', values: { size: '3.2 x 2.1' } }],
      },
      adviceList: ['Obstetrician review is advised.'],
    },
    {
      id: 'post_lscs_hematoma',
      label: 'LSCS Bladder Flap Hematoma',
      description: 'Post-LSCS collection anterior to lower uterine segment',
      requiredSex: 'Female',
      postpartum: { deliveryMode: 'Post-LSCS' },
      organs: {
        post_lscs_scar: [{ presetId: 'post_bladder_flap', values: { size: '4.8 x 3.2' } }],
      },
      adviceList: ['Obstetrician review is advised.'],
    },
  ],
  thyroid: [
    {
      id: 'th_normal',
      label: 'All Normal',
      description: 'Normal thyroid gland & cervical lymph nodes',
      organs: {},
      adviceList: [],
    },
    {
      id: 'th_solitary_tr3',
      label: 'Solitary Nodule (TR3)',
      description: 'Right lobe hypoechoic solid nodule (TI-RADS 3)',
      organs: {
        th_right: [
          {
            presetId: 'th_nodule',
            values: {
              side: 'Right',
              size: '14 x 10',
              composition: 'Solid',
              echogenicity: 'Hypoechoic',
              tirads: 'TR3',
            },
          },
        ],
      },
      adviceList: ['Correlate with thyroid function tests (TSH, FT4).'],
    },
    {
      id: 'th_mng_macro',
      label: 'Multinodular Goiter',
      description: 'Bilaterally enlarged thyroid with multiple nodules',
      organs: {
        th_right: [{ presetId: 'th_mng', values: { size: '18', side: 'Right' } }],
      },
      adviceList: ['Correlate with thyroid function tests (TSH, FT4).'],
    },
    {
      id: 'th_thyroiditis_macro',
      label: 'Diffuse Thyroiditis',
      description: 'Hashimoto / diffuse heterogeneous thyroiditis',
      organs: {
        th_right: [{ presetId: 'th_thyroiditis', values: { sizeStatus: 'diffusely enlarged' } }],
      },
      adviceList: ['Correlate with thyroid function tests (TSH, FT4).'],
    },
  ],
  breast: [
    {
      id: 'br_normal',
      label: 'Normal BI-RADS 1',
      description: 'Normal breast parenchyma & axillae (BI-RADS 1)',
      requiredSex: 'Female',
      organs: {},
      breast: { birads: 'BI-RADS 1: Negative' },
      adviceList: [],
    },
    {
      id: 'br_fa',
      label: 'Fibroadenoma (BI-RADS 2)',
      description: 'Benign-appearing fibroadenoma in right breast',
      requiredSex: 'Female',
      organs: {
        br_parenchyma: [
          { presetId: 'br_fibroadenoma', values: { side: 'Right', clock: "2 o'clock", size: '18 x 11' } },
        ],
      },
      breast: { birads: 'BI-RADS 2: Benign' },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'br_fcc',
      label: 'Fibrocystic Change',
      description: 'Bilateral fibrocystic breast changes (BI-RADS 2)',
      requiredSex: 'Female',
      organs: {
        br_parenchyma: [{ presetId: 'br_fibrocystic', values: { side: 'Bilateral', size: '6' } }],
      },
      breast: { side: 'Bilateral', birads: 'BI-RADS 2: Benign' },
      adviceList: ['Clinical correlation is advised.'],
    },
  ],
  scrotum: [
    {
      id: 'scr_normal',
      label: 'All Normal',
      description: 'Normal scrotum, testes & epididymides',
      requiredSex: 'Male',
      organs: {},
      adviceList: [],
    },
    {
      id: 'scr_hydro',
      label: 'Hydrocele',
      description: 'Moderate right hydrocele',
      requiredSex: 'Male',
      organs: {
        scr_sac: [{ presetId: 'scr_hydrocele', values: { grade: 'Moderate', side: 'Right' } }],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'scr_vari',
      label: 'Left Varicocele',
      description: 'Left Grade II varicocele',
      requiredSex: 'Male',
      organs: {
        scr_sac: [{ presetId: 'scr_varicocele', values: { size: '3.6', side: 'Left', grade: 'II' } }],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'scr_epi_orch',
      label: 'Epididymo-orchitis',
      description: 'Right acute epididymo-orchitis',
      requiredSex: 'Male',
      organs: {
        scr_testes: [{ presetId: 'scr_epididymo_orchitis', values: { side: 'Right' } }],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
  ],
  soft_tissue: [
    {
      id: 'st_normal',
      label: 'Normal Scan',
      description: 'Normal superficial soft tissue layers',
      organs: {},
      adviceList: [],
    },
    {
      id: 'st_lip',
      label: 'Lipoma',
      description: 'Subcutaneous lipoma at examined site',
      organs: {
        st_findings: [{ presetId: 'st_lipoma', values: { size: '3.4 x 1.2', site: 'examined region' } }],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'st_seb',
      label: 'Sebaceous Cyst',
      description: 'Epidermoid / sebaceous cyst',
      organs: {
        st_findings: [
          { presetId: 'st_sebaceous', values: { size: '18 x 12', site: 'examined region', tract: 'without' } },
        ],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
    {
      id: 'st_abs',
      label: 'Abscess / Collection',
      description: 'Localized subcutaneous abscess / fluid collection',
      organs: {
        st_findings: [
          { presetId: 'st_abscess', values: { size: '3.5 x 2.1', vol: '12', site: 'examined region' } },
        ],
      },
      adviceList: ['Clinical correlation is advised.'],
    },
  ],
};

export function getMacrosForTemplate(templateId: string): QuickMacro[] {
  return (
    QUICK_MACROS_BY_TEMPLATE[templateId] ?? [
      {
        id: 'custom_all_normal',
        label: 'All Normal',
        description: 'Reset all organs in this template to normal',
        organs: {},
        adviceList: [],
      },
    ]
  );
}
