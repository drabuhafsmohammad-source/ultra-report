import React from 'react';
import { Baby, Calculator, ClipboardCheck, Crosshair, RotateCcw, Scan, Users } from 'lucide-react';
import type {
  BiradsCategory,
  BreastScanData,
  BreastSide,
  DeliveryMode,
  EddMode,
  KubPvrData,
  PostpartumData,
  PregnancyBiometryData,
  SoftTissueScanData,
  TemplateKind,
  TwinFetusBiometry,
} from '../types/usg';
import {
  calculatePregnancyBiometry,
  calculatePvr,
  calculateTwinBiometry,
  diffDaysIso,
  formatGaDays,
} from '../utils/biometry';
import {
  createDefaultAnomalyChecklist,
  DEFAULT_ANOMALY_CHECKLIST_ITEMS,
} from '../utils/storage';

interface SpecializedScanPanelsProps {
  kind: TemplateKind;
  scanDate: string;
  kubPvr: KubPvrData;
  onChangeKubPvr: (updates: Partial<KubPvrData>) => void;
  pregnancy: PregnancyBiometryData;
  onChangePregnancy: (updates: Partial<PregnancyBiometryData>) => void;
  liquorStatus?: { isOligo: boolean; isPoly: boolean };
  onApplyAfiSuggestion?: (type: 'oligo' | 'poly', grade: 'Mild' | 'Moderate' | 'Severe') => void;
  onResetLiquorNormal?: () => void;
  postpartum: PostpartumData;
  onChangePostpartum: (updates: Partial<PostpartumData>) => void;
  breast: BreastScanData;
  onChangeBreast: (updates: Partial<BreastScanData>) => void;
  softTissue: SoftTissueScanData;
  onChangeSoftTissue: (updates: Partial<SoftTissueScanData>) => void;
}

const EARLY_EDD_MODES: Array<{ value: EddMode; label: string }> = [
  { value: 'auto', label: 'Auto Guideline' },
  { value: 'msd', label: 'Only MSD/GSD' },
  { value: 'crl', label: 'Only CRL' },
  { value: 'lmp', label: 'LMP Based' },
  { value: 'manual', label: 'Manual Override' },
];

const SECOND_THIRD_EDD_MODES: Array<{ value: EddMode; label: string }> = [
  { value: 'auto', label: 'Auto Guideline' },
  { value: 'prev_scan', label: 'Previous Early Scan' },
  { value: 'bpd', label: 'Only BPD' },
  { value: 'fl', label: 'Only FL' },
  { value: 'lmp', label: 'LMP Based' },
  { value: 'manual', label: 'Manual Override' },
];

const PRESENTATION_OPTIONS = ['Cephalic', 'Breech', 'Transverse', 'Oblique', 'Variable'];
const PLACENTA_SITES = ['Anterior', 'Posterior', 'Fundal', 'Right Lateral', 'Left Lateral'];
const PLACENTA_EDGES = [
  'Away from internal os',
  'Low-lying',
  'Reaching internal os',
  'Covering internal os',
];

const BIRADS_OPTIONS: BiradsCategory[] = [
  'BI-RADS 1: Negative',
  'BI-RADS 2: Benign',
  'BI-RADS 3: Probably Benign',
  'BI-RADS 4: Suspicious',
  'BI-RADS 5: Highly Suggestive of Malignancy',
];

const QUICK_SOFT_TISSUE_SITES = [
  'Right Forearm',
  'Scalp',
  'Upper Back',
  'Umbilical Region',
  'Right Inguinal Region',
  'Right Wrist',
];

