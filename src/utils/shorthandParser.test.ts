import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_SCAN_TEMPLATES } from '../data/templates';
import { QUICK_MACROS_BY_TEMPLATE, getMacrosForTemplate } from '../data/quickMacros';
import { getVisibleOrgans } from './reportEngine';
import { parseLocalShorthand } from './shorthandParser';
import {
  isSubstantialFreeTextClinicalNote,
  searchHistoryReportsLocally,
  searchTemplatesLocally,
} from './smartSearch';
import type { SavedReportRecord } from '../types/usg';

function findTemplate(id: string) {
  const tpl = INITIAL_SCAN_TEMPLATES.find((t) => t.id === id);
  if (!tpl) throw new Error(`Missing template: ${id}`);
  return tpl;
}

test('parseLocalShorthand handles "all normal" and "normal" resets', () => {
  const wa = findTemplate('whole_abdomen');
  const visible = getVisibleOrgans(wa, 'Male');

  const res1 = parseLocalShorthand({
    input: 'all normal',
    template: wa,
    visibleOrgans: visible,
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(res1.confident, true);
  assert.equal(res1.isResetNormal, true);
  assert.equal(res1.organUpdates.length, 0);

  const res2 = parseLocalShorthand({
    input: 'normal',
    template: wa,
    visibleOrgans: visible,
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(res2.confident, true);
  assert.equal(res2.isResetNormal, true);
});

test('parseLocalShorthand parses Whole Abdomen shorthands "fl2 gs12", "fatty liver gr3", "bph", "renal stone", "pvr 90", "hydronephrosis"', () => {
  const wa = findTemplate('whole_abdomen');
  const maleVisible = getVisibleOrgans(wa, 'Male');

  const combo = parseLocalShorthand({
    input: 'fl2 gs12',
    template: wa,
    visibleOrgans: maleVisible,
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(combo.confident, true);
  assert.equal(combo.organUpdates.length, 2);
  assert.equal(combo.organUpdates[0].organId, 'liver');
  assert.equal(combo.organUpdates[0].preset?.presetId, 'liver_fatty');
  assert.equal(combo.organUpdates[0].preset?.values.grade, 'Grade II');
  assert.equal(combo.organUpdates[1].organId, 'gall_bladder');
  assert.equal(combo.organUpdates[1].preset?.presetId, 'gb_stone');
  assert.equal(combo.organUpdates[1].preset?.values.size, '12');

  const fl3 = parseLocalShorthand({
    input: 'fatty liver gr3',
    template: wa,
    visibleOrgans: maleVisible,
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(fl3.confident, true);
  assert.equal(fl3.organUpdates[0].preset?.values.grade, 'Grade III');

  const bph = parseLocalShorthand({
    input: 'bph gr2 48, pvr 90',
    template: wa,
    visibleOrgans: maleVisible,
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(bph.confident, true);
  assert.equal(bph.suggestedSex, 'Male');
  assert.equal(bph.organUpdates[0].organId, 'prostate');
  assert.equal(bph.organUpdates[0].preset?.values.grade, 'Grade II');
  assert.equal(bph.organUpdates[0].preset?.values.size, '48');
  assert.equal(bph.organUpdates[1].organId, 'urinary_bladder');
  assert.equal(bph.organUpdates[1].preset?.presetId, 'ub_pvr');
  assert.equal(bph.organUpdates[1].preset?.values.size, '90');

  const renal = parseLocalShorthand({
    input: 'left renal stone 8mm, moderate left hydronephrosis',
    template: wa,
    visibleOrgans: maleVisible,
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(renal.confident, true);
  assert.equal(renal.organUpdates[0].preset?.presetId, 'kid_stone');
  assert.equal(renal.organUpdates[0].preset?.values.side, 'Left');
  assert.equal(renal.organUpdates[0].preset?.values.size, '8');
  assert.equal(renal.organUpdates[1].preset?.presetId, 'kid_hdn');
  assert.equal(renal.organUpdates[1].preset?.values.grade, 'Moderate');

  const cyst = parseLocalShorthand({
    input: 'cyst 16mm',
    template: wa,
    visibleOrgans: maleVisible,
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(cyst.confident, true);
  assert.equal(cyst.organUpdates[0].preset?.presetId, 'kid_cyst');
  assert.equal(cyst.organUpdates[0].preset?.values.size, '16');
});

test('parseLocalShorthand supports KUB PVR, Obstetrics biometry, Small Parts, and flags unparsed complex prose for AI fallback', () => {
  const kub = findTemplate('kub_pvr');
  const kubRes = parseLocalShorthand({
    input: 'pre void 340, pvr 95, right renal stone 7mm',
    template: kub,
    visibleOrgans: getVisibleOrgans(kub, 'Male'),
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(kubRes.confident, true);
  assert.equal(kubRes.kubPvrUpdate?.preVoidMl, '340');
  assert.equal(kubRes.kubPvrUpdate?.postVoidMl, '95');
  assert.equal(kubRes.organUpdates[0].organId, 'right_kidney');

  const pp = findTemplate('pregnancy_profile');
  const ppRes = parseLocalShorthand({
    input: 'bpd 78, hc 284, ac 268, fl 60, oligo 4.1',
    template: pp,
    visibleOrgans: getVisibleOrgans(pp, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(ppRes.confident, true);
  assert.equal(ppRes.pregnancyUpdate?.bpdMm, '78');
  assert.equal(ppRes.pregnancyUpdate?.afiCm, '4.1');
  assert.equal(ppRes.organUpdates[0].preset?.presetId, 'pp_oligo');

  const th = findTemplate('thyroid');
  const thRes = parseLocalShorthand({
    input: 'mng 18mm',
    template: th,
    visibleOrgans: getVisibleOrgans(th, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(thRes.confident, true);
  assert.equal(thRes.organUpdates[0].preset?.presetId, 'th_mng');

  const scr = findTemplate('scrotum');
  const scrRes = parseLocalShorthand({
    input: 'left hydrocele, left varicocele gr2 3.8',
    template: scr,
    visibleOrgans: getVisibleOrgans(scr, 'Male'),
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(scrRes.confident, true);
  assert.equal(scrRes.organUpdates.length, 2);

  const wa = findTemplate('whole_abdomen');
  const prose = parseLocalShorthand({
    input: 'well defined heterogeneous retroperitoneal mass displacing the left psoas muscle',
    template: wa,
    visibleOrgans: getVisibleOrgans(wa, 'Male'),
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(prose.confident, false);
  assert.equal(prose.matched, false);
});

test('parseLocalShorthand supports whole_abdomen_pregnancy, IUD cardiac sync, and updated fatty liver advice', () => {
  const wap = findTemplate('whole_abdomen_pregnancy');
  const wapRes = parseLocalShorthand({
    input: 'fl2, bpd 78, hc 284, ac 268, fl 60, fhr 142',
    template: wap,
    visibleOrgans: getVisibleOrgans(wap, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(wapRes.confident, true);
  assert.equal(wapRes.organUpdates[0].organId, 'liver');
  assert.equal(wapRes.organUpdates[0].preset?.values.grade, 'Grade II');
  assert.equal(wapRes.pregnancyUpdate?.bpdMm, '78');
  assert.equal(wapRes.pregnancyUpdate?.fhrBpm, '142');
  assert.equal(wapRes.pregnancyUpdate?.cardiacActivity, 'Present');
  assert.ok(wapRes.suggestedAdvice.includes('Correlate with LFT and fasting lipid profile.'));

  const pp = findTemplate('pregnancy_profile');
  const iudRes = parseLocalShorthand({
    input: 'iud',
    template: pp,
    visibleOrgans: getVisibleOrgans(pp, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(iudRes.confident, true);
  assert.equal(iudRes.pregnancyUpdate?.cardiacActivity, 'Absent');
  assert.equal(iudRes.pregnancyUpdate?.fhrBpm, '');
  assert.equal(iudRes.pregnancyUpdate?.fetalMovements, 'Absent');
});

test('Every built-in Quick Macro references valid organs and presets in its template', () => {
  for (const tpl of INITIAL_SCAN_TEMPLATES) {
    const macros = getMacrosForTemplate(tpl.id);
    assert.ok(macros.length >= 2, `Template ${tpl.id} should have quick macros`);
    assert.ok(QUICK_MACROS_BY_TEMPLATE[tpl.id], `Missing macros entry for ${tpl.id}`);

    for (const macro of macros) {
      for (const [organId, selectedPresets] of Object.entries(macro.organs)) {
        const organ = tpl.organs.find((o) => o.id === organId);
        assert.ok(organ, `Macro ${macro.id} references unknown organ ${organId} in ${tpl.id}`);
        for (const sel of selectedPresets) {
          const preset = organ.presets.find((p) => p.id === sel.presetId);
          assert.ok(
            preset,
            `Macro ${macro.id} references unknown preset ${sel.presetId} on ${organId} in ${tpl.id}`
          );
        }
      }
    }
  }
});

test('parseLocalShorthand fixes fatty liver g1/g2/g3, grade-first ordering, and normal pregnancy at 0ms', () => {
  const wa = findTemplate('whole_abdomen');
  const waVisible = getVisibleOrgans(wa, 'Male');

  const g2 = parseLocalShorthand({
    input: 'fatty liver g2',
    template: wa,
    visibleOrgans: waVisible,
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(g2.confident, true);
  assert.equal(g2.organUpdates.length, 1);
  assert.equal(g2.organUpdates[0].organId, 'liver');
  assert.equal(g2.organUpdates[0].preset?.presetId, 'liver_fatty');
  assert.equal(g2.organUpdates[0].preset?.values.grade, 'Grade II');

  const g1 = parseLocalShorthand({
    input: 'fatty liver g1',
    template: wa,
    visibleOrgans: waVisible,
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(g1.confident, true);
  assert.equal(g1.organUpdates[0].preset?.values.grade, 'Grade I');

  const g3 = parseLocalShorthand({
    input: 'fatty liver g3',
    template: wa,
    visibleOrgans: waVisible,
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(g3.confident, true);
  assert.equal(g3.organUpdates[0].preset?.values.grade, 'Grade III');

  const gradeFirst = parseLocalShorthand({
    input: 'grade 2 fatty liver',
    template: wa,
    visibleOrgans: waVisible,
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(gradeFirst.confident, true);
  assert.equal(gradeFirst.unmatchedClauses.length, 0);
  assert.equal(gradeFirst.organUpdates.length, 1);
  assert.equal(gradeFirst.organUpdates[0].preset?.values.grade, 'Grade II');

  const g2First = parseLocalShorthand({
    input: 'g2 fatty liver',
    template: wa,
    visibleOrgans: waVisible,
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(g2First.confident, true);
  assert.equal(g2First.organUpdates[0].preset?.values.grade, 'Grade II');

  const gradeFirstBph = parseLocalShorthand({
    input: 'grade 2 bph 48',
    template: wa,
    visibleOrgans: waVisible,
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(gradeFirstBph.confident, true);
  assert.equal(gradeFirstBph.organUpdates[0].organId, 'prostate');
  assert.equal(gradeFirstBph.organUpdates[0].preset?.values.grade, 'Grade II');
  assert.equal(gradeFirstBph.organUpdates[0].preset?.values.size, '48');

  const pp = findTemplate('pregnancy_profile');
  const normPreg = parseLocalShorthand({
    input: 'normal pregnancy',
    template: pp,
    visibleOrgans: getVisibleOrgans(pp, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(normPreg.confident, true);
  assert.equal(normPreg.isResetNormal, true);
  assert.equal(normPreg.pregnancyUpdate?.cardiacActivity, 'Present');
  assert.equal(normPreg.pregnancyUpdate?.liquorVolume, 'Adequate');

  const wap = findTemplate('whole_abdomen_pregnancy');
  const normWap = parseLocalShorthand({
    input: 'normal pregnancy',
    template: wap,
    visibleOrgans: getVisibleOrgans(wap, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(normWap.confident, true);
  assert.equal(normWap.isResetNormal, true);
  assert.equal(normWap.pregnancyUpdate?.cardiacActivity, 'Present');
});

test('smartSearch matches templates and patient history locally without invoking Cloud AI', () => {
  const waHits = searchTemplatesLocally('Whole Abdomen', INITIAL_SCAN_TEMPLATES);
  assert.ok(waHits.length >= 1);
  assert.equal(waHits[0].id, 'whole_abdomen');

  const kubHits = searchTemplatesLocally('KUB', INITIAL_SCAN_TEMPLATES);
  assert.equal(kubHits[0].id, 'kub_pvr');

  const thyroidHits = searchTemplatesLocally('Thyroid', INITIAL_SCAN_TEMPLATES);
  assert.equal(thyroidHits[0].id, 'thyroid');

  const pregHits = searchTemplatesLocally('Pregnancy', INITIAL_SCAN_TEMPLATES);
  assert.ok(pregHits.some((h) => h.id === 'pregnancy_profile'));

  const mockReports = [
    {
      id: 'rpt-1',
      status: 'completed',
      templateId: 'whole_abdomen',
      templateName: 'USG of Whole Abdomen',
      format: 'bd_classic',
      patient: {
        name: 'Md. Abdul Karim',
        age: '48',
        ageUnit: 'Years',
        sex: 'Male',
        phone: '01711000000',
        referredBy: 'Dr. Rahman',
        date: '2026-05-01',
        patientId: 'USG-261001',
      },
      impressionPreview: 'Fatty change in liver (Grade II).',
      createdAt: '2026-05-01T10:00:00Z',
      updatedAt: '2026-05-01T10:00:00Z',
    },
  ] as unknown as SavedReportRecord[];

  const historyHits = searchHistoryReportsLocally('Karim', mockReports);
  assert.equal(historyHits.length, 1);
  assert.equal(historyHits[0].patient.name, 'Md. Abdul Karim');

  assert.equal(isSubstantialFreeTextClinicalNote('Karim'), false);
  assert.equal(isSubstantialFreeTextClinicalNote('KUB'), false);
  assert.equal(isSubstantialFreeTextClinicalNote('Whole Abdomen'), false);
  assert.equal(
    isSubstantialFreeTextClinicalNote(
      'well defined heterogeneous retroperitoneal mass displacing the left psoas muscle'
    ),
    true
  );
});

test('parseLocalShorthand parses irregular fhr and regular fhr on obstetric templates', () => {
  const pp = findTemplate('pregnancy_profile');
  const irregOnly = parseLocalShorthand({
    input: 'irregular fhr',
    template: pp,
    visibleOrgans: getVisibleOrgans(pp, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(irregOnly.confident, true);
  assert.equal(irregOnly.pregnancyUpdate?.cardiacActivity, 'Present');
  assert.equal(irregOnly.pregnancyUpdate?.fhrRhythm, 'Irregular');

  const regWithBpm = parseLocalShorthand({
    input: 'bpd 78 fhr 148 regular',
    template: pp,
    visibleOrgans: getVisibleOrgans(pp, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(regWithBpm.confident, true);
  assert.equal(regWithBpm.pregnancyUpdate?.bpdMm, '78');
  assert.equal(regWithBpm.pregnancyUpdate?.fhrBpm, '148');
  assert.equal(regWithBpm.pregnancyUpdate?.fhrRhythm, 'Regular');

  const ep = findTemplate('early_pregnancy');
  const epIrregBpm = parseLocalShorthand({
    input: 'crl 22, irregular fhr 120',
    template: ep,
    visibleOrgans: getVisibleOrgans(ep, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(epIrregBpm.confident, true);
  assert.equal(epIrregBpm.pregnancyUpdate?.crlMm, '22');
  assert.equal(epIrregBpm.pregnancyUpdate?.fhrBpm, '120');
  assert.equal(epIrregBpm.pregnancyUpdate?.fhrRhythm, 'Irregular');
});


test('parseLocalShorthand parses uterine prolapse, gyne pathologies, and KUB/Lower Abdomen parity at 0ms', () => {
  const wa = findTemplate('whole_abdomen');
  const prolapseRes = parseLocalShorthand({
    input: 'grade 2 uterine prolapse, left hydrosalpinx 16mm',
    template: wa,
    visibleOrgans: getVisibleOrgans(wa, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(prolapseRes.confident, true);
  assert.equal(prolapseRes.suggestedSex, 'Female');
  assert.equal(prolapseRes.organUpdates[0]?.preset?.presetId, 'ut_prolapse');
  assert.equal(prolapseRes.organUpdates[0]?.preset?.values.grade, 'Grade II uterovaginal prolapse');
  assert.equal(prolapseRes.organUpdates[1]?.preset?.presetId, 'ov_hydrosalpinx');
  assert.equal(prolapseRes.organUpdates[1]?.preset?.values.side, 'Left');

  const kub = findTemplate('kub_pvr');
  const kubParity = parseLocalShorthand({
    input: 'right rpd grade 2, left aml 12mm, prostatic calcification',
    template: kub,
    visibleOrgans: getVisibleOrgans(kub, 'Male'),
    patientSex: 'Male',
    scanDate: '2026-05-01',
  });
  assert.equal(kubParity.confident, true);
  assert.equal(kubParity.organUpdates[0]?.organId, 'right_kidney');
  assert.equal(kubParity.organUpdates[0]?.preset?.presetId, 'rk_rpd');
  assert.equal(kubParity.organUpdates[1]?.organId, 'left_kidney');
  assert.equal(kubParity.organUpdates[1]?.preset?.presetId, 'lk_aml');
  assert.equal(kubParity.organUpdates[2]?.organId, 'kub_prostate');
  assert.equal(kubParity.organUpdates[2]?.preset?.presetId, 'kub_pros_calc');

  const la = findTemplate('lower_abdomen');
  const laParity = parseLocalShorthand({
    input: 'low lying uterus, right dermoid 4.5cm, bladder diverticulum 20mm',
    template: la,
    visibleOrgans: getVisibleOrgans(la, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(laParity.confident, true);
  assert.equal(laParity.organUpdates[0]?.organId, 'la_uterus');
  assert.equal(laParity.organUpdates[0]?.preset?.presetId, 'la_prolapse');
  assert.equal(laParity.organUpdates[1]?.organId, 'la_right_ovary');
  assert.equal(laParity.organUpdates[1]?.preset?.presetId, 'la_ro_dermoid');
  assert.equal(laParity.organUpdates[2]?.organId, 'la_bladder');
  assert.equal(laParity.organUpdates[2]?.preset?.presetId, 'la_diverticulum');
});


test('parseLocalShorthand handles fhr 0 as Absent, standalone abortion_loss template, and indeterminate early pregnancy presets', () => {
  const pp = findTemplate('pregnancy_profile');
  const fhrZero = parseLocalShorthand({
    input: 'fhr 0',
    template: pp,
    visibleOrgans: getVisibleOrgans(pp, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(fhrZero.confident, true);
  assert.equal(fhrZero.pregnancyUpdate?.cardiacActivity, 'Absent');
  assert.equal(fhrZero.pregnancyUpdate?.fhrBpm, '');

  const ab = findTemplate('abortion_loss');
  const abRes = parseLocalShorthand({
    input: 'rpoc 22mm, open os 12mm, pod fluid',
    template: ab,
    visibleOrgans: getVisibleOrgans(ab, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(abRes.confident, true);
  assert.equal(abRes.organUpdates[0]?.organId, 'ab_uterus');
  assert.equal(abRes.organUpdates[0]?.preset?.presetId, 'ab_rpoc');
  assert.equal(abRes.organUpdates[1]?.organId, 'ab_cervix');
  assert.equal(abRes.organUpdates[1]?.preset?.presetId, 'ab_os_open');
  assert.equal(abRes.organUpdates[2]?.organId, 'ab_adnexa');
  assert.equal(abRes.organUpdates[2]?.preset?.presetId, 'ab_pod_fluid');

  const missedRes = parseLocalShorthand({
    input: 'missed abortion 14mm',
    template: ab,
    visibleOrgans: getVisibleOrgans(ab, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(missedRes.confident, true);
  assert.equal(missedRes.organUpdates[0]?.organId, 'ab_uterus');
  assert.equal(missedRes.organUpdates[0]?.preset?.presetId, 'ab_missed');

  const ep = findTemplate('early_pregnancy');
  const noPoleRes = parseLocalShorthand({
    input: 'fetal pole not seen',
    template: ep,
    visibleOrgans: getVisibleOrgans(ep, 'Female'),
    patientSex: 'Female',
    scanDate: '2026-05-01',
  });
  assert.equal(noPoleRes.confident, true);
  assert.equal(noPoleRes.organUpdates[0]?.organId, 'ep_embryo');
  assert.equal(noPoleRes.organUpdates[0]?.preset?.presetId, 'ep_no_fetal_pole');
});
