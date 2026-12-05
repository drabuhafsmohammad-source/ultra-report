export interface OrganMeasurementSuggestion {
  organId: string;
  severity: 'abnormal' | 'info';
  title: string;
  guidelineNote: string;
  actionLabel: string;
  presetId?: string;
  presetValues?: Record<string, string>;
  customFinding?: string;
  customImpression?: string;
}

/**
 * Extracts the primary numeric dimension from free-form ultrasound measurement text:
 * e.g. "16.4 cm" -> 16.4, "10.2 x 4.6 cm" -> 10.2, "38 gm" -> 38.
 */
export function parsePrimaryDimension(raw?: string): number | null {
  if (!raw) return null;
  const match = raw.trim().match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = parseFloat(match[1]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '');
}

/**
 * Evaluates an organ's entered diameter/length/weight against standard adult ultrasound
 * guidelines (Rumack / ACR / Radiopaedia) and returns an actionable 1-click suggestion.
 */
export function evaluateOrganMeasurement(params: {
  organId: string;
  measurement?: string;
  rightMeasurement?: string;
  leftMeasurement?: string;
  availablePresetIds: Set<string>;
}): OrganMeasurementSuggestion | null {
  const { organId, measurement, rightMeasurement, leftMeasurement, availablePresetIds } = params;
  const val = parsePrimaryDimension(measurement);
  const rVal = parsePrimaryDimension(rightMeasurement);
  const lVal = parsePrimaryDimension(leftMeasurement);

  const pickPreset = (candidates: string[]): string | undefined =>
    candidates.find((id) => availablePresetIds.has(id));

  // 1. Liver (normal adult MCL span <= 15.5 cm)
  if (organId === 'liver' && val !== null && val > 15.5) {
    const pid = pickPreset(['liver_hepatomegaly']);
    return {
      organId,
      severity: 'abnormal',
      title: `Enlarged Liver (${fmtNum(val)} cm > 15.5 cm)`,
      guidelineNote: 'Normal adult liver span is ≤ 15.5 cm at MCL. Suggests Hepatomegaly.',
      actionLabel: 'Apply Hepatomegaly',
      presetId: pid,
      presetValues: pid ? { span: fmtNum(val) } : undefined,
      customFinding: !pid
        ? `Liver is enlarged in size (craniocaudal span: ${fmtNum(val)} cm) with preserved parenchymal echotexture.`
        : undefined,
      customImpression: !pid ? 'Hepatomegaly.' : undefined,
    };
  }

  // 2. Gallbladder wall thickness (normal fasting <= 3.0 mm)
  if (organId === 'gall_bladder' && val !== null && val > 3.0) {
    const pid = pickPreset(['gb_wall_edema', 'gb_cholecystitis']);
    return {
      organId,
      severity: 'abnormal',
      title: `Thickened GB Wall (${fmtNum(val)} mm > 3.0 mm)`,
      guidelineNote: 'Normal fasting gallbladder wall thickness is ≤ 3.0 mm.',
      actionLabel: 'Apply GB Wall Thickening',
      presetId: pid,
      presetValues: pid ? { wall: fmtNum(val) } : undefined,
      customFinding: !pid
        ? `Gallbladder wall is thickened measuring ${fmtNum(val)} mm.`
        : undefined,
      customImpression: !pid ? 'Gallbladder wall thickening.' : undefined,
    };
  }

  // 3. Pancreas head AP diameter (normal <= 30 mm)
  if (organId === 'pancreas' && val !== null && val > 30) {
    const pid = pickPreset(['pancreas_acute']);
    return {
      organId,
      severity: 'abnormal',
      title: `Enlarged Pancreatic Head (${fmtNum(val)} mm > 30 mm)`,
      guidelineNote: 'Normal pancreatic head AP diameter is ≤ 30 mm. Evaluate for pancreatitis.',
      actionLabel: 'Apply Bulky Pancreas',
      presetId: pid,
      customFinding: !pid
        ? `Pancreas appears bulky/enlarged (head measuring ${fmtNum(val)} mm) with heterogeneous echotexture.`
        : undefined,
      customImpression: !pid ? 'Bulky / enlarged pancreas — correlate clinically.' : undefined,
    };
  }

  // 4. Spleen length (normal adult <= 12.5 cm)
  if (organId === 'spleen' && val !== null && val > 12.5) {
    const pid = pickPreset(['spleen_enlarged']);
    return {
      organId,
      severity: 'abnormal',
      title: `Enlarged Spleen (${fmtNum(val)} cm > 12.5 cm)`,
      guidelineNote: 'Normal adult splenic length is ≤ 12.5 cm. Suggests Splenomegaly.',
      actionLabel: 'Apply Splenomegaly',
      presetId: pid,
      presetValues: pid ? { size: fmtNum(val) } : undefined,
      customFinding: !pid
        ? `Spleen is enlarged in size measuring ${fmtNum(val)} cm in bipolar length with homogeneous echotexture.`
        : undefined,
      customImpression: !pid ? 'Splenomegaly.' : undefined,
    };
  }

  // 5. Kidneys (paired or individual; normal adult bipolar length 9.0–12.5 cm)
  if (organId === 'kidneys' || organId === 'right_kidney' || organId === 'left_kidney') {
    const checkSide = (sideLabel: 'Right' | 'Left' | 'Bilateral', lengthCm: number | null) => {
      if (lengthCm === null) return null;
      if (lengthCm < 8.5) {
        const pid = pickPreset(['kid_rpd']);
        return {
          organId,
          severity: 'abnormal' as const,
          title: `Small / Contracted ${sideLabel} Kidney (${fmtNum(lengthCm)} cm < 8.5 cm)`,
          guidelineNote: 'Normal adult renal length is 9.0–12.5 cm. Suggests chronic renal parenchymal disease / atrophy.',
          actionLabel: 'Apply Renal Parenchymal Disease',
          presetId: pid,
          presetValues: pid ? { side: sideLabel === 'Bilateral' ? 'bilateral' : sideLabel.toLowerCase(), grade: 'Grade II' } : undefined,
          customFinding: !pid
            ? `${sideLabel} kidney is small/contracted in size (${fmtNum(lengthCm)} cm) with increased cortical echogenicity and reduced corticomedullary differentiation.`
            : undefined,
          customImpression: !pid
            ? `Small/contracted ${sideLabel.toLowerCase()} kidney (chronic renal parenchymal disease).`
            : undefined,
        };
      }
      if (lengthCm > 13.0) {
        return {
          organId,
          severity: 'abnormal' as const,
          title: `Enlarged ${sideLabel} Kidney (${fmtNum(lengthCm)} cm > 13.0 cm)`,
          guidelineNote: 'Adult renal length > 13.0 cm suggests renomegaly (evaluate for hydronephrosis, acute pyelonephritis, or infiltration).',
          actionLabel: 'Add Renomegaly Finding',
          customFinding: `${sideLabel} kidney is enlarged in size measuring ${fmtNum(lengthCm)} cm in bipolar length.`,
          customImpression: `${sideLabel} renomegaly — correlate clinically.`,
        };
      }
      return null;
    };

    if (organId === 'kidneys') {
      if (rVal !== null && lVal !== null && rVal < 8.5 && lVal < 8.5) {
        return checkSide('Bilateral', Math.min(rVal, lVal));
      }
      return checkSide('Right', rVal) ?? checkSide('Left', lVal) ?? checkSide('Bilateral', val);
    }
    return checkSide(organId === 'right_kidney' ? 'Right' : 'Left', val);
  }

  // 6. Urinary Bladder wall thickness (normal distended <= 4.0 mm)
  if (
    (organId === 'urinary_bladder' || organId === 'kub_bladder' || organId === 'la_bladder') &&
    val !== null &&
    val > 4.0
  ) {
    const pid = pickPreset(['ub_cystitis', 'kub_cystitis', 'la_cystitis']);
    return {
      organId,
      severity: 'abnormal',
      title: `Thickened Bladder Wall (${fmtNum(val)} mm > 4.0 mm)`,
      guidelineNote: 'Distended bladder wall > 4.0 mm suggests cystitis or bladder outlet obstruction.',
      actionLabel: 'Apply Cystitis / Wall Thickening',
      presetId: pid,
      presetValues: pid ? { wall: fmtNum(val) } : undefined,
      customFinding: !pid
        ? `Urinary bladder wall is diffusely thickened measuring ${fmtNum(val)} mm.`
        : undefined,
      customImpression: !pid ? 'Cystitis / thickened urinary bladder wall.' : undefined,
    };
  }

  // 7. Prostate weight/volume (normal <= 25 gm; auto-grade BPH I / II / III)
  if (
    (organId === 'prostate' || organId === 'kub_prostate' || organId === 'la_prostate') &&
    val !== null &&
    val > 25
  ) {
    const grade = val <= 40 ? 'Grade I' : val <= 60 ? 'Grade II' : 'Grade III';
    const kubPid =
      grade === 'Grade I'
        ? pickPreset(['kub_pros_g1'])
        : grade === 'Grade II'
          ? pickPreset(['kub_pros_g2'])
          : pickPreset(['kub_pros_g3']);
    const pid = pickPreset(['pros_prostatomegaly', 'la_bph']) ?? kubPid;
    return {
      organId,
      severity: 'abnormal',
      title: `Enlarged Prostate (${fmtNum(val)} gm > 25 gm · ${grade})`,
      guidelineNote: 'Normal adult prostate weight is ≤ 25 gm (26–40: Gr-I, 41–60: Gr-II, >60: Gr-III).',
      actionLabel: `Apply ${grade} Prostatomegaly`,
      presetId: pid,
      presetValues: pid && pid !== kubPid ? { grade, weight: fmtNum(val) } : undefined,
      customFinding: !pid
        ? `Prostate is enlarged in size measuring approx. ${fmtNum(val)} gm (${grade} prostatomegaly) with intact capsule.`
        : undefined,
      customImpression: !pid ? `${grade} prostatomegaly.` : undefined,
    };
  }

  // 8. Non-gravid Uterus length (normal <= 9.5 cm)
  if ((organId === 'uterus' || organId === 'la_uterus') && val !== null && val > 9.5) {
    const pid = pickPreset(['ut_bulky', 'la_bulky']);
    return {
      organId,
      severity: 'abnormal',
      title: `Bulky Uterus (${fmtNum(val)} cm > 9.5 cm)`,
      guidelineNote: 'Normal non-gravid uterine length is ≤ 9.5 cm. Evaluate for adenomyosis / fibroid.',
      actionLabel: 'Apply Bulky Uterus',
      presetId: pid,
      customFinding: !pid
        ? `Uterus is bulky in size measuring ${fmtNum(val)} cm in longitudinal length.`
        : undefined,
      customImpression: !pid ? 'Bulky uterus.' : undefined,
    };
  }

  // 9. Ovaries (normal reproductive length <= 4.5 cm)
  if (organId === 'ovaries' || organId === 'la_right_ovary' || organId === 'la_left_ovary') {
    const checkOvary = (side: 'Right' | 'Left', sizeCm: number | null) => {
      if (sizeCm === null || sizeCm <= 4.5) return null;
      return {
        organId,
        severity: 'abnormal' as const,
        title: `Enlarged ${side} Ovary (${fmtNum(sizeCm)} cm > 4.5 cm)`,
        guidelineNote: 'Normal ovarian max diameter is ≤ 4.5 cm. Evaluate for ovarian cyst or PCOD.',
        actionLabel: `Add Enlarged ${side} Ovary`,
        customFinding: `${side} ovary is enlarged in size measuring ${fmtNum(sizeCm)} cm.`,
        customImpression: `Enlarged ${side.toLowerCase()} ovary — correlate clinically.`,
      };
    };
    if (organId === 'ovaries') {
      return checkOvary('Right', rVal) ?? checkOvary('Left', lVal);
    }
    return checkOvary(organId === 'la_right_ovary' ? 'Right' : 'Left', val);
  }

  // 10. Cervical Length in Pregnancy / Abortion (< 25 mm = Short Cervix)
  if ((organId === 'ep_adnexa' || organId === 'ab_cervix') && val !== null && val < 25) {
    return {
      organId,
      severity: 'abnormal',
      title: `Short Cervix (${fmtNum(val)} mm < 25 mm)`,
      guidelineNote: 'Cervical length < 25 mm carries risk of cervical insufficiency / preterm birth.',
      actionLabel: 'Add Short Cervix Finding',
      customFinding: `Cervical length is shortened measuring ${fmtNum(val)} mm.`,
      customImpression: `Short cervix (${fmtNum(val)} mm) — obstetrician review advised.`,
    };
  }

  // 11. Postpartum / Abortion Endometrial Thickness (> 15 mm -> Suspected RPOC)
  if ((organId === 'ab_uterus' || organId === 'post_endometrium') && val !== null && val > 15) {
    const pid = pickPreset(['ab_rpoc', 'post_rpoc']);
    return {
      organId,
      severity: 'abnormal',
      title: `Thickened Cavity / ET (${fmtNum(val)} mm > 15 mm)`,
      guidelineNote: 'Endometrial cavity thickness > 15 mm post-pregnancy/loss raises suspicion of RPOC.',
      actionLabel: 'Apply Suspected RPOC',
      presetId: pid,
      presetValues: pid ? { size: fmtNum(val) } : undefined,
      customFinding: !pid
        ? `Endometrial cavity is distended/thickened measuring ${fmtNum(val)} mm with heterogeneous echogenic contents, suspicious for retained products of conception (RPOC).`
        : undefined,
      customImpression: !pid ? 'Thickened endometrial cavity — suspicious for RPOC.' : undefined,
    };
  }

  // 12. Follicular Monitoring: Endometrial Thickness (ET)
  if (organId === 'fm_uterus_et' && val !== null) {
    if (val < 7) {
      const pid = pickPreset(['fm_thin_et']);
      return {
        organId,
        severity: 'abnormal',
        title: `Thin Endometrium (${fmtNum(val)} mm < 7 mm)`,
        guidelineNote: 'Periovulatory endometrial thickness < 7 mm is suboptimal for implantation.',
        actionLabel: 'Apply Thin Endometrium',
        presetId: pid,
        presetValues: pid ? { size: fmtNum(val) } : undefined,
      };
    }
    if (val >= 7 && val <= 14) {
      const pid = pickPreset(['fm_trilaminar_et']);
      if (pid) {
        return {
          organId,
          severity: 'info',
          title: `Receptive ET Range (${fmtNum(val)} mm · 7–14 mm)`,
          guidelineNote: 'Optimal periovulatory endometrial thickness (7–14 mm).',
          actionLabel: 'Apply Trilaminar ET',
          presetId: pid,
          presetValues: { size: fmtNum(val), pattern: 'trilaminar (triple-line)' },
        };
      }
    }
  }

  // 13. Follicular Monitoring: Dominant Follicle (18–24 mm) or LUF (> 25 mm)
  if ((organId === 'fm_right_ovary' || organId === 'fm_left_ovary') && val !== null) {
    const isRight = organId === 'fm_right_ovary';
    if (val >= 18 && val <= 24) {
      const pid = pickPreset([isRight ? 'fm_ro_dominant' : 'fm_lo_dominant']);
      if (pid) {
        return {
          organId,
          severity: 'info',
          title: `Mature Dominant Follicle (${fmtNum(val)} mm)`,
          guidelineNote: 'Pre-ovulatory mature follicle range is 18–24 mm.',
          actionLabel: 'Apply Dominant Follicle',
          presetId: pid,
          presetValues: { size: fmtNum(val) },
        };
      }
    }
    if (val > 25) {
      const pid = pickPreset([isRight ? 'fm_ro_luf' : 'fm_lo_luf']);
      if (pid) {
        return {
          organId,
          severity: 'abnormal',
          title: `Enlarged / Persistent Follicle (${fmtNum(val)} mm > 25 mm)`,
          guidelineNote: 'Follicle > 25 mm suggests LUF or functional follicular cyst.',
          actionLabel: 'Apply LUF / Follicular Cyst',
          presetId: pid,
          presetValues: { size: fmtNum(val) },
        };
      }
    }
  }

  // 14. Thyroid Lobes (> 6.0 cm) & Isthmus (> 5.0 mm)
  if ((organId === 'th_right' || organId === 'th_left') && val !== null && val > 6.0) {
    const side = organId === 'th_right' ? 'Right' : 'Left';
    const pid = pickPreset([organId === 'th_right' ? 'th_mng' : 'th_l_mng']);
    return {
      organId,
      severity: 'abnormal',
      title: `Enlarged ${side} Thyroid Lobe (${fmtNum(val)} cm > 6.0 cm)`,
      guidelineNote: 'Normal adult thyroid lobe length is ≤ 6.0 cm. Suggests thyromegaly / goiter.',
      actionLabel: 'Apply Thyromegaly / Goiter',
      presetId: pid,
      customFinding: !pid
        ? `${side} lobe of thyroid is enlarged measuring ${fmtNum(val)} cm in longitudinal length.`
        : undefined,
      customImpression: !pid ? `${side} thyromegaly.` : undefined,
    };
  }
  if (organId === 'th_isthmus' && val !== null && val > 5.0) {
    const pid = pickPreset(['th_isth_thick']);
    return {
      organId,
      severity: 'abnormal',
      title: `Thickened Thyroid Isthmus (${fmtNum(val)} mm > 5.0 mm)`,
      guidelineNote: 'Normal thyroid isthmus AP thickness is ≤ 5.0 mm.',
      actionLabel: 'Apply Thickened Isthmus',
      presetId: pid,
      customFinding: !pid
        ? `Thyroid isthmus is thickened measuring ${fmtNum(val)} mm in AP thickness.`
        : undefined,
      customImpression: !pid ? 'Thickened thyroid isthmus / diffuse thyromegaly.' : undefined,
    };
  }

  // 15. Scrotum: Testes (< 3.0 cm Atrophy, > 5.5 cm Enlarged) & Epididymis (> 12 mm)
  if (organId === 'scr_testes') {
    const checkTestis = (side: 'Right' | 'Left', len: number | null) => {
      if (len === null) return null;
      if (len < 3.0) {
        const pid = pickPreset(['scr_atrophy']);
        return {
          organId,
          severity: 'abnormal' as const,
          title: `Small ${side} Testis (${fmtNum(len)} cm < 3.0 cm)`,
          guidelineNote: 'Normal adult testis length is 3.5–5.0 cm. Suggests testicular atrophy.',
          actionLabel: 'Apply Testicular Atrophy',
          presetId: pid,
          presetValues: pid ? { side } : undefined,
        };
      }
      if (len > 5.5) {
        const pid = pickPreset(['scr_epididymo_orchitis']);
        return {
          organId,
          severity: 'abnormal' as const,
          title: `Enlarged ${side} Testis (${fmtNum(len)} cm > 5.5 cm)`,
          guidelineNote: 'Testicular length > 5.5 cm suggests orchitis or intratesticular lesion.',
          actionLabel: 'Apply Epididymo-Orchitis',
          presetId: pid,
          presetValues: pid ? { side } : undefined,
        };
      }
      return null;
    };
    return checkTestis('Right', rVal) ?? checkTestis('Left', lVal);
  }

  if (organId === 'scr_epididymis') {
    const checkEpi = (side: 'Right' | 'Left', mm: number | null) => {
      if (mm === null || mm <= 12) return null;
      const pid = pickPreset(['scr_epi_orchitis']);
      return {
        organId,
        severity: 'abnormal' as const,
        title: `Enlarged ${side} Epididymis (${fmtNum(mm)} mm > 12 mm)`,
        guidelineNote: 'Normal epididymal head diameter is ≤ 12 mm. Suggests epididymitis.',
        actionLabel: 'Apply Epididymitis',
        presetId: pid,
        presetValues: pid ? { side } : undefined,
      };
    };
    return checkEpi('Right', rVal) ?? checkEpi('Left', lVal);
  }

  return null;
}
