import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateOrganMeasurement, parsePrimaryDimension } from './organMeasurementAdvisor';

test('parsePrimaryDimension extracts first positive number from single or multi-axis measurements', () => {
  assert.equal(parsePrimaryDimension('16.4 cm'), 16.4);
  assert.equal(parsePrimaryDimension('10.2 x 4.6 cm'), 10.2);
  assert.equal(parsePrimaryDimension('38 gm'), 38);
  assert.equal(parsePrimaryDimension(''), null);
});

test('evaluateOrganMeasurement flags enlarged liver, thickened GB wall, bulky pancreas, and splenomegaly', () => {
  const liverNormal = evaluateOrganMeasurement({
    organId: 'liver',
    measurement: '14.2',
    availablePresetIds: new Set(['liver_hepatomegaly']),
  });
  assert.equal(liverNormal, null);

  const liverBig = evaluateOrganMeasurement({
    organId: 'liver',
    measurement: '16.8 cm',
    availablePresetIds: new Set(['liver_hepatomegaly']),
  });
  assert.ok(liverBig);
  assert.equal(liverBig.presetId, 'liver_hepatomegaly');
  assert.equal(liverBig.presetValues?.span, '16.8');

  const gbThick = evaluateOrganMeasurement({
    organId: 'gall_bladder',
    measurement: '4.5',
    availablePresetIds: new Set(['gb_wall_edema']),
  });
  assert.ok(gbThick);
  assert.equal(gbThick.presetId, 'gb_wall_edema');

  const panBig = evaluateOrganMeasurement({
    organId: 'pancreas',
    measurement: '34',
    availablePresetIds: new Set(['pancreas_acute']),
  });
  assert.ok(panBig);
  assert.equal(panBig.presetId, 'pancreas_acute');

  const spleenBig = evaluateOrganMeasurement({
    organId: 'spleen',
    measurement: '14.1',
    availablePresetIds: new Set(['spleen_enlarged']),
  });
  assert.ok(spleenBig);
  assert.equal(spleenBig.presetId, 'spleen_enlarged');
});

test('evaluateOrganMeasurement auto-grades prostate BPH (Grade I / II / III) and checks kidneys, bladder, uterus, cervix, thyroid, and scrotum', () => {
  const p1 = evaluateOrganMeasurement({
    organId: 'prostate',
    measurement: '35 gm',
    availablePresetIds: new Set(['pros_prostatomegaly']),
  });
  assert.equal(p1?.presetValues?.grade, 'Grade I');

  const p2 = evaluateOrganMeasurement({
    organId: 'prostate',
    measurement: '52',
    availablePresetIds: new Set(['pros_prostatomegaly']),
  });
  assert.equal(p2?.presetValues?.grade, 'Grade II');

  const p3 = evaluateOrganMeasurement({
    organId: 'kub_prostate',
    measurement: '68',
    availablePresetIds: new Set(['kub_pros_g1', 'kub_pros_g2', 'kub_pros_g3']),
  });
  assert.equal(p3?.presetId, 'kub_pros_g3');

  const smallKidney = evaluateOrganMeasurement({
    organId: 'kidneys',
    rightMeasurement: '7.8',
    leftMeasurement: '10.4',
    availablePresetIds: new Set(['kid_rpd']),
  });
  assert.ok(smallKidney);
  assert.equal(smallKidney.presetId, 'kid_rpd');

  const thickBladder = evaluateOrganMeasurement({
    organId: 'urinary_bladder',
    measurement: '5.5',
    availablePresetIds: new Set(['ub_cystitis']),
  });
  assert.equal(thickBladder?.presetId, 'ub_cystitis');

  const bulkyUterus = evaluateOrganMeasurement({
    organId: 'uterus',
    measurement: '11.2 x 5.4 cm',
    availablePresetIds: new Set(['ut_bulky']),
  });
  assert.equal(bulkyUterus?.presetId, 'ut_bulky');

  const shortCervix = evaluateOrganMeasurement({
    organId: 'ep_adnexa',
    measurement: '21',
    availablePresetIds: new Set(),
  });
  assert.ok(shortCervix?.title.includes('Short Cervix'));

  const thinEt = evaluateOrganMeasurement({
    organId: 'fm_uterus_et',
    measurement: '5.5',
    availablePresetIds: new Set(['fm_thin_et', 'fm_trilaminar_et']),
  });
  assert.equal(thinEt?.presetId, 'fm_thin_et');

  const domFollicle = evaluateOrganMeasurement({
    organId: 'fm_right_ovary',
    measurement: '20',
    availablePresetIds: new Set(['fm_ro_dominant']),
  });
  assert.equal(domFollicle?.presetId, 'fm_ro_dominant');

  const thickIsth = evaluateOrganMeasurement({
    organId: 'th_isthmus',
    measurement: '6.2',
    availablePresetIds: new Set(['th_isth_thick']),
  });
  assert.equal(thickIsth?.presetId, 'th_isth_thick');

  const smallTestis = evaluateOrganMeasurement({
    organId: 'scr_testes',
    rightMeasurement: '2.4',
    leftMeasurement: '4.1',
    availablePresetIds: new Set(['scr_atrophy']),
  });
  assert.equal(smallTestis?.presetId, 'scr_atrophy');
});