export const SpecializedScanPanels: React.FC<SpecializedScanPanelsProps> = ({
  kind,
  scanDate,
  kubPvr,
  onChangeKubPvr,
  pregnancy,
  onChangePregnancy,
  liquorStatus,
  onApplyAfiSuggestion,
  onResetLiquorNormal,
  postpartum,
  onChangePostpartum,
  breast,
  onChangeBreast,
  softTissue,
  onChangeSoftTissue,
}) => {
  const [showPrevScan, setShowPrevScan] = React.useState(
    Boolean(
      pregnancy.prevScanDate ||
        pregnancy.prevScanGaWeeks ||
        pregnancy.eddMode === 'prev_scan'
    )
  );
  const prevScanExpanded =
    showPrevScan ||
    Boolean(pregnancy.prevScanDate || pregnancy.prevScanGaWeeks || pregnancy.eddMode === 'prev_scan');

  if (kind === 'breast') {
    const biradsTone =
      breast.birads.startsWith('BI-RADS 4') || breast.birads.startsWith('BI-RADS 5')
        ? 'border-red-300 bg-red-50 text-red-900'
        : breast.birads.startsWith('BI-RADS 3')
          ? 'border-amber-300 bg-amber-50 text-amber-900'
          : 'border-teal-200 bg-teal-50/70 text-teal-900';

    return (
      <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-900/5">
        <div className="h-[3px] w-full bg-gradient-to-r from-fuchsia-500 via-rose-500 to-pink-500" />
        <div className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-fuchsia-100 text-fuchsia-700 ring-1 ring-fuchsia-200/80">
              <Scan className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Breast Examination Side &amp; ACR BI-RADS
            </h2>
          </div>

          <div
            className="inline-flex rounded-md bg-slate-100 p-0.5"
            role="radiogroup"
            aria-label="Breast examination side"
          >
            {(['Bilateral', 'Right Breast', 'Left Breast'] as BreastSide[]).map((sideOpt) => {
              const active = breast.side === sideOpt;
              return (
                <button
                  key={sideOpt}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChangeBreast({ side: sideOpt })}
                  className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sideOpt}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-7">
            <label htmlFor="breast-birads-select" className="block text-xs font-medium text-slate-600 mb-1">
              ACR BI-RADS Category (Auto-included in Impression)
            </label>
            <select
              id="breast-birads-select"
              value={breast.birads}
              onChange={(e) => onChangeBreast({ birads: e.target.value as BiradsCategory })}
              className={`h-9 w-full rounded-md border px-2.5 text-xs font-semibold focus:border-teal-600 focus:outline-none ${biradsTone}`}
            >
              {BIRADS_OPTIONS.map((opt) => (
                <option key={opt} value={opt} className="bg-white text-slate-900">
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-5">
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Defaults to <strong className="text-slate-800">BI-RADS 1</strong> when normal. Update category to match sonographic findings.
            </div>
          </div>
        </div>
        </div>
      </section>
    );
  }

  if (kind === 'soft_tissue') {
    return (
      <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-900/5">
        <div className="h-[3px] w-full bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-500" />
        <div className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700 ring-1 ring-indigo-200/80">
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Region / Site of Swelling
            </h2>
          </div>
          <span className="text-xs text-slate-500">Auto-fills findings &amp; impression</span>
        </div>

        <div className="mt-3 space-y-2">
          <input
            id="soft-tissue-site"
            type="text"
            aria-label="Region / Site of Swelling"
            value={softTissue.site}
            onChange={(e) => onChangeSoftTissue({ site: e.target.value })}
            placeholder="e.g. Right Forearm, Scalp, Upper Back, Umbilical Region, Right Inguinal Region"
            className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500 mr-0.5">Quick sites:</span>
            {QUICK_SOFT_TISSUE_SITES.map((presetSite) => {
              const isSelected = softTissue.site.trim().toLowerCase() === presetSite.toLowerCase();
              return (
                <button
                  key={presetSite}
                  type="button"
                  onClick={() => onChangeSoftTissue({ site: presetSite })}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-600 hover:text-teal-800'
                  }`}
                >
                  {presetSite}
                </button>
              );
            })}
          </div>
        </div>
        </div>
      </section>
    );
  }

  if (kind === 'kub') {
    const pvr = calculatePvr(kubPvr);
    const toneClass = pvr.isVolumeMismatch
      ? 'text-amber-900 bg-amber-50 border-amber-300'
      : pvr.category === 'marked' || pvr.category === 'significant'
        ? 'text-red-700 bg-red-50 border-red-200'
        : pvr.category === 'borderline'
          ? 'text-amber-800 bg-amber-50 border-amber-200'
          : 'text-teal-800 bg-teal-50/70 border-teal-200';

    return (
      <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-900/5">
        <div className="h-[3px] w-full bg-gradient-to-r from-sky-500 via-cyan-500 to-teal-500" />
        <div className="p-3.5">
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-700 ring-1 ring-sky-200/80">
              <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Bladder Volume &amp; PVR Calculator
            </h2>
          </div>
          <span className="text-xs text-slate-500">Auto-computes residual significance</span>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3">
            <label htmlFor="kub-prevoid" className="block text-xs font-medium text-slate-600 mb-1">
              Pre-Void Volume (ml)
            </label>
            <input
              id="kub-prevoid"
              type="number"
              inputMode="numeric"
              min={0}
              max={5000}
              step={1}
              value={kubPvr.preVoidMl}
              onChange={(e) => onChangeKubPvr({ preVoidMl: e.target.value })}
              placeholder="e.g. 340"
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="kub-postvoid" className="block text-xs font-medium text-slate-600 mb-1">
              Post-Void / PVR (ml)
            </label>
            <input
              id="kub-postvoid"
              type="number"
              inputMode="numeric"
              min={0}
              max={5000}
              step={1}
              value={kubPvr.postVoidMl}
              onChange={(e) => onChangeKubPvr({ postVoidMl: e.target.value })}
              placeholder="e.g. 45"
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="sm:col-span-6">
            <div className={`rounded-md border px-3 py-2 text-xs ${toneClass}`}>
              <div className="font-semibold">{pvr.significanceLabel}</div>
              {pvr.isVolumeMismatch && (
                <div className="mt-0.5 font-semibold text-amber-800" data-testid="pvr-mismatch-warning">
                  Volume mismatch: Post-void exceeds Pre-void — please verify values
                </div>
              )}
              {pvr.hasValues && !pvr.isVolumeMismatch && (
                <div className="mt-0.5 font-mono-tabular opacity-90">
                  {pvr.voidedMl !== null ? `Voided: ${pvr.voidedMl} ml` : ''}
                  {pvr.residualPercent !== null ? ` · Residual: ${pvr.residualPercent}%` : ''}
                </div>
              )}
            </div>
          </div>
        </div>
        </div>
      </section>
    );
  }

  if (kind === 'postpartum') {
    const computedDays =
      postpartum.deliveryDate && scanDate
        ? diffDaysIso(postpartum.deliveryDate, scanDate)
        : null;
    const effectiveDays =
      postpartum.postpartumDays.trim() ||
      (computedDays !== null && computedDays >= 0 ? String(computedDays) : '');

    const setMode = (mode: DeliveryMode) => {
      onChangePostpartum({ deliveryMode: mode });
    };

    return (
      <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-900/5">
        <div className="h-[3px] w-full bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-500" />
        <div className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-700 ring-1 ring-rose-200/80">
              <Baby className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Postpartum / Puerperium Clinical Context
            </h2>
          </div>

          {/* Mode of Delivery Selector */}
          <div
            className="inline-flex rounded-md bg-slate-100 p-0.5"
            role="radiogroup"
            aria-label="Mode of Delivery"
          >
            {(['Post-NVD', 'Post-LSCS'] as DeliveryMode[]).map((mode) => {
              const active = postpartum.deliveryMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMode(mode)}
                  className={`rounded px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-4">
            <label htmlFor="pp-delivery-date" className="block text-xs font-medium text-slate-600 mb-1">
              Delivery Date (optional)
            </label>
            <input
              id="pp-delivery-date"
              type="date"
              value={postpartum.deliveryDate}
              onChange={(e) => {
                const nextDate = e.target.value;
                const days = nextDate && scanDate ? diffDaysIso(nextDate, scanDate) : null;
                onChangePostpartum({
                  deliveryDate: nextDate,
                  postpartumDays: days !== null && days >= 0 ? String(days) : postpartum.postpartumDays,
                });
              }}
              className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="pp-days" className="block text-xs font-medium text-slate-600 mb-1">
              Postpartum Day
            </label>
            <div className="inline-flex w-full items-center">
              <span className="inline-flex h-8 items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-100 px-2 text-xs font-medium text-slate-600">
                Day
              </span>
              <input
                id="pp-days"
                type="number"
                inputMode="numeric"
                min={0}
                max={365}
                step={1}
                value={effectiveDays}
                onChange={(e) => onChangePostpartum({ postpartumDays: e.target.value })}
                placeholder="e.g. 7"
                className="h-8 w-full rounded-r-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-5">
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
              {postpartum.deliveryMode === 'Post-LSCS' ? (
                <span>
                  <strong className="text-teal-800">Post-LSCS active:</strong> LSCS Scar Site &amp;
                  Incision Site fields included below.
                </span>
              ) : (
                <span>
                  <strong className="text-slate-800">Post-NVD active:</strong> Switch to{' '}
                  <strong>Post-LSCS</strong> to evaluate uterine scar &amp; abdominal incision.
                </span>
              )}
            </div>
          </div>
        </div>
        </div>
      </section>
    );
  }

  if (
    kind === 'early_pregnancy' ||
    kind === 'whole_abdomen_early_pregnancy' ||
    kind === 'pregnancy_profile' ||
    kind === 'whole_abdomen_pregnancy'
  ) {
    const isEarly = kind === 'early_pregnancy' || kind === 'whole_abdomen_early_pregnancy';
    const isTwin = !isEarly && Boolean(pregnancy.isTwin);
    const isCardiacAbsent = pregnancy.cardiacActivity === 'Absent';
    const bioUnit: 'mm' | 'cm' = pregnancy.biometryUnit === 'cm' ? 'cm' : 'mm';
    const liqUnit: 'cm' | 'mm' = pregnancy.liquorUnit === 'mm' ? 'mm' : 'cm';
    const cxUnit: 'cm' | 'mm' = pregnancy.cervixUnit === 'mm' ? 'mm' : 'cm';
    const activeEddModes = isEarly ? EARLY_EDD_MODES : SECOND_THIRD_EDD_MODES;
    const selectEddValue: EddMode = activeEddModes.some((m) => m.value === pregnancy.eddMode)
      ? pregnancy.eddMode
      : 'auto';
    const bio = calculatePregnancyBiometry(pregnancy, scanDate, isEarly);
    const twinBio = isTwin ? calculateTwinBiometry(pregnancy, scanDate) : null;

    const updateTwinB = (patch: Partial<TwinFetusBiometry>) => {
      onChangePregnancy({
        twinB: {
          ...pregnancy.twinB,
          ...patch,
        },
      });
    };

    const updateAnomalyItem = (key: string, value: string) => {
      onChangePregnancy({
        anomalyChecklist: {
          ...pregnancy.anomalyChecklist,
          [key]: value,
        },
      });
    };

    return (
      <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-900/5">
        <div className="h-[3px] w-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-indigo-500" />
        <div className="p-3.5 space-y-3">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-700 ring-1 ring-rose-200/80">
              <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-sm font-bold text-slate-900">
              {isEarly
                ? '1st Trimester Biometry & EDD Calculator'
                : 'Obstetric Biometry (Hadlock), EFW & EDD'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Single / Twin Toggle (Pregnancy Profile) */}
            {!isEarly && (
              <div
                className="inline-flex rounded-md bg-slate-100 p-0.5"
                role="radiogroup"
                aria-label="Fetal gestation count"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={!isTwin}
                  onClick={() =>
                    onChangePregnancy({ isTwin: false, fetalNumber: 'Single' })
                  }
                  className={`rounded px-2.5 py-0.5 text-xs font-semibold transition-colors cursor-pointer ${
                    !isTwin
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Single
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={isTwin}
                  onClick={() =>
                    onChangePregnancy({ isTwin: true, fetalNumber: 'Twin' })
                  }
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-0.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isTwin
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="h-3 w-3" />
                  Twin
                </button>
              </div>
            )}

            {/* Biometry Unit Toggle (mm / cm) */}
            <div
              className="inline-flex items-center rounded-md bg-slate-100 p-0.5 ring-1 ring-slate-200/70"
              role="group"
              aria-label="Biometry unit"
            >
              {(['mm', 'cm'] as const).map((u) => {
                const active = bioUnit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={active}
                    data-testid={`bio-unit-${u}`}
                    onClick={() => onChangePregnancy({ biometryUnit: u })}
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-teal-700 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {u}
                  </button>
                );
              })}
            </div>

            {/* EDD Calculation Mode Selector */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="edd-mode-select" className="text-xs font-medium text-slate-500">
                EDD Mode
              </label>
              <select
                id="edd-mode-select"
                value={selectEddValue}
                onChange={(e) => onChangePregnancy({ eddMode: e.target.value as EddMode })}
                className="h-7 rounded-md border border-slate-300 bg-slate-50 px-2 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                {activeEddModes.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 1st Trimester Early Pregnancy Inputs */}
        {isEarly && (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
            <div className="col-span-2">
              <label htmlFor="preg-lmp" className="block text-xs font-medium text-slate-600 mb-1">
                LMP Date (optional)
              </label>
              <input
                id="preg-lmp"
                type="date"
                value={pregnancy.lmp}
                onChange={(e) => onChangePregnancy({ lmp: e.target.value })}
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="preg-gsd" className="block text-xs font-medium text-slate-600 mb-1">
                MSD/GSD ({bioUnit})
              </label>
              <input
                id="preg-gsd"
                type="number"
                step="0.1"
                value={pregnancy.gsdMm}
                onChange={(e) => onChangePregnancy({ gsdMm: e.target.value })}
                placeholder={bioUnit === 'cm' ? '2.4' : '24'}
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              {bio.msdGaDays !== null && (
                <div className="mt-0.5 text-[10px] font-mono-tabular text-teal-700">
                  {formatGaDays(bio.msdGaDays)}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="preg-crl" className="block text-xs font-medium text-slate-600 mb-1">
                CRL ({bioUnit})
              </label>
              <input
                id="preg-crl"
                type="number"
                step="0.1"
                value={pregnancy.crlMm}
                onChange={(e) => onChangePregnancy({ crlMm: e.target.value })}
                placeholder={bioUnit === 'cm' ? '2.3' : '23'}
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              {bio.crlGaDays !== null && (
                <div className="mt-0.5 text-[10px] font-mono-tabular text-teal-700">
                  {formatGaDays(bio.crlGaDays)}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="preg-fhr-early" className="block text-xs font-medium text-slate-600 mb-1">
                FHR (bpm)
              </label>
              <input
                id="preg-fhr-early"
                type="number"
                disabled={isCardiacAbsent}
                value={isCardiacAbsent ? '' : pregnancy.fhrBpm}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.trim() === '0') {
                    onChangePregnancy({ cardiacActivity: 'Absent', fhrBpm: '' });
                    return;
                  }
                  onChangePregnancy({ fhrBpm: val });
                }}
                placeholder={isCardiacAbsent ? 'Absent' : '152'}
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
              {!isCardiacAbsent && (
                <div
                  className="mt-1 grid grid-cols-2 rounded bg-slate-100 p-0.5 text-[10px] font-semibold"
                  role="group"
                  aria-label="FHR rhythm"
                >
                  {(['Regular', 'Irregular'] as const).map((rhythm) => {
                    const active = (pregnancy.fhrRhythm || 'Regular') === rhythm;
                    return (
                      <button
                        key={rhythm}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangePregnancy({ fhrRhythm: rhythm })}
                        className={`rounded px-1 py-0.5 leading-tight cursor-pointer transition-colors ${
                          active
                            ? rhythm === 'Irregular'
                              ? 'bg-amber-600 text-white'
                              : 'bg-teal-700 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {rhythm}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="preg-cardiac" className="block text-xs font-medium text-slate-600 mb-1">
                Cardiac
              </label>
              <select
                id="preg-cardiac"
                value={pregnancy.cardiacActivity}
                onChange={(e) => {
                  const nextCardiac = e.target.value;
                  onChangePregnancy({
                    cardiacActivity: nextCardiac,
                    fhrBpm: nextCardiac === 'Absent' ? '' : pregnancy.fhrBpm,
                  });
                }}
                className="h-8 w-full rounded-md border border-slate-300 bg-white px-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
              </select>
            </div>
          </div>
        )}

        {/* 2nd/3rd Trimester SINGLE Pregnancy Inputs */}
        {!isEarly && !isTwin && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
              <div className="col-span-2">
                <label htmlFor="preg-lmp" className="block text-xs font-medium text-slate-600 mb-1">
                  LMP Date (optional)
                </label>
                <input
                  id="preg-lmp"
                  type="date"
                  value={pregnancy.lmp}
                  onChange={(e) => onChangePregnancy({ lmp: e.target.value })}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="preg-bpd" className="block text-xs font-medium text-slate-600 mb-1">
                  BPD ({bioUnit})
                </label>
                <input
                  id="preg-bpd"
                  type="number"
                  step="0.1"
                  value={pregnancy.bpdMm}
                  onChange={(e) => onChangePregnancy({ bpdMm: e.target.value })}
                  placeholder={bioUnit === 'cm' ? '7.6' : '76'}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                {bio.bpdGaDays !== null && (
                  <div className="mt-0.5 text-[10px] font-mono-tabular text-teal-700">
                    {formatGaDays(bio.bpdGaDays)}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="preg-hc" className="block text-xs font-medium text-slate-600 mb-1">
                  HC ({bioUnit})
                </label>
                <input
                  id="preg-hc"
                  type="number"
                  step="0.1"
                  value={pregnancy.hcMm}
                  onChange={(e) => onChangePregnancy({ hcMm: e.target.value })}
                  placeholder={bioUnit === 'cm' ? '27.5' : '275'}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                {bio.hcGaDays !== null && (
                  <div className="mt-0.5 text-[10px] font-mono-tabular text-teal-700">
                    {formatGaDays(bio.hcGaDays)}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="preg-ac" className="block text-xs font-medium text-slate-600 mb-1">
                  AC ({bioUnit})
                </label>
                <input
                  id="preg-ac"
                  type="number"
                  step="0.1"
                  value={pregnancy.acMm}
                  onChange={(e) => onChangePregnancy({ acMm: e.target.value })}
                  placeholder={bioUnit === 'cm' ? '25.8' : '258'}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                {bio.acGaDays !== null && (
                  <div className="mt-0.5 text-[10px] font-mono-tabular text-teal-700">
                    {formatGaDays(bio.acGaDays)}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="preg-fl" className="block text-xs font-medium text-slate-600 mb-1">
                  FL ({bioUnit})
                </label>
                <input
                  id="preg-fl"
                  type="number"
                  step="0.1"
                  value={pregnancy.flMm}
                  onChange={(e) => onChangePregnancy({ flMm: e.target.value })}
                  placeholder={bioUnit === 'cm' ? '5.8' : '58'}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                {bio.flGaDays !== null && (
                  <div className="mt-0.5 text-[10px] font-mono-tabular text-teal-700">
                    {formatGaDays(bio.flGaDays)}
                  </div>
                )}
              </div>
            </div>

            {/* Row 2: Presentation, FHR, Movements, Placenta Site, Grade */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div>
                <label htmlFor="preg-presentation" className="block text-xs font-medium text-slate-600 mb-1">
                  Presentation
                </label>
                <select
                  id="preg-presentation"
                  value={pregnancy.presentation}
                  onChange={(e) => onChangePregnancy({ presentation: e.target.value })}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  {PRESENTATION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="preg-fhr" className="text-xs font-medium text-slate-600">
                    FHR (bpm)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const nextAbsent = !isCardiacAbsent;
                      onChangePregnancy({
                        cardiacActivity: nextAbsent ? 'Absent' : 'Present',
                        fhrBpm: nextAbsent ? '' : pregnancy.fhrBpm,
                        fetalMovements: nextAbsent ? 'Absent' : 'Present / Active',
                      });
                    }}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                      isCardiacAbsent
                        ? 'bg-red-100 text-red-800'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                    title="Toggle fetal cardiac activity Present / Absent"
                  >
                    {isCardiacAbsent ? 'Absent' : 'Present'}
                  </button>
                </div>
                <input
                  id="preg-fhr"
                  type="number"
                  disabled={isCardiacAbsent}
                  value={isCardiacAbsent ? '' : pregnancy.fhrBpm}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.trim() === '0') {
                      onChangePregnancy({
                        cardiacActivity: 'Absent',
                        fhrBpm: '',
                        fetalMovements: 'Absent',
                      });
                      return;
                    }
                    onChangePregnancy({ fhrBpm: val });
                  }}
                  placeholder={isCardiacAbsent ? 'Absent' : '146'}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-teal-600 focus:outline-none"
                />
                {!isCardiacAbsent && (
                  <div
                    className="mt-1 grid grid-cols-2 rounded bg-slate-100 p-0.5 text-[10px] font-semibold"
                    role="group"
                    aria-label="FHR rhythm"
                  >
                    {(['Regular', 'Irregular'] as const).map((rhythm) => {
                      const active = (pregnancy.fhrRhythm || 'Regular') === rhythm;
                      return (
                        <button
                          key={rhythm}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onChangePregnancy({ fhrRhythm: rhythm })}
                          className={`rounded px-1 py-0.5 leading-tight cursor-pointer transition-colors ${
                            active
                              ? rhythm === 'Irregular'
                                ? 'bg-amber-600 text-white'
                                : 'bg-teal-700 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {rhythm}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div>
                <label htmlFor="preg-movements" className="block text-xs font-medium text-slate-600 mb-1">
                  Fetal Movements
                </label>
                <select
                  id="preg-movements"
                  value={pregnancy.fetalMovements || 'Present / Active'}
                  onChange={(e) => onChangePregnancy({ fetalMovements: e.target.value })}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  <option value="Present / Active">Present / Active</option>
                  <option value="Reduced">Reduced</option>
                  <option value="Absent">Absent</option>
                </select>
              </div>
              <div>
                <label htmlFor="preg-placenta" className="block text-xs font-medium text-slate-600 mb-1">
                  Placenta Position
                </label>
                <select
                  id="preg-placenta"
                  value={pregnancy.placentaSite}
                  onChange={(e) => onChangePregnancy({ placentaSite: e.target.value })}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  {PLACENTA_SITES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="preg-grade" className="block text-xs font-medium text-slate-600 mb-1">
                  Maturity
                </label>
                <select
                  id="preg-grade"
                  value={pregnancy.placentaGrade || ''}
                  onChange={(e) => onChangePregnancy({ placentaGrade: e.target.value })}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  <option value="">Not specified</option>
                  <option value="Grade 0">Grade 0</option>
                  <option value="Grade I">Grade I</option>
                  <option value="Grade II">Grade II</option>
                  <option value="Grade III">Grade III</option>
                </select>
              </div>
            </div>

            {/* Row 3: Lower Edge, Liquor, AFI, SDP, Cervix */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="col-span-2 sm:col-span-2">
                <label htmlFor="preg-edge" className="block text-xs font-medium text-slate-600 mb-1">
                  Placenta Lower Edge
                </label>
                <select
                  id="preg-edge"
                  value={pregnancy.placentaLowerEdge || ''}
                  onChange={(e) => onChangePregnancy({ placentaLowerEdge: e.target.value })}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  <option value="">Not specified</option>
                  {PLACENTA_EDGES.map((e) => (
                    <option key={e} value={e}>
                      {e}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1 gap-1">
                  <label htmlFor="preg-afi" className="text-xs font-medium text-slate-600 truncate">
                    AFI ({liqUnit})
                  </label>
                  <div
                    className="inline-flex rounded bg-slate-100 p-0.5 text-[10px] font-semibold"
                    role="group"
                    aria-label="Liquor unit"
                  >
                    {(['cm', 'mm'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        aria-pressed={liqUnit === u}
                        data-testid={`liquor-unit-${u}`}
                        onClick={() => onChangePregnancy({ liquorUnit: u })}
                        className={`rounded px-1 py-0.5 leading-none cursor-pointer ${
                          liqUnit === u
                            ? 'bg-teal-700 text-white'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  id="preg-afi"
                  type="number"
                  step="0.1"
                  value={pregnancy.afiCm}
                  onChange={(e) => onChangePregnancy({ afiCm: e.target.value })}
                  placeholder={liqUnit === 'mm' ? '125' : '12.5'}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="preg-sdp" className="block text-xs font-medium text-slate-600 mb-1">
                  SDP ({liqUnit})
                </label>
                <input
                  id="preg-sdp"
                  type="number"
                  step="0.1"
                  value={pregnancy.sdpCm}
                  onChange={(e) => onChangePregnancy({ sdpCm: e.target.value })}
                  placeholder={liqUnit === 'mm' ? '42' : '4.2'}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1 gap-1">
                  <label htmlFor="preg-cx" className="text-xs font-medium text-slate-600 truncate">
                    Cervix ({cxUnit})
                  </label>
                  <div
                    className="inline-flex rounded bg-slate-100 p-0.5 text-[10px] font-semibold"
                    role="group"
                    aria-label="Cervix unit"
                  >
                    {(['cm', 'mm'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        aria-pressed={cxUnit === u}
                        data-testid={`cervix-unit-${u}`}
                        onClick={() => onChangePregnancy({ cervixUnit: u })}
                        className={`rounded px-1 py-0.5 leading-none cursor-pointer ${
                          cxUnit === u
                            ? 'bg-teal-700 text-white'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  id="preg-cx"
                  type="number"
                  step="0.1"
                  value={pregnancy.cervixLengthCm}
                  onChange={(e) => onChangePregnancy({ cervixLengthCm: e.target.value })}
                  placeholder={cxUnit === 'mm' ? '35' : '3.5'}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            {(() => {
              const rawAfi = parseFloat(pregnancy.afiCm);
              if (Number.isNaN(rawAfi) || rawAfi <= 0) return null;
              const afiCmVal = liqUnit === 'mm' ? rawAfi / 10 : rawAfi;

              if (afiCmVal >= 5 && afiCmVal < 8) {
                return (
                  <div
                    data-testid="afi-suggestion-banner"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-900"
                  >
                    <span>
                      AFI <strong>{afiCmVal.toFixed(1)} cm</strong> is borderline low (5.0–7.9 cm) — correlate clinically.
                    </span>
                  </div>
                );
              }

              const suggested =
                afiCmVal < 5
                  ? {
                      type: 'oligo' as const,
                      grade: (afiCmVal < 2 ? 'Severe' : 'Moderate') as 'Severe' | 'Moderate',
                      title: 'Oligohydramnios (< 5 cm)',
                    }
                  : afiCmVal > 24
                    ? {
                        type: 'poly' as const,
                        grade: (afiCmVal >= 35 ? 'Severe' : afiCmVal >= 30 ? 'Moderate' : 'Mild') as
                          | 'Mild'
                          | 'Moderate'
                          | 'Severe',
                        title: 'Polyhydramnios (> 24 cm)',
                      }
                    : null;

              if (!suggested) return null;

              const isAlreadyApplied =
                (suggested.type === 'oligo' && Boolean(liquorStatus?.isOligo)) ||
                (suggested.type === 'poly' && Boolean(liquorStatus?.isPoly));

              return (
                <div
                  data-testid="afi-suggestion-banner"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-teal-200 bg-teal-50/80 px-2.5 py-1.5 text-[11px] text-teal-950"
                >
                  <span>
                    AFI <strong>{afiCmVal.toFixed(1)} cm</strong> suggests{' '}
                    <strong>{suggested.title}</strong> ({suggested.grade})
                    {isAlreadyApplied ? ' — applied (editable below)' : ''}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {!isAlreadyApplied && onApplyAfiSuggestion && (
                      <button
                        type="button"
                        data-testid="apply-afi-suggestion-btn"
                        onClick={() => onApplyAfiSuggestion(suggested.type, suggested.grade)}
                        className="rounded bg-teal-700 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-teal-800 cursor-pointer"
                      >
                        Apply {suggested.type === 'oligo' ? 'Oligohydramnios' : 'Polyhydramnios'}
                      </button>
                    )}
                    {isAlreadyApplied && onResetLiquorNormal && (
                      <button
                        type="button"
                        data-testid="reset-afi-suggestion-btn"
                        onClick={onResetLiquorNormal}
                        className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Keep Liquor Normal
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </>
        )}

        {/* 2nd/3rd Trimester TWIN Pregnancy Side-by-Side Inputs */}
        {isTwin && twinBio && (
          <div className="space-y-2.5">
            {/* Shared Maternal / Chorionicity Row */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="preg-lmp-twin" className="block text-xs font-medium text-slate-600 mb-1">
                  LMP Date (optional)
                </label>
                <input
                  id="preg-lmp-twin"
                  type="date"
                  value={pregnancy.lmp}
                  onChange={(e) => onChangePregnancy({ lmp: e.target.value })}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="twin-chorionicity" className="block text-xs font-medium text-slate-600 mb-1">
                  Chorionicity
                </label>
                <select
                  id="twin-chorionicity"
                  value={pregnancy.twinChorionicity || 'DCDA'}
                  onChange={(e) => onChangePregnancy({ twinChorionicity: e.target.value })}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-semibold text-teal-800 focus:border-teal-600 focus:outline-none"
                >
                  <option value="DCDA">DCDA</option>
                  <option value="MCDA">MCDA</option>
                  <option value="MCMA">MCMA</option>
                  <option value="Not determined">Not determined</option>
                </select>
              </div>
              <div>
                <label htmlFor="twin-placenta" className="block text-xs font-medium text-slate-600 mb-1">
                  Placenta
                </label>
                <select
                  id="twin-placenta"
                  value={pregnancy.placentaSite}
                  onChange={(e) => onChangePregnancy({ placentaSite: e.target.value })}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  {PLACENTA_SITES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="twin-grade" className="block text-xs font-medium text-slate-600 mb-1">
                  Maturity
                </label>
                <select
                  id="twin-grade"
                  value={pregnancy.placentaGrade || ''}
                  onChange={(e) => onChangePregnancy({ placentaGrade: e.target.value })}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  <option value="">Not specified</option>
                  <option value="Grade 0">Grade 0</option>
                  <option value="Grade I">Grade I</option>
                  <option value="Grade II">Grade II</option>
                  <option value="Grade III">Grade III</option>
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1 gap-1">
                  <label htmlFor="twin-cx" className="text-xs font-medium text-slate-600 truncate">
                    Cervix ({cxUnit})
                  </label>
                  <div
                    className="inline-flex rounded bg-slate-100 p-0.5 text-[10px] font-semibold"
                    role="group"
                    aria-label="Cervix unit"
                  >
                    {(['cm', 'mm'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        aria-pressed={cxUnit === u}
                        data-testid={`cervix-unit-${u}`}
                        onClick={() => onChangePregnancy({ cervixUnit: u })}
                        className={`rounded px-1 py-0.5 leading-none cursor-pointer ${
                          cxUnit === u
                            ? 'bg-teal-700 text-white'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  id="twin-cx"
                  type="number"
                  step="0.1"
                  value={pregnancy.cervixLengthCm}
                  onChange={(e) => onChangePregnancy({ cervixLengthCm: e.target.value })}
                  placeholder={cxUnit === 'mm' ? '34' : '3.4'}
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Side-by-Side Twin A & Twin B Biometry Columns */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Twin A */}
              <div className="rounded-md border border-teal-200 bg-teal-50/30 p-2.5 space-y-2">
                <div className="flex items-center justify-between border-b border-teal-100 pb-1.5">
                  <span className="text-xs font-bold text-teal-900">Twin A</span>
                  <span className="text-[11px] font-mono-tabular font-semibold text-teal-800">
                    {twinBio.twinA.finalGaFormatted}
                    {twinBio.twinA.efwFormatted ? ` · ${twinBio.twinA.efwFormatted}` : ''}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  <div>
                    <label htmlFor="twinA-bpd" className="block text-[11px] text-slate-600 mb-0.5">BPD</label>
                    <input
                      id="twinA-bpd"
                      type="number"
                      step="0.1"
                      value={pregnancy.bpdMm}
                      onChange={(e) => onChangePregnancy({ bpdMm: e.target.value })}
                      placeholder={bioUnit}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label htmlFor="twinA-hc" className="block text-[11px] text-slate-600 mb-0.5">HC</label>
                    <input
                      id="twinA-hc"
                      type="number"
                      step="0.1"
                      value={pregnancy.hcMm}
                      onChange={(e) => onChangePregnancy({ hcMm: e.target.value })}
                      placeholder={bioUnit}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label htmlFor="twinA-ac" className="block text-[11px] text-slate-600 mb-0.5">AC</label>
                    <input
                      id="twinA-ac"
                      type="number"
                      step="0.1"
                      value={pregnancy.acMm}
                      onChange={(e) => onChangePregnancy({ acMm: e.target.value })}
                      placeholder={bioUnit}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label htmlFor="twinA-fl" className="block text-[11px] text-slate-600 mb-0.5">FL</label>
                    <input
                      id="twinA-fl"
                      type="number"
                      step="0.1"
                      value={pregnancy.flMm}
                      onChange={(e) => onChangePregnancy({ flMm: e.target.value })}
                      placeholder={bioUnit}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <label htmlFor="twinA-pres" className="block text-[11px] text-slate-600 mb-0.5">Presentation</label>
                    <select
                      id="twinA-pres"
                      value={pregnancy.presentation}
                      onChange={(e) => onChangePregnancy({ presentation: e.target.value })}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1 text-xs"
                    >
                      {PRESENTATION_OPTIONS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-0.5">
                      <label htmlFor="twinA-fhr" className="text-[11px] text-slate-600">FHR (bpm)</label>
                      <button
                        type="button"
                        onClick={() => {
                          const nextAbsent = !(isCardiacAbsent || pregnancy.fhrBpm.trim() === '0');
                          onChangePregnancy({
                            fhrBpm: nextAbsent ? '0' : '',
                            ...(nextAbsent &&
                            (pregnancy.twinB.cardiacActivity === 'Absent' ||
                              pregnancy.twinB.fhrBpm.trim() === '0')
                              ? { cardiacActivity: 'Absent' }
                              : { cardiacActivity: 'Present' }),
                          });
                        }}
                        className={`rounded px-1 text-[9.5px] font-semibold cursor-pointer ${
                          isCardiacAbsent || pregnancy.fhrBpm.trim() === '0'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {isCardiacAbsent || pregnancy.fhrBpm.trim() === '0' ? 'Absent' : 'Present'}
                      </button>
                    </div>
                    <input
                      id="twinA-fhr"
                      type="number"
                      disabled={isCardiacAbsent || pregnancy.fhrBpm.trim() === '0'}
                      value={isCardiacAbsent || pregnancy.fhrBpm.trim() === '0' ? '' : pregnancy.fhrBpm}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.trim() === '0') {
                          const twinBAlsoAbsent =
                            pregnancy.twinB.cardiacActivity === 'Absent' ||
                            pregnancy.twinB.fhrBpm.trim() === '0';
                          onChangePregnancy({
                            fhrBpm: '0',
                            ...(twinBAlsoAbsent ? { cardiacActivity: 'Absent' } : {}),
                          });
                          return;
                        }
                        onChangePregnancy({ fhrBpm: val });
                      }}
                      placeholder={isCardiacAbsent || pregnancy.fhrBpm.trim() === '0' ? 'Absent' : '146'}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular disabled:bg-slate-100 disabled:text-slate-400"
                    />
                    {!(isCardiacAbsent || pregnancy.fhrBpm.trim() === '0') && (
                      <div
                        className="mt-1 grid grid-cols-2 rounded bg-slate-100 p-0.5 text-[9.5px] font-semibold"
                        role="group"
                        aria-label="Twin A FHR rhythm"
                      >
                        {(['Regular', 'Irregular'] as const).map((rhythm) => {
                          const active = (pregnancy.fhrRhythm || 'Regular') === rhythm;
                          return (
                            <button
                              key={rhythm}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onChangePregnancy({ fhrRhythm: rhythm })}
                              className={`rounded px-0.5 py-0.5 leading-tight cursor-pointer transition-colors ${
                                active
                                  ? rhythm === 'Irregular'
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-teal-700 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {rhythm}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-0.5">
                      <label htmlFor="twinA-sdp" className="text-[11px] text-slate-600">
                        SDP ({liqUnit})
                      </label>
                      <div
                        className="inline-flex rounded bg-slate-100 p-0.5 text-[9.5px] font-semibold"
                        role="group"
                        aria-label="Liquor unit"
                      >
                        {(['cm', 'mm'] as const).map((u) => (
                          <button
                            key={u}
                            type="button"
                            aria-pressed={liqUnit === u}
                            onClick={() => onChangePregnancy({ liquorUnit: u })}
                            className={`rounded px-1 leading-tight cursor-pointer ${
                              liqUnit === u
                                ? 'bg-teal-700 text-white'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            {u}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      id="twinA-sdp"
                      type="number"
                      step="0.1"
                      value={pregnancy.sdpCm}
                      onChange={(e) => onChangePregnancy({ sdpCm: e.target.value })}
                      placeholder={liqUnit === 'mm' ? '45' : '4.5'}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular"
                    />
                  </div>
                </div>
              </div>

              {/* Twin B */}
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5 space-y-2">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                  <span className="text-xs font-bold text-slate-900">Twin B</span>
                  <span className="text-[11px] font-mono-tabular font-semibold text-slate-700">
                    {twinBio.twinB.finalGaFormatted}
                    {twinBio.twinB.efwFormatted ? ` · ${twinBio.twinB.efwFormatted}` : ''}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  <div>
                    <label htmlFor="twinB-bpd" className="block text-[11px] text-slate-600 mb-0.5">BPD</label>
                    <input
                      id="twinB-bpd"
                      type="number"
                      step="0.1"
                      value={pregnancy.twinB.bpdMm}
                      onChange={(e) => updateTwinB({ bpdMm: e.target.value })}
                      placeholder={bioUnit}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label htmlFor="twinB-hc" className="block text-[11px] text-slate-600 mb-0.5">HC</label>
                    <input
                      id="twinB-hc"
                      type="number"
                      step="0.1"
                      value={pregnancy.twinB.hcMm}
                      onChange={(e) => updateTwinB({ hcMm: e.target.value })}
                      placeholder={bioUnit}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label htmlFor="twinB-ac" className="block text-[11px] text-slate-600 mb-0.5">AC</label>
                    <input
                      id="twinB-ac"
                      type="number"
                      step="0.1"
                      value={pregnancy.twinB.acMm}
                      onChange={(e) => updateTwinB({ acMm: e.target.value })}
                      placeholder={bioUnit}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label htmlFor="twinB-fl" className="block text-[11px] text-slate-600 mb-0.5">FL</label>
                    <input
                      id="twinB-fl"
                      type="number"
                      step="0.1"
                      value={pregnancy.twinB.flMm}
                      onChange={(e) => updateTwinB({ flMm: e.target.value })}
                      placeholder={bioUnit}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <label htmlFor="twinB-pres" className="block text-[11px] text-slate-600 mb-0.5">Presentation</label>
                    <select
                      id="twinB-pres"
                      value={pregnancy.twinB.presentation}
                      onChange={(e) => updateTwinB({ presentation: e.target.value })}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1 text-xs"
                    >
                      {PRESENTATION_OPTIONS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-0.5">
                      <label htmlFor="twinB-fhr" className="text-[11px] text-slate-600">FHR (bpm)</label>
                      <button
                        type="button"
                        onClick={() => {
                          const curAbsent =
                            isCardiacAbsent ||
                            pregnancy.twinB.cardiacActivity === 'Absent' ||
                            pregnancy.twinB.fhrBpm.trim() === '0';
                          if (curAbsent) {
                            onChangePregnancy({
                              cardiacActivity: 'Present',
                              twinB: { ...pregnancy.twinB, cardiacActivity: 'Present', fhrBpm: '' },
                            });
                          } else {
                            updateTwinB({ cardiacActivity: 'Absent', fhrBpm: '' });
                          }
                        }}
                        className={`rounded px-1 text-[9.5px] font-semibold cursor-pointer ${
                          isCardiacAbsent ||
                          pregnancy.twinB.cardiacActivity === 'Absent' ||
                          pregnancy.twinB.fhrBpm.trim() === '0'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {isCardiacAbsent ||
                        pregnancy.twinB.cardiacActivity === 'Absent' ||
                        pregnancy.twinB.fhrBpm.trim() === '0'
                          ? 'Absent'
                          : 'Present'}
                      </button>
                    </div>
                    <input
                      id="twinB-fhr"
                      type="number"
                      disabled={
                        isCardiacAbsent ||
                        pregnancy.twinB.cardiacActivity === 'Absent' ||
                        pregnancy.twinB.fhrBpm.trim() === '0'
                      }
                      value={
                        isCardiacAbsent ||
                        pregnancy.twinB.cardiacActivity === 'Absent' ||
                        pregnancy.twinB.fhrBpm.trim() === '0'
                          ? ''
                          : pregnancy.twinB.fhrBpm
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.trim() === '0') {
                          const twinAAlsoAbsent =
                            pregnancy.cardiacActivity === 'Absent' ||
                            pregnancy.fhrBpm.trim() === '0';
                          onChangePregnancy({
                            ...(twinAAlsoAbsent ? { cardiacActivity: 'Absent' } : {}),
                            twinB: { ...pregnancy.twinB, cardiacActivity: 'Absent', fhrBpm: '' },
                          });
                          return;
                        }
                        updateTwinB({ cardiacActivity: 'Present', fhrBpm: val });
                      }}
                      placeholder={
                        isCardiacAbsent ||
                        pregnancy.twinB.cardiacActivity === 'Absent' ||
                        pregnancy.twinB.fhrBpm.trim() === '0'
                          ? 'Absent'
                          : '144'
                      }
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular disabled:bg-slate-100 disabled:text-slate-400"
                    />
                    {!(
                      isCardiacAbsent ||
                      pregnancy.twinB.cardiacActivity === 'Absent' ||
                      pregnancy.twinB.fhrBpm.trim() === '0'
                    ) && (
                      <div
                        className="mt-1 grid grid-cols-2 rounded bg-slate-100 p-0.5 text-[9.5px] font-semibold"
                        role="group"
                        aria-label="Twin B FHR rhythm"
                      >
                        {(['Regular', 'Irregular'] as const).map((rhythm) => {
                          const active = (pregnancy.twinB.fhrRhythm || 'Regular') === rhythm;
                          return (
                            <button
                              key={rhythm}
                              type="button"
                              aria-pressed={active}
                              onClick={() => updateTwinB({ fhrRhythm: rhythm })}
                              className={`rounded px-0.5 py-0.5 leading-tight cursor-pointer transition-colors ${
                                active
                                  ? rhythm === 'Irregular'
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-teal-700 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {rhythm}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div>
                    <label htmlFor="twinB-sdp" className="block text-[11px] text-slate-600 mb-0.5">SDP ({liqUnit})</label>
                    <input
                      id="twinB-sdp"
                      type="number"
                      step="0.1"
                      value={pregnancy.twinB.sdpCm}
                      onChange={(e) => updateTwinB({ sdpCm: e.target.value })}
                      placeholder={liqUnit === 'mm' ? '42' : '4.2'}
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-xs font-mono-tabular"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Previous Early Scan -> Expected GA Today & Growth Comparison Calculator (2nd/3rd Trimester, Hidden by Default) */}
        {!isEarly && (
          <div>
            {!prevScanExpanded ? (
              <button
                type="button"
                onClick={() => setShowPrevScan(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-indigo-300 bg-indigo-50/40 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-50 cursor-pointer"
              >
                + Previous Early USG Reference (Expected GA &amp; Growth Lag)
              </button>
            ) : (
              <div className="rounded-md border border-indigo-200/80 bg-indigo-50/40 p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-indigo-950">
                    Previous Early USG Reference (Expected GA Today &amp; Growth Lag)
                  </span>
                  <div className="flex items-center gap-2">
                    {bio.expectedGaByPrevScanFormatted && (
                      <span className="font-mono-tabular font-bold text-indigo-800">
                        Expected Today: {bio.expectedGaByPrevScanFormatted} · Assigned EDD: {bio.assignedEddByPrevScanDisplay}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowPrevScan(false);
                        onChangePregnancy({
                          prevScanDate: '',
                          prevScanGaWeeks: '',
                          prevScanGaDays: '',
                          ...(pregnancy.eddMode === 'prev_scan' ? { eddMode: 'auto' } : {}),
                        });
                      }}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Hide
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-12 gap-2 items-end">
                  <div className="col-span-3 sm:col-span-5">
                    <label htmlFor="prev-scan-date" className="block text-[11px] font-medium text-slate-600 mb-0.5">
                      Prev. Scan Date
                    </label>
                    <input
                      id="prev-scan-date"
                      type="date"
                      value={pregnancy.prevScanDate || ''}
                      onChange={(e) => onChangePregnancy({ prevScanDate: e.target.value })}
                      className="h-7.5 w-full rounded border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label htmlFor="prev-scan-wks" className="block text-[11px] font-medium text-slate-600 mb-0.5">
                      Prev. Wks
                    </label>
                    <input
                      id="prev-scan-wks"
                      type="number"
                      min={4}
                      max={40}
                      value={pregnancy.prevScanGaWeeks || ''}
                      onChange={(e) => onChangePregnancy({ prevScanGaWeeks: e.target.value })}
                      placeholder="9"
                      className="h-7.5 w-full rounded border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label htmlFor="prev-scan-days" className="block text-[11px] font-medium text-slate-600 mb-0.5">
                      Prev. Days
                    </label>
                    <input
                      id="prev-scan-days"
                      type="number"
                      min={0}
                      max={6}
                      value={pregnancy.prevScanGaDays || ''}
                      onChange={(e) => onChangePregnancy({ prevScanGaDays: e.target.value })}
                      placeholder="2"
                      className="h-7.5 w-full rounded border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-3">
                    {bio.growthLagDays !== null && Math.abs(bio.growthLagDays) >= 14 ? (
                      <div
                        className={`rounded px-2 py-1 text-[10.5px] font-semibold leading-tight ${
                          bio.growthLagDays >= 14
                            ? 'bg-rose-100 text-rose-900 ring-1 ring-rose-300'
                            : 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                        }`}
                      >
                        {bio.growthLagDays >= 14
                          ? `Lags by ${bio.growthLagDays}d (Rule out FGR)`
                          : `Ahead by ${Math.abs(bio.growthLagDays)}d (LGA?)`}
                      </div>
                    ) : bio.expectedGaByPrevScanFormatted ? (
                      <button
                        type="button"
                        onClick={() => onChangePregnancy({ eddMode: 'prev_scan' })}
                        className="h-7.5 w-full rounded bg-indigo-600 px-2 text-[11px] font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        {pregnancy.eddMode === 'prev_scan' ? 'Using Assigned EDD' : 'Use Assigned EDD'}
                      </button>
                    ) : (
                      <div className="text-[11px] text-slate-500 pb-1">Enter 1st trim. report</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Manual Override Fields */}
        {pregnancy.eddMode === 'manual' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-md border border-amber-200 bg-amber-50/60 p-2.5">
            <div>
              <label htmlFor="manual-edd" className="block text-xs font-medium text-amber-900 mb-1">
                Manual Override EDD
              </label>
              <input
                id="manual-edd"
                type="date"
                value={pregnancy.manualEdd}
                onChange={(e) => {
                  const nextEdd = e.target.value;
                  const diff = nextEdd && scanDate ? diffDaysIso(scanDate, nextEdd) : null;
                  const computedGaDays = diff !== null ? 280 - diff : null;
                  const autoGa =
                    computedGaDays !== null && computedGaDays >= 0 && computedGaDays <= 310
                      ? formatGaDays(computedGaDays)
                      : '';
                  onChangePregnancy({
                    manualEdd: nextEdd,
                    manualGa: autoGa,
                  });
                }}
                className="h-8 w-full rounded-md border border-amber-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="manual-ga" className="block text-xs font-medium text-amber-900 mb-1">
                Manual GA (auto from EDD, editable)
              </label>
              <input
                id="manual-ga"
                type="text"
                value={pregnancy.manualGa}
                onChange={(e) => onChangePregnancy({ manualGa: e.target.value })}
                placeholder="e.g. 28 wks 3 days"
                className="h-8 w-full rounded-md border border-amber-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Live Computed Obstetric Readout Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs">
          <div>
            <div className="text-slate-500">{isTwin ? 'Twin A / B GA' : 'Computed GA'}</div>
            <div
              className="mt-0.5 font-mono-tabular font-semibold text-slate-900"
              data-testid="computed-ga"
            >
              {isTwin && twinBio
                ? `${twinBio.twinA.finalGaFormatted} / ${twinBio.twinB.finalGaFormatted}`
                : bio.finalGaFormatted}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Computed EDD</div>
            <div
              className="mt-0.5 font-mono-tabular font-semibold text-teal-800"
              data-testid="computed-edd"
            >
              {isTwin && twinBio
                ? twinBio.twinA.finalEddWithMarginDisplay
                : bio.finalEddWithMarginDisplay}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Method</div>
            <div
              className="mt-0.5 font-medium text-slate-700 truncate"
              title={bio.selectedMethodLabel}
            >
              {bio.selectedMethodLabel}
            </div>
          </div>
          <div>
            <div className="text-slate-500">
              {isEarly
                ? 'LMP EDD'
                : isTwin
                  ? 'EFW Discordance'
                  : 'Est. Fetal Weight'}
            </div>
            <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
              {isEarly
                ? bio.lmpEddDisplay || '—'
                : isTwin && twinBio
                  ? twinBio.efwDiscordancePercent !== null
                    ? `${twinBio.efwDiscordancePercent}%`
                    : '—'
                  : bio.efwFormatted || '—'}
              {!isEarly && !isTwin && bio.efwPercentile !== null && (
                <span
                  className={`ml-1.5 inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    bio.efwGrowthCategory === 'sga'
                      ? 'bg-rose-100 text-rose-800 ring-1 ring-rose-300'
                      : bio.efwGrowthCategory === 'lga'
                        ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                        : 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200'
                  }`}
                >
                  {bio.efwPercentile}th pct ·{' '}
                  {bio.efwGrowthCategory === 'sga'
                    ? 'SGA (<10th)'
                    : bio.efwGrowthCategory === 'lga'
                      ? 'LGA (>90th)'
                      : 'AGA'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Optional Compact Basic Anomaly Survey Toggle (2nd/3rd Trimester) */}
        {!isEarly && (
          <div className="border-t border-slate-100 pt-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                aria-pressed={pregnancy.includeAnomalyChecklist}
                data-testid="toggle-anomaly-checklist"
                onClick={() =>
                  onChangePregnancy({
                    includeAnomalyChecklist: !pregnancy.includeAnomalyChecklist,
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  pregnancy.includeAnomalyChecklist
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-dashed border-slate-300 bg-slate-50 text-slate-700 hover:border-teal-600 hover:text-teal-800'
                }`}
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                {pregnancy.includeAnomalyChecklist
                  ? 'Basic Anomaly Survey Included'
                  : '+ Include Basic Anomaly Survey'}
              </button>

              {pregnancy.includeAnomalyChecklist && (
                <button
                  type="button"
                  onClick={() =>
                    onChangePregnancy({
                      anomalyChecklist: createDefaultAnomalyChecklist(),
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset All Normal
                </button>
              )}
            </div>

            {pregnancy.includeAnomalyChecklist && (
              <div
                data-testid="anomaly-checklist-panel"
                className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-md border border-slate-200 bg-slate-50/60 p-2.5"
              >
                {DEFAULT_ANOMALY_CHECKLIST_ITEMS.map((item) => (
                  <div key={item.key} className="flex items-center gap-2">
                    <label
                      htmlFor={`anom-${item.key}`}
                      className="w-28 shrink-0 text-xs font-medium text-slate-700"
                    >
                      {item.label}
                    </label>
                    <input
                      id={`anom-${item.key}`}
                      type="text"
                      value={pregnancy.anomalyChecklist?.[item.key] ?? 'Appears normal'}
                      onChange={(e) => updateAnomalyItem(item.key, e.target.value)}
                      className="h-7 flex-1 min-w-0 rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        </div>
      </section>
    );
  }

  return null;
};
