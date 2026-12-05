import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Copy, Minimize2, Pencil } from 'lucide-react';
import type {
  AppSettings,
  ChamberHeader,
  DoctorProfile,
  ReportDraftState,
  ReportFormat,
  ScanTemplate,
} from '../types/usg';
import {
  computeAutoCompactMetrics,
  type RenderedOrganEntry,
} from '../utils/reportEngine';
import {
  calculatePregnancyBiometry,
  calculatePvr,
  calculateTwinBiometry,
  diffDaysIso,
  formatDisplayDate,
} from '../utils/biometry';
import { DEFAULT_ANOMALY_CHECKLIST_ITEMS } from '../utils/storage';

interface A4PrintPreviewProps {
  draft: ReportDraftState;
  template: ScanTemplate;
  renderedOrgans: RenderedOrganEntry[];
  impressionText: string;
  settings: AppSettings;
  activeDoctor: DoctorProfile;
  activeHeader: ChamberHeader;
  onFormatChange: (fmt: ReportFormat) => void;
  onToggleFitToOnePage: () => void;
  onFocusOrgan?: (organId: string) => void;
  onOpenSettings?: () => void;
  onCopyReport?: () => void;
}

const A4_WIDTH_PX = 794; // 210mm @ 96dpi
const A4_HEIGHT_PX = 1123; // 297mm @ 96dpi
const MM_TO_PX = 3.7795275591;

const FORMAT_OPTIONS: Array<{ value: ReportFormat; label: string }> = [
  { value: 'bd_classic', label: 'BD Classic' },
  { value: 'rsna_structured', label: 'RSNA' },
  { value: 'compact_bullet', label: 'Compact' },
];

export const A4PrintPreview: React.FC<A4PrintPreviewProps> = ({
  draft,
  template,
  renderedOrgans,
  impressionText,
  settings,
  activeDoctor,
  activeHeader,
  onFormatChange,
  onToggleFitToOnePage,
  onFocusOrgan,
  onOpenSettings,
  onCopyReport,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const bodyMeasureRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.68);
  const [zoomMode, setZoomMode] = useState<'fit' | '90' | '100'>('fit');
  const [copied, setCopied] = useState(false);
  const [measuredBodyHeight, setMeasuredBodyHeight] = useState(0);

  const isPadMode = settings.print.mode === 'preprinted_pad';
  const padTopPx = Math.round(settings.print.padTopMarginMm * MM_TO_PX);
  const padBottomPx = Math.round(settings.print.padBottomMarginMm * MM_TO_PX);

  // Compute responsive preview zoom so the 794px A4 sheet always fits cleanly inside the right panel
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const updateScale = () => {
      const availableW = Math.max(280, el.clientWidth - 28);
      const nextScale = Math.min(0.95, availableW / A4_WIDTH_PX);
      setScale(Number(nextScale.toFixed(3)));
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Measure natural body height (at unscaled reference) to drive Auto-Compact & Overflow warning
  useLayoutEffect(() => {
    const node = bodyMeasureRef.current;
    if (!node) return;
    setMeasuredBodyHeight(node.scrollHeight);
  }, [
    draft,
    template,
    renderedOrgans,
    impressionText,
    settings.print.mode,
    settings.print.padTopMarginMm,
    settings.print.padBottomMarginMm,
    settings.print.fitToOnePage,
    settings.print.autoCompact,
    settings.showPerParameterEdd,
  ]);

  // Estimate available vertical space inside 297mm A4 sheet
  const reservedVerticalPx = useMemo(() => {
    const topSpace = isPadMode ? padTopPx : 114;
    const bottomSpace = isPadMode ? padBottomPx + 96 : 124;
    return topSpace + bottomSpace + 24;
  }, [isPadMode, padTopPx, padBottomPx]);

  const availableBodyHeightPx = Math.max(360, A4_HEIGHT_PX - reservedVerticalPx);

  // Use a stable uncompacted height estimate (RSNA has extra vertical density)
  const effectiveNaturalHeight = useMemo(() => {
    if (measuredBodyHeight <= 0) return 0;
    return measuredBodyHeight;
  }, [measuredBodyHeight]);

  const compactMetrics = useMemo(() => {
    return computeAutoCompactMetrics(
      effectiveNaturalHeight,
      availableBodyHeightPx,
      settings.print.autoCompact,
      settings.print.fitToOnePage
    );
  }, [
    effectiveNaturalHeight,
    availableBodyHeightPx,
    settings.print.autoCompact,
    settings.print.fitToOnePage,
  ]);

  const hasKubFoley =
    draft.organs.kub_bladder?.status === 'abnormal' &&
    draft.organs.kub_bladder.selectedPresets.some((p) => p.presetId === 'kub_foley');

  const pvrResult = useMemo(
    () => (template.kind === 'kub' && !hasKubFoley ? calculatePvr(draft.kubPvr) : null),
    [template.kind, hasKubFoley, draft.kubPvr]
  );

  const isEarlyObs =
    template.kind === 'early_pregnancy' || template.kind === 'whole_abdomen_early_pregnancy';
  const isSecondThirdObs =
    template.kind === 'pregnancy_profile' || template.kind === 'whole_abdomen_pregnancy';

  const pregResult = useMemo(
    () =>
      isEarlyObs || isSecondThirdObs
        ? calculatePregnancyBiometry(
            draft.pregnancy,
            draft.patient.date,
            isEarlyObs
          )
        : null,
    [isEarlyObs, isSecondThirdObs, draft.pregnancy, draft.patient.date]
  );

  const twinResult = useMemo(
    () =>
      isSecondThirdObs && draft.pregnancy.isTwin
        ? calculateTwinBiometry(draft.pregnancy, draft.patient.date)
        : null,
    [isSecondThirdObs, draft.pregnancy, draft.patient.date]
  );

  const isCardiacAbsent = useMemo(() => {
    if (draft.pregnancy.cardiacActivity === 'Absent') return true;
    const ppFetus = draft.organs.pp_fetus;
    if (
      ppFetus?.status === 'abnormal' &&
      ppFetus.selectedPresets.some((p) => p.presetId === 'pp_iud')
    ) {
      return true;
    }
    const nonViableEpIds = [
      'ep_missed',
      'ep_blighted',
      'ep_rpoc',
      'ep_complete_abortion',
      'ep_inevitable_abortion',
      'ep_ectopic',
      'ep_molar',
      'ep_pul',
    ];
    for (const orgId of ['ep_gsac', 'ep_abortion'] as const) {
      const st = draft.organs[orgId];
      if (
        st?.status === 'abnormal' &&
        st.selectedPresets.some((p) => nonViableEpIds.includes(p.presetId))
      ) {
        return true;
      }
    }
    return false;
  }, [draft.pregnancy.cardiacActivity, draft.organs.pp_fetus, draft.organs.ep_gsac, draft.organs.ep_abortion]);

  const twinACardiacAbsent =
    isCardiacAbsent || draft.pregnancy.fhrBpm?.trim() === '0';
  const twinBCardiacAbsent =
    isCardiacAbsent ||
    draft.pregnancy.twinB?.cardiacActivity === 'Absent' ||
    draft.pregnancy.twinB?.fhrBpm?.trim() === '0';
  const isFetalDemise = isCardiacAbsent || (Boolean(twinResult) && twinACardiacAbsent && twinBCardiacAbsent);

  const postpartumSummary = useMemo(() => {
    if (template.kind !== 'postpartum') return null;
    const computedDays =
      draft.postpartum.deliveryDate && draft.patient.date
        ? diffDaysIso(draft.postpartum.deliveryDate, draft.patient.date)
        : null;
    const dayStr =
      draft.postpartum.postpartumDays.trim() ||
      (computedDays !== null && computedDays >= 0 ? String(computedDays) : '');
    return {
      mode: draft.postpartum.deliveryMode,
      deliveryDateDisplay: draft.postpartum.deliveryDate
        ? formatDisplayDate(draft.postpartum.deliveryDate)
        : null,
      dayStr: dayStr || null,
    };
  }, [template.kind, draft.postpartum, draft.patient.date]);

  const combinedAdvice = useMemo(() => {
    const items = [...draft.adviceList];
    if (draft.customAdvice.trim()) items.push(draft.customAdvice.trim());
    return items;
  }, [draft.adviceList, draft.customAdvice]);

  const impressionLines = impressionText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const isPvrAbnormal = Boolean(
    pvrResult &&
      pvrResult.hasValues &&
      pvrResult.category !== 'none' &&
      pvrResult.category !== 'normal'
  );

  const hasAbnormalFindings =
    renderedOrgans.some((entry) => entry.isAbnormal) || isPvrAbnormal;

  const showPhone = Boolean(settings.showPhoneField);
  const showParamEdd = Boolean(settings.showPerParameterEdd);
  const hasLmp = Boolean(draft.pregnancy.lmp?.trim());
  const bioUnit = draft.pregnancy.biometryUnit === 'cm' ? 'cm' : 'mm';
  const liqUnit = draft.pregnancy.liquorUnit === 'mm' ? 'mm' : 'cm';
  const cxUnit = draft.pregnancy.cervixUnit === 'mm' ? 'mm' : 'cm';
  const cxVal = draft.pregnancy.cervixLengthCm?.trim() || draft.pregnancy.cervixLengthMm?.trim() || '';

  const effectiveScale = zoomMode === 'fit' ? scale : zoomMode === '90' ? 0.9 : 1;
  const isDemoHeader = !isPadMode && activeHeader.name.toUpperCase().includes('MEDINOVA');

  return (
    <div className="print-pane preview-desk flex h-full flex-col bg-slate-200/85">
      {/* Clean Preview Toolbar (screen only) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-300/70 bg-slate-900 px-3.5 py-2 text-xs text-slate-200">
        <div className="flex items-center gap-2 min-w-0">
          {/* Segmented Report Format Switcher */}
          <div
            className="inline-flex items-center rounded-lg bg-white/10 p-0.5 ring-1 ring-white/15 shrink-0"
            role="radiogroup"
            aria-label="Report Print Format"
          >
            {FORMAT_OPTIONS.map((opt) => {
              const active = draft.format === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onFormatChange(opt.value)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Zoom Mode */}
          <div className="hidden sm:inline-flex items-center rounded-lg bg-white/10 p-0.5 ring-1 ring-white/10 text-[10px] font-semibold">
            {(['fit', '90', '100'] as const).map((zm) => (
              <button
                key={zm}
                type="button"
                onClick={() => setZoomMode(zm)}
                className={`rounded px-1.5 py-0.5 uppercase cursor-pointer transition-colors ${
                  zoomMode === zm ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {zm === 'fit' ? 'Fit' : `${zm}%`}
              </button>
            ))}
          </div>

          {isDemoHeader && onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              title="Customize your clinic header and doctor signature in Settings"
              className="hidden xl:inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              <Pencil className="h-2.5 w-2.5" />
              Edit Clinic Header
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Overflow Warning or Fit Status */}
          {compactMetrics.isOverflowing ? (
            <span
              data-testid="a4-overflow-warning"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-300 whitespace-nowrap"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Exceeds 1 Page (+{compactMetrics.overflowPx}px)
            </span>
          ) : (
            <span
              data-testid="a4-fit-status"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 font-mono-tabular whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              1 Page Fit ({compactMetrics.fontSizePt}pt)
            </span>
          )}

          {onCopyReport && (
            <button
              type="button"
              onClick={() => {
                onCopyReport();
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              }}
              title="Copy plain report text (for WhatsApp / EMR)"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2 text-[11px] font-semibold text-slate-200 hover:bg-white/20 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-300" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span className="hidden sm:inline">Copy</span>
                </>
              )}
            </button>
          )}

          {/* Fit to 1 Page Toggle */}
          <button
            type="button"
            aria-pressed={settings.print.fitToOnePage}
            onClick={onToggleFitToOnePage}
            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              settings.print.fitToOnePage
                ? 'border-emerald-400/50 bg-emerald-500/25 text-emerald-200 shadow-xs'
                : 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white'
            }`}
          >
            <Minimize2 className="h-3 w-3 shrink-0" />
            1 Page Fit
          </button>
        </div>
      </div>

      {/* Scrollable Architectural Desk Viewport containing scaled crisp white A4 Paper */}
      <div
        ref={viewportRef}
        className="print-viewport clinical-scroll flex-1 overflow-auto p-4 flex justify-center items-start"
      >
        <div
          className="a4-scale-wrapper shrink-0"
          style={{
            width: `${Math.round(A4_WIDTH_PX * effectiveScale)}px`,
            height: `${Math.round(A4_HEIGHT_PX * effectiveScale)}px`,
          }}
        >
          <article
            data-testid="a4-print-sheet"
            aria-label="A4 Ultrasound Report Preview"
            className="a4-sheet shadow-[0_18px_45px_-12px_rgba(15,23,42,0.32)] ring-1 ring-slate-900/10 print:shadow-none print:ring-0 flex flex-col justify-between bg-white text-slate-950"
            style={
              {
                '--preview-scale': effectiveScale,
                paddingLeft: '14mm',
                paddingRight: '14mm',
                paddingTop: isPadMode ? `${settings.print.padTopMarginMm}mm` : '10mm',
                paddingBottom: isPadMode ? `${settings.print.padBottomMarginMm}mm` : '10mm',
              } as React.CSSProperties
            }
          >
            {/* Visual Margin Guide in Pre-Printed Pad Mode (screen only) */}
            {isPadMode && settings.print.padTopMarginMm > 0 && (
              <div
                className="no-print pointer-events-none absolute inset-x-0 top-0 flex items-center justify-center border-b border-dashed border-amber-400/80 bg-amber-50/40 text-[10px] font-medium text-amber-700"
                style={{ height: `${settings.print.padTopMarginMm}mm` }}
              >
                Pre-Printed Letterhead Zone ({settings.print.padTopMarginMm} mm)
              </div>
            )}

            {/* Main Upper + Content Container */}
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Blank A4 Clinic / Chamber Header */}
              {!isPadMode && (
                <header className="flex items-center justify-between gap-4 border-b-2 border-slate-900 pb-2.5 mb-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    {activeHeader.logoDataUrl && (
                      <img
                        src={activeHeader.logoDataUrl}
                        alt={`${activeHeader.name} logo`}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 object-contain shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <h1 className="font-display text-[15pt] font-extrabold tracking-tight text-slate-950 leading-tight">
                        {activeHeader.name || 'DIAGNOSTIC & IMAGING CENTER'}
                      </h1>
                      {activeHeader.subtitle && (
                        <p className="text-[9pt] font-semibold text-teal-800 mt-0.5">
                          {activeHeader.subtitle}
                        </p>
                      )}
                      <p className="text-[8pt] text-slate-600 mt-0.5">
                        {activeHeader.address}
                        {activeHeader.phone ? ` · ${activeHeader.phone}` : ''}
                      </p>
                    </div>
                  </div>
                </header>
              )}

              {/* Measurable Report Body */}
              <div
                ref={bodyMeasureRef}
                style={{
                  fontSize: `${compactMetrics.fontSizePt}pt`,
                  lineHeight: compactMetrics.lineHeight,
                }}
              >
                {/* Patient Demographics Table */}
                <div className="rounded border border-slate-400 px-3 py-1.5 mb-2.5 text-[9pt] leading-snug">
                  <div className="grid grid-cols-12 gap-x-3 gap-y-1">
                    <div className="col-span-6 flex gap-1.5">
                      <span className="font-semibold text-slate-700 shrink-0">Patient Name:</span>
                      <span className="font-bold text-slate-950 truncate">
                        {draft.patient.name.trim() || '—'}
                      </span>
                    </div>
                    <div className="col-span-3 flex gap-1.5">
                      <span className="font-semibold text-slate-700 shrink-0">Age / Sex:</span>
                      <span className="font-medium text-slate-950 tabular-nums">
                        {draft.patient.age ? `${draft.patient.age} ${draft.patient.ageUnit}` : '—'} / {draft.patient.sex}
                      </span>
                    </div>
                    <div className="col-span-3 flex gap-1.5 justify-end">
                      <span className="font-semibold text-slate-700 shrink-0">Date:</span>
                      <span className="font-mono-tabular font-medium text-slate-950">
                        {formatDisplayDate(draft.patient.date)}
                      </span>
                    </div>

                    <div className={`${showPhone ? 'col-span-6' : 'col-span-9'} flex gap-1.5`}>
                      <span className="font-semibold text-slate-700 shrink-0">Referred By:</span>
                      <span className="text-slate-900 truncate">
                        {draft.patient.referredBy.trim() || 'Self'}
                      </span>
                    </div>
                    {showPhone && (
                      <div className="col-span-3 flex gap-1.5">
                        <span className="font-semibold text-slate-700 shrink-0">Phone:</span>
                        <span className="font-mono-tabular text-slate-900 truncate">
                          {draft.patient.phone.trim() || '—'}
                        </span>
                      </div>
                    )}
                    <div className="col-span-3 flex gap-1.5 justify-end">
                      <span className="font-semibold text-slate-700 shrink-0">ID:</span>
                      <span className="font-mono-tabular text-slate-900">
                        {draft.patient.patientId || '—'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Scan Study Title */}
                <div className="text-center mb-2.5">
                  <h2 className="inline-block border-b border-slate-900 pb-0.5 font-display text-[11pt] font-bold tracking-wide text-slate-950 uppercase">
                    {template.kind === 'breast'
                      ? `USG of ${draft.breast.side === 'Bilateral' ? 'Bilateral Breast & Axilla' : `${draft.breast.side} & Axilla`}`
                      : template.kind === 'soft_tissue' && draft.softTissue.site.trim()
                        ? `USG of Soft Tissue / Superficial Swelling (${draft.softTissue.site.trim()})`
                        : template.name}
                  </h2>
                </div>

                {/* Breast & Axilla ACR BI-RADS Strip */}
                {template.kind === 'breast' && (
                  <div
                    data-testid="a4-breast-strip"
                    className="mb-2 rounded border border-slate-300 bg-slate-50/70 px-3 py-1 text-[8.6pt] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-semibold text-slate-700">Examination: </span>
                      <span className="font-bold text-slate-950">{draft.breast.side}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">ACR Category: </span>
                      <span className="font-bold text-slate-950">{draft.breast.birads}</span>
                    </div>
                  </div>
                )}

                {/* Soft Tissue / Superficial Swelling Site Strip */}
                {template.kind === 'soft_tissue' && draft.softTissue.site.trim() && (
                  <div
                    data-testid="a4-soft-tissue-strip"
                    className="mb-2 rounded border border-slate-300 bg-slate-50/70 px-3 py-1 text-[8.6pt] flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-semibold text-slate-700">Region / Site Examined: </span>
                      <span className="font-bold text-slate-950">{draft.softTissue.site.trim()}</span>
                    </div>
                    <span className="text-[8pt] text-slate-600">High-Frequency Linear Probe</span>
                  </div>
                )}

                {/* Postpartum Clinical Context Strip */}
                {postpartumSummary && (
                  <div className="mb-2 rounded border border-slate-300 bg-slate-50/70 px-3 py-1 text-[8.6pt] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-700">Mode of Delivery: </span>
                      <span className="font-bold text-slate-950">{postpartumSummary.mode}</span>
                    </div>
                    {postpartumSummary.deliveryDateDisplay && (
                      <div>
                        <span className="font-semibold text-slate-700">Delivery Date: </span>
                        <span className="font-mono-tabular text-slate-950">
                          {postpartumSummary.deliveryDateDisplay}
                        </span>
                      </div>
                    )}
                    {postpartumSummary.dayStr && (
                      <div>
                        <span className="font-semibold text-slate-700">Postpartum Day: </span>
                        <span className="font-mono-tabular font-bold text-slate-950">
                          Day {postpartumSummary.dayStr}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Twin Pregnancy Side-by-Side Biometry Table */}
                {twinResult && (
                  <div
                    data-testid="a4-twin-biometry"
                    className="mb-2 rounded border border-slate-300 bg-slate-50/70 px-2.5 py-1.5 text-[8.2pt]"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-200">
                      <span>
                        <span className="text-[10pt] font-semibold text-slate-700">Gestation: </span>
                        <span className="text-[10pt] font-bold text-slate-950">
                          Twin ({draft.pregnancy.twinChorionicity || 'DCDA'})
                        </span>
                      </span>
                      {hasLmp && (
                        <span>
                          <span className="text-[10pt] font-semibold text-slate-700">LMP: </span>
                          <span className="text-[10pt] font-mono-tabular font-bold text-slate-950">
                            {formatDisplayDate(draft.pregnancy.lmp)}
                          </span>
                        </span>
                      )}
                      {!isFetalDemise && (
                        <span>
                          <span className="text-[10pt] font-semibold text-slate-700">EDD: </span>
                          <span className="text-[10pt] font-mono-tabular font-bold text-slate-950">
                            {twinResult.twinA.finalEddDisplay}
                            {twinResult.twinA.eddMarginLabel && (
                              <span className="text-[8.5pt] font-semibold text-slate-700">
                                {' '}({twinResult.twinA.eddMarginLabel})
                              </span>
                            )}
                          </span>
                        </span>
                      )}
                    </div>
                    <table className="w-full border-collapse text-left font-mono-tabular text-[9pt]">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-700 font-sans">
                          <th className="py-0.5 pr-2 font-semibold w-1/4">Parameter</th>
                          <th className="py-0.5 px-2 font-bold text-slate-950 w-[37.5%]">Twin A</th>
                          <th className="py-0.5 pl-2 font-bold text-slate-950 w-[37.5%]">Twin B</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70">
                        <tr>
                          <td className="py-0.5 pr-2 font-sans text-slate-700">Pres. / FHR</td>
                          <td className="py-0.5 px-2">
                            {draft.pregnancy.presentation} ·{' '}
                            {twinACardiacAbsent
                              ? 'Absent'
                              : draft.pregnancy.fhrBpm
                                ? `${draft.pregnancy.fhrBpm} bpm (${draft.pregnancy.fhrRhythm || 'Regular'})`
                                : (draft.pregnancy.fhrRhythm || 'Regular')}
                          </td>
                          <td className="py-0.5 pl-2">
                            {draft.pregnancy.twinB.presentation} ·{' '}
                            {twinBCardiacAbsent
                              ? 'Absent'
                              : draft.pregnancy.twinB.fhrBpm
                                ? `${draft.pregnancy.twinB.fhrBpm} bpm (${draft.pregnancy.twinB.fhrRhythm || 'Regular'})`
                                : (draft.pregnancy.twinB.fhrRhythm || 'Regular')}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pr-2 font-sans text-slate-700">BPD / HC</td>
                          <td className="py-0.5 px-2">
                            {draft.pregnancy.bpdMm ? `${draft.pregnancy.bpdMm} ${bioUnit}` : '—'} /{' '}
                            {draft.pregnancy.hcMm ? `${draft.pregnancy.hcMm} ${bioUnit}` : '—'}
                          </td>
                          <td className="py-0.5 pl-2">
                            {draft.pregnancy.twinB.bpdMm ? `${draft.pregnancy.twinB.bpdMm} ${bioUnit}` : '—'} /{' '}
                            {draft.pregnancy.twinB.hcMm ? `${draft.pregnancy.twinB.hcMm} ${bioUnit}` : '—'}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pr-2 font-sans text-slate-700">AC / FL</td>
                          <td className="py-0.5 px-2">
                            {draft.pregnancy.acMm ? `${draft.pregnancy.acMm} ${bioUnit}` : '—'} /{' '}
                            {draft.pregnancy.flMm ? `${draft.pregnancy.flMm} ${bioUnit}` : '—'}
                          </td>
                          <td className="py-0.5 pl-2">
                            {draft.pregnancy.twinB.acMm ? `${draft.pregnancy.twinB.acMm} ${bioUnit}` : '—'} /{' '}
                            {draft.pregnancy.twinB.flMm ? `${draft.pregnancy.twinB.flMm} ${bioUnit}` : '—'}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pr-2 font-sans text-slate-700">USG GA / EFW</td>
                          <td className="py-0.5 px-2 font-semibold text-slate-950">
                            {twinResult.twinA.finalGaFormatted}
                            {twinResult.twinA.efwFormatted
                              ? ` · ${twinResult.twinA.efwFormatted}`
                              : ''}
                          </td>
                          <td className="py-0.5 pl-2 font-semibold text-slate-950">
                            {twinResult.twinB.finalGaFormatted}
                            {twinResult.twinB.efwFormatted
                              ? ` · ${twinResult.twinB.efwFormatted}`
                              : ''}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-0.5 pr-2 font-sans text-slate-700">Liquor</td>
                          <td className="py-0.5 px-2">
                            {draft.pregnancy.sdpCm
                              ? `SDP ${draft.pregnancy.sdpCm} ${liqUnit}`
                              : draft.pregnancy.afiCm
                                ? `AFI ${draft.pregnancy.afiCm} ${liqUnit}`
                                : 'Adequate'}
                          </td>
                          <td className="py-0.5 pl-2">
                            {draft.pregnancy.twinB.sdpCm
                              ? `SDP ${draft.pregnancy.twinB.sdpCm} ${liqUnit}`
                              : draft.pregnancy.twinB.afiCm
                                ? `AFI ${draft.pregnancy.twinB.afiCm} ${liqUnit}`
                                : 'Adequate'}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Single Pregnancy Biometry Summary Table */}
                {pregResult && !twinResult && (
                  <div className="mb-2 rounded border border-slate-300 bg-slate-50/70 px-3 py-2 text-[8.8pt]">
                    <div
                      className={`grid gap-x-2 gap-y-1 items-baseline ${
                        hasLmp
                          ? isFetalDemise
                            ? 'grid-cols-3'
                            : 'grid-cols-4'
                          : isFetalDemise
                            ? 'grid-cols-2'
                            : 'grid-cols-3'
                      }`}
                    >
                      {hasLmp && (
                        <div>
                          <span className="text-[10pt] font-semibold text-slate-700">LMP: </span>
                          <span className="text-[10pt] font-mono-tabular font-bold text-slate-950">
                            {formatDisplayDate(draft.pregnancy.lmp)}
                          </span>
                        </div>
                      )}
                      <div>
                        <span className="text-[10pt] font-semibold text-slate-700">USG GA: </span>
                        <span className="text-[10pt] font-mono-tabular font-bold text-slate-950">
                          {pregResult.finalGaFormatted}
                        </span>
                      </div>
                      {!isFetalDemise && (
                        <div>
                          <span className="text-[10pt] font-semibold text-slate-700">EDD: </span>
                          <span className="text-[10pt] font-mono-tabular font-bold text-slate-950">
                            {pregResult.finalEddDisplay}
                            {pregResult.eddMarginLabel && (
                              <span className="text-[8.5pt] font-semibold text-slate-700">
                                {' '}({pregResult.eddMarginLabel})
                              </span>
                            )}
                          </span>
                        </div>
                      )}
                      <div>
                        <span className="text-[10pt] font-semibold text-slate-700">FHR: </span>
                        <span className="text-[10pt] font-mono-tabular font-bold text-slate-950">
                          {isCardiacAbsent
                            ? 'Absent'
                            : draft.pregnancy.fhrBpm
                              ? `${draft.pregnancy.fhrBpm} bpm (${draft.pregnancy.fhrRhythm || 'Regular'})`
                              : (draft.pregnancy.fhrRhythm || 'Regular')}
                        </span>
                      </div>
                    </div>

                    {(pregResult.parameterRows.length > 0 ||
                      pregResult.efwFormatted ||
                      (isSecondThirdObs && draft.pregnancy.afiCm) ||
                      (isSecondThirdObs && draft.pregnancy.sdpCm) ||
                      (isSecondThirdObs && Boolean(cxVal))) && (
                      <div className="mt-1.5 pt-1.5 border-t border-slate-200 flex flex-wrap gap-x-3.5 gap-y-0.5 font-mono-tabular text-[9.5pt]">
                        {pregResult.parameterRows.map((row) => (
                          <span key={row.label}>
                            <strong className="font-sans text-slate-800">{row.label}:</strong>{' '}
                            {showParamEdd ? `${row.valueDisplay} (${row.gaFormatted})` : row.valueDisplay}
                          </span>
                        ))}
                        {pregResult.efwFormatted && (
                          <span>
                            <strong className="font-sans text-slate-800">EFW:</strong>{' '}
                            {pregResult.efwFormatted}
                            {pregResult.efwPercentile !== null
                              ? ` [${pregResult.efwPercentile}th pct]`
                              : ''}
                          </span>
                        )}
                        {isSecondThirdObs && pregResult.expectedGaByPrevScanFormatted && (
                          <span>
                            <strong className="font-sans text-slate-800">Expected GA (Prev. USG):</strong>{' '}
                            {pregResult.expectedGaByPrevScanFormatted}
                          </span>
                        )}
                        {isSecondThirdObs && draft.pregnancy.afiCm && (
                          <span>
                            <strong className="font-sans text-slate-800">AFI:</strong>{' '}
                            {draft.pregnancy.afiCm} {liqUnit}
                          </span>
                        )}
                        {isSecondThirdObs && draft.pregnancy.sdpCm && (
                          <span>
                            <strong className="font-sans text-slate-800">SDP:</strong>{' '}
                            {draft.pregnancy.sdpCm} {liqUnit}
                          </span>
                        )}
                        {isSecondThirdObs && cxVal && (
                          <span>
                            <strong className="font-sans text-slate-800">Cervix:</strong>{' '}
                            {cxVal} {cxUnit}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Findings Section */}
                {draft.findingsManualOverride !== null ? (
                  <div className="whitespace-pre-wrap text-slate-900 mb-3">
                    {draft.findingsManualOverride}
                  </div>
                ) : (
                  <div
                    className="mb-3"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: `${compactMetrics.rowGapPx}px`,
                    }}
                  >
                    {/* Format 1: BD Classic */}
                    {draft.format === 'bd_classic' &&
                      renderedOrgans.map((entry) => (
                        <div
                          key={entry.organId}
                          data-testid={`a4-organ-${entry.organId}`}
                          data-abnormal={entry.isAbnormal ? 'true' : 'false'}
                          onClick={() => onFocusOrgan?.(entry.organId)}
                          title={onFocusOrgan ? `Click to jump to ${entry.label}` : undefined}
                          className={`grid grid-cols-12 gap-2 items-baseline ${
                            onFocusOrgan ? 'cursor-pointer hover:bg-teal-50/40 print:hover:bg-transparent rounded' : ''
                          } ${
                            entry.isAbnormal
                              ? 'rounded-r border-l-[3px] border-red-700 bg-amber-100/75 px-2.5 py-1.5 -mx-2.5'
                              : ''
                          }`}
                        >
                          <div className="col-span-3 flex items-start justify-between gap-1">
                            <span
                              className={`font-display font-bold text-[1.12em] leading-snug ${
                                entry.isAbnormal ? 'text-red-950' : 'text-slate-950'
                              }`}
                            >
                              {entry.label}
                            </span>
                            <span className="shrink-0 font-bold text-slate-600">:</span>
                          </div>
                          <div
                            className={`col-span-9 ${
                              entry.isAbnormal
                                ? 'font-bold text-slate-950'
                                : 'text-slate-900'
                            }`}
                          >
                            {entry.classicText}
                          </div>
                        </div>
                      ))}

                    {/* Format 2: International Structured (RSNA Style) */}
                    {draft.format === 'rsna_structured' &&
                      renderedOrgans.map((entry) => (
                        <div
                          key={entry.organId}
                          data-testid={`a4-organ-${entry.organId}`}
                          data-abnormal={entry.isAbnormal ? 'true' : 'false'}
                          onClick={() => onFocusOrgan?.(entry.organId)}
                          title={onFocusOrgan ? `Click to jump to ${entry.label}` : undefined}
                          className={`${onFocusOrgan ? 'cursor-pointer hover:bg-teal-50/40 print:hover:bg-transparent rounded ' : ''}${
                            entry.isAbnormal
                              ? 'rounded-r border-l-[3px] border-red-700 bg-amber-100/75 px-2.5 py-1.5 -mx-2.5'
                              : 'pb-1.5 border-b border-slate-100 last:border-b-0'
                          }`}
                        >
                          <div
                            className={`font-display font-bold uppercase tracking-wide text-[1.12em] leading-snug ${
                              entry.isAbnormal ? 'text-red-950' : 'text-slate-950'
                            }`}
                          >
                            {entry.label}
                          </div>
                          <div className="mt-0.5 pl-3 space-y-0.5">
                            {entry.rsnaPoints.map((pt, idx) => (
                              <div
                                key={`${entry.organId}-${idx}`}
                                className={
                                  entry.isAbnormal
                                    ? 'font-bold text-slate-950'
                                    : 'text-slate-900'
                                }
                              >
                                <span
                                  className={
                                    entry.isAbnormal
                                      ? 'font-bold text-red-950'
                                      : 'font-semibold text-slate-700'
                                  }
                                >
                                  {pt.key}:
                                </span>{' '}
                                {pt.value}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}

                    {/* Format 3: Compact Bullet */}
                    {draft.format === 'compact_bullet' && (
                      <ul
                        className="pl-4 list-disc text-slate-900"
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: `${compactMetrics.rowGapPx}px`,
                        }}
                      >
                        {renderedOrgans.map((entry) => (
                          <li
                            key={entry.organId}
                            data-testid={`a4-organ-${entry.organId}`}
                            data-abnormal={entry.isAbnormal ? 'true' : 'false'}
                            className={
                              entry.isAbnormal
                                ? 'rounded-r border-l-[3px] border-red-700 bg-amber-100/75 px-2 py-1 -ml-2 font-bold text-slate-950'
                                : ''
                            }
                          >
                            <strong
                              className={`font-display font-bold text-[1.1em] ${
                                entry.isAbnormal ? 'text-red-950' : 'text-slate-950'
                              }`}
                            >
                              {entry.label}:
                            </strong>{' '}
                            {entry.compactBullets.join(' ')}
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* KUB PVR Finding Line */}
                    {pvrResult && pvrResult.hasValues && (
                      <div
                        data-testid="a4-pvr-row"
                        data-abnormal={isPvrAbnormal ? 'true' : 'false'}
                        className={`mt-1 grid grid-cols-12 gap-2 items-baseline ${
                          isPvrAbnormal
                            ? 'rounded-r border-l-[3px] border-red-700 bg-amber-100/75 px-2.5 py-1.5 -mx-2.5'
                            : 'pt-1.5 border-t border-slate-200'
                        }`}
                      >
                        <div className="col-span-3 flex items-start justify-between gap-1">
                          <span
                            className={`font-display font-bold text-[1.12em] leading-snug ${
                              isPvrAbnormal ? 'text-red-950' : 'text-slate-950'
                            }`}
                          >
                            Bladder Volume / PVR
                          </span>
                          <span className="shrink-0 font-bold text-slate-600">:</span>
                        </div>
                        <div
                          className={`col-span-9 ${
                            isPvrAbnormal
                              ? 'font-bold text-slate-950'
                              : 'font-medium text-slate-950'
                          }`}
                        >
                          {pvrResult.findingLine}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Compact 2-Column Basic Fetal Anomaly Survey (when toggled ON in Pregnancy Profile / Whole Abdomen + Pregnancy) */}
                {isSecondThirdObs && draft.pregnancy.includeAnomalyChecklist && (
                  <div
                    data-testid="a4-anomaly-survey"
                    className="mb-2 rounded border border-slate-300 px-3 py-1.5 text-[8.2pt]"
                  >
                    <div className="font-display font-bold uppercase tracking-wide text-slate-900 text-[0.95em] mb-1">
                      Basic Fetal Anomaly Survey
                    </div>
                    <div className="grid grid-cols-2 gap-x-5 gap-y-0.5">
                      {DEFAULT_ANOMALY_CHECKLIST_ITEMS.map((item) => {
                        const val = draft.pregnancy.anomalyChecklist?.[item.key] || 'Appears normal';
                        const isItemAbnormal = val.trim().toLowerCase() !== 'appears normal';
                        return (
                          <div
                            key={item.key}
                            className={`flex items-baseline justify-between gap-2 ${
                              isItemAbnormal
                                ? 'rounded bg-amber-100/80 px-1.5 py-0.5 -mx-1.5 font-bold text-red-950'
                                : ''
                            }`}
                          >
                            <span className="font-bold text-slate-800">{item.label}:</span>
                            <span className={isItemAbnormal ? 'font-bold text-slate-950' : 'text-slate-950'}>
                              {val}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* IMPRESSION Section */}
                <div
                  data-testid="a4-impression-box"
                  data-abnormal={hasAbnormalFindings ? 'true' : 'false'}
                  className={`mt-2.5 rounded px-3 py-2 ${
                    hasAbnormalFindings
                      ? 'border border-red-700/60 border-l-4 border-l-red-700 bg-amber-50/90'
                      : 'border border-slate-400 bg-slate-50/70'
                  }`}
                >
                  <div
                    className={`font-display font-bold uppercase tracking-wide text-[1.04em] mb-1 ${
                      hasAbnormalFindings ? 'text-red-950' : 'text-slate-950'
                    }`}
                  >
                    {settings.print.impressionHeading || 'Impression'}
                  </div>
                  <div className="space-y-0.5 font-bold text-slate-950">
                    {impressionLines.map((line, idx) => (
                      <div key={idx}>{line}</div>
                    ))}
                  </div>
                </div>

                {/* ADVICE Section */}
                {combinedAdvice.length > 0 && (
                  <div className="mt-2 text-[0.92em] text-slate-800">
                    <span className="font-bold text-slate-950">Advice: </span>
                    <span>{combinedAdvice.join(' ')}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Doctor Signature Footer anchored to bottom of single A4 page */}
            <footer className="mt-3 pt-2 border-t border-slate-200 flex items-end justify-between text-[8.5pt] text-slate-700">
              <div className="text-[7.8pt] text-slate-500">
                {settings.print.showPreparedDate && (
                  <div>Report Date: {formatDisplayDate(draft.patient.date)}</div>
                )}
                <div>Note: Sonographic findings should be correlated clinically.</div>
              </div>

              {settings.print.showSignature && (
                <div className="text-right min-w-[200px]">
                  {activeDoctor.signatureDataUrl ? (
                    <img
                      src={activeDoctor.signatureDataUrl}
                      alt={`${activeDoctor.name} signature`}
                      referrerPolicy="no-referrer"
                      className="ml-auto mb-1 h-10 max-w-[150px] object-contain"
                    />
                  ) : (
                    <div className="h-8" aria-hidden="true" />
                  )}
                  <div className="border-t border-slate-400 pt-1">
                    <div className="font-bold text-slate-950 text-[9.2pt]">
                      {activeDoctor.name}
                    </div>
                    <div className="text-[8pt] text-slate-700">{activeDoctor.degrees}</div>
                    {activeDoctor.designation && (
                      <div className="text-[8pt] text-slate-600">{activeDoctor.designation}</div>
                    )}
                    {activeDoctor.bmdcReg && (
                      <div className="font-mono-tabular text-[7.8pt] text-slate-600">
                        {activeDoctor.bmdcReg}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </footer>

            {/* Bottom Pre-Printed Pad Margin Guide (screen only) */}
            {isPadMode && settings.print.padBottomMarginMm > 0 && (
              <div
                className="no-print pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center border-t border-dashed border-amber-400/80 bg-amber-50/40 text-[10px] font-medium text-amber-700"
                style={{ height: `${settings.print.padBottomMarginMm}mm` }}
              >
                Pre-Printed Footer Margin ({settings.print.padBottomMarginMm} mm)
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  );
};
