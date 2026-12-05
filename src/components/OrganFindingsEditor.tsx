import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Baby,
  BookmarkPlus,
  Check,
  ChevronDown,
  CircleDot,
  Crosshair,
  Droplets,
  Eye,
  EyeOff,
  FileEdit,
  Flame,
  Heart,
  HeartPulse,
  Layers,
  Plus,
  RotateCcw,
  Scan,
  Search,
  Shield,
  Sparkles,
  Stethoscope,
  X,
  type LucideIcon,
} from 'lucide-react';
import type {
  AbnormalPreset,
  BreastSide,
  CustomPresetRecord,
  OrganDefinition,
  OrganState,
} from '../types/usg';
import {
  evaluateOrganMeasurement,
  type OrganMeasurementSuggestion,
} from '../utils/organMeasurementAdvisor';
import {
  getMergedPresetsForOrgan,
  mergePresetWithConflicts,
} from '../utils/reportEngine';
import { getSruViabilityWarning } from '../utils/biometry';

interface OrganFindingsEditorProps {
  templateId: string;
  organs: OrganDefinition[];
  organStates: Record<string, OrganState>;
  customPresets: CustomPresetRecord[];
  /** Optional live biometry values (ga, efw, afi, sdp, crl, msd) to auto-fill preset placeholders */
  computedContext?: Record<string, string>;
  breastSide?: BreastSide;
  onUpdateOrgan: (organId: string, updater: (prev: OrganState) => OrganState) => void;
  onResetAllNormal: () => void;
  onSaveCustomPreset: (params: {
    templateId: string;
    organId: string;
    label: string;
    findingText: string;
    impressionText: string;
  }) => void;
  onPolishText: (text: string, organLabel: string) => Promise<string | null>;
  isOnline: boolean;
}

const DEFAULT_ORGAN_STATE: OrganState = {
  status: 'normal',
  measurement: '',
  selectedPresets: [],
  customFinding: '',
  customImpression: '',
};

interface OrganBadgeStyle {
  Icon: LucideIcon;
  badgeClass: string;
}

function getOrganSystemBadge(organId: string, label: string): OrganBadgeStyle {
  const key = `${organId} ${label}`.toLowerCase();

  // Hepatobiliary system (amber / warm orange)
  if (/(liver|gall|biliary|cbd|portal|hepatic)/.test(key)) {
    return {
      Icon: key.includes('liver') ? Flame : Layers,
      badgeClass: 'bg-amber-100/90 text-amber-700 ring-amber-200/80',
    };
  }
  // Renal & Urinary system (sky-blue / cyan)
  if (/(kidney|renal|bladder|prostate|ureter|pvr)/.test(key)) {
    return {
      Icon: Droplets,
      badgeClass: 'bg-sky-100/90 text-sky-700 ring-sky-200/80',
    };
  }
  // Pancreas, Spleen, Peritoneum, Retroperitoneum (violet)
  if (/(pancreas|spleen|periton|ascit|aorta|para|bowel|appendix|mesenter)/.test(key)) {
    return {
      Icon: CircleDot,
      badgeClass: 'bg-violet-100/90 text-violet-700 ring-violet-200/80',
    };
  }
  // Obstetrics & Female Pelvis (rose / pink)
  if (
    /(uterus|ovar|adnex|cervix|fetus|fetal|placenta|liquor|amnio|sac|yolk|embryo|lscs|incision|lochia|pouch|cul|gestat|^pp_|^ep_|^post_)/.test(
      key
    )
  ) {
    return {
      Icon: /(fetus|fetal|sac|embryo|placenta|liquor)/.test(key) ? Baby : HeartPulse,
      badgeClass: 'bg-rose-100/90 text-rose-700 ring-rose-200/80',
    };
  }
  // Breast & Axilla (fuchsia)
  if (/(breast|axilla|nipple|^br_)/.test(key)) {
    return {
      Icon: Heart,
      badgeClass: 'bg-fuchsia-100/90 text-fuchsia-700 ring-fuchsia-200/80',
    };
  }
  // Thyroid & Neck (teal / emerald)
  if (/(thyroid|lobe|isthmus|neck|lymph|parotid|salivary|^th_)/.test(key)) {
    return {
      Icon: Shield,
      badgeClass: 'bg-teal-100/90 text-teal-700 ring-teal-200/80',
    };
  }
  // Scrotum / Testis (indigo)
  if (/(testis|testic|epididym|scrot|varico|hydro|^sc_)/.test(key)) {
    return {
      Icon: Scan,
      badgeClass: 'bg-indigo-100/90 text-indigo-700 ring-indigo-200/80',
    };
  }
  // Soft Tissue / Superficial Swelling (blue-indigo)
  if (/(soft|swelling|lesion|vascular|doppler|tissue|margin|^st_)/.test(key)) {
    return {
      Icon: Crosshair,
      badgeClass: 'bg-blue-100/90 text-blue-700 ring-blue-200/80',
    };
  }
  return {
    Icon: Stethoscope,
    badgeClass: 'bg-cyan-100/90 text-cyan-700 ring-cyan-200/80',
  };
}

interface AdvancedPathologyDropdownProps {
  organId: string;
  organLabel: string;
  advancedPresets: AbnormalPreset[];
  selectedPresetIds: Set<string>;
  onSelectPreset: (preset: AbnormalPreset) => void;
}

const AdvancedPathologyDropdown: React.FC<AdvancedPathologyDropdownProps> = ({
  organId,
  organLabel,
  advancedPresets,
  selectedPresetIds,
  onSelectPreset,
}) => {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const trimmedQuery = query.trim().toLowerCase();
  const filteredPresets = trimmedQuery
    ? advancedPresets.filter((preset) => {
        const haystack = [
          preset.label,
          preset.findingTemplate,
          preset.impressionTemplate,
          ...(preset.keywords ?? []),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(trimmedQuery);
      })
    : advancedPresets;

  const selectedAdvancedCount = advancedPresets.filter((p) =>
    selectedPresetIds.has(p.id)
  ).length;

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`More pathologies for ${organLabel}`}
        data-testid={`more-pathologies-btn-${organId}`}
        onClick={() => {
          setOpen((prev) => {
            if (prev) {
              setQuery('');
              return false;
            }
            const rect = containerRef.current?.getBoundingClientRect();
            const shouldFlip = Boolean(
              rect && window.innerHeight - rect.bottom < 290 && rect.top > 290
            );
            setOpenUpward(shouldFlip);
            return true;
          });
        }}
        className={`inline-flex items-center gap-1 rounded-lg border border-dashed px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
          open || selectedAdvancedCount > 0
            ? 'border-teal-600 bg-teal-50/70 text-teal-800'
            : 'border-slate-300 bg-white text-slate-600 hover:border-teal-600 hover:bg-teal-50/40 hover:text-teal-800'
        }`}
      >
        <Plus className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>More Pathologies...</span>
        {selectedAdvancedCount > 0 && (
          <span className="ml-0.5 rounded bg-teal-700 px-1 text-[10px] font-semibold text-white tabular-nums">
            {selectedAdvancedCount}
          </span>
        )}
        <ChevronDown
          className={`h-3 w-3 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={`Advanced pathologies for ${organLabel}`}
          data-testid={`more-pathologies-menu-${organId}`}
          className={`absolute left-0 z-50 w-72 sm:w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-slate-900/15 ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          {/* Search Input */}
          <div className="flex items-center gap-1.5 border-b border-slate-100 px-3 py-2">
            <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${organLabel.toLowerCase()} pathologies...`}
              aria-label={`Search ${organLabel} pathologies`}
              className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Filtered Advanced Pathology List */}
          <div className="max-h-56 overflow-y-auto p-1 clinical-scroll">
            {filteredPresets.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-500">
                No matching pathology for &ldquo;{query.trim()}&rdquo;
              </div>
            ) : (
              filteredPresets.map((preset) => {
                const isSelected = selectedPresetIds.has(preset.id);
                const placeholderHints = (preset.fields ?? []).map((f) => f.label).join(', ');
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelectPreset(preset);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-red-50/80 text-red-900'
                        : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold leading-snug">
                        {preset.label}
                      </div>
                      {placeholderHints && (
                        <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                          Inputs: {placeholderHints}
                        </div>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const OrganFindingsEditor: React.FC<OrganFindingsEditorProps> = ({
  templateId,
  organs,
  organStates,
  customPresets,
  computedContext,
  breastSide,
  onUpdateOrgan,
  onResetAllNormal,
  onSaveCustomPreset,
  onPolishText,
  isOnline,
}) => {
  const [polishingOrganId, setPolishingOrganId] = useState<string | null>(null);
  const [savedPresetOrganId, setSavedPresetOrganId] = useState<string | null>(null);
  const [expandedCustomIds, setExpandedCustomIds] = useState<Record<string, boolean>>({});
  const [conflictNotice, setConflictNotice] = useState<{ organId: string; text: string } | null>(
    null
  );
  const conflictTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (conflictTimerRef.current) {
        window.clearTimeout(conflictTimerRef.current);
      }
    };
  }, []);

  const showConflictNotice = (organId: string, removedLabels: string[]) => {
    if (removedLabels.length === 0) return;
    if (conflictTimerRef.current) {
      window.clearTimeout(conflictTimerRef.current);
    }
    setConflictNotice({
      organId,
      text: `Replaced conflicting selection: ${removedLabels.join(', ')}`,
    });
    conflictTimerRef.current = window.setTimeout(() => {
      setConflictNotice((curr) => (curr?.organId === organId ? null : curr));
    }, 2800);
  };

  const editorOrgans = organs.filter((o) => o.id !== 'pp_presentation');
  const includedOrgans = editorOrgans.filter((o) => !organStates[o.id]?.excluded);
  const omittedCount = editorOrgans.length - includedOrgans.length;
  const abnormalCount = includedOrgans.filter(
    (o) => organStates[o.id]?.status === 'abnormal'
  ).length;

  const toggleCustomNotePanel = (organId: string, currentlyOpen: boolean) => {
    setExpandedCustomIds((prev) => ({
      ...prev,
      [organId]: !currentlyOpen,
    }));
  };

  const togglePreset = (organ: OrganDefinition, preset: AbnormalPreset) => {
    const allPresets = getMergedPresetsForOrgan(templateId, organ, customPresets);
    const currentState = organStates[organ.id] ?? DEFAULT_ORGAN_STATE;
    const exists = currentState.selectedPresets.some((p) => p.presetId === preset.id);

    const defaults: Record<string, string> = {};
    if (!exists) {
      for (const field of preset.fields ?? []) {
        let val = field.defaultValue ?? '';
        if (computedContext) {
          if (field.key === 'ga' && computedContext.ga) val = computedContext.ga;
          else if (field.key === 'efw' && computedContext.efw) val = computedContext.efw;
          else if (field.key === 'afi' && (computedContext.afi || computedContext.sdp))
            val = computedContext.afi;
          else if (field.key === 'sdp' && (computedContext.afi || computedContext.sdp))
            val = computedContext.sdp;
          else if (field.key === 'site' && computedContext.site) val = computedContext.site;
          else if (
            field.key === 'side' &&
            computedContext.side &&
            (!field.options || field.options.includes(computedContext.side))
          )
            val = computedContext.side;
          else if (field.key === 'size' && preset.id === 'ep_missed' && computedContext.crl)
            val = computedContext.crl;
          else if (field.key === 'size' && preset.id === 'ep_blighted' && computedContext.msd)
            val = computedContext.msd;
        }
        defaults[field.key] = val;
      }

      const previewNext = mergePresetWithConflicts(
        currentState.selectedPresets,
        { presetId: preset.id, values: defaults },
        allPresets
      );
      const keptIds = new Set(previewNext.map((p) => p.presetId));
      const removedLabels = currentState.selectedPresets
        .filter((sp) => sp.presetId !== preset.id && !keptIds.has(sp.presetId))
        .map((sp) => allPresets.find((p) => p.id === sp.presetId)?.label ?? sp.presetId);
      showConflictNotice(organ.id, removedLabels);
    }

      onUpdateOrgan(organ.id, (prev) => {
        const alreadySelected = prev.selectedPresets.some((p) => p.presetId === preset.id);
        if (alreadySelected) {
          return {
            ...prev,
            excluded: false,
            status: 'abnormal',
            selectedPresets: prev.selectedPresets.filter((p) => p.presetId !== preset.id),
          };
        }
        return {
          ...prev,
          excluded: false,
          status: 'abnormal',
          selectedPresets: mergePresetWithConflicts(
            prev.selectedPresets,
            { presetId: preset.id, values: defaults },
            allPresets
          ),
        };
      });

      if (!exists) {
        const firstTextField = (preset.fields ?? []).find((f) => f.type !== 'select');
        if (firstTextField) {
          window.setTimeout(() => {
            const el = document.getElementById(`${organ.id}-${preset.id}-${firstTextField.key}`);
            if (el instanceof HTMLInputElement) {
              el.focus();
              el.select();
            }
          }, 30);
        }
      }
    };

  const removePreset = (organId: string, presetId: string) => {
    onUpdateOrgan(organId, (prev) => ({
      ...prev,
      selectedPresets: prev.selectedPresets.filter((p) => p.presetId !== presetId),
    }));
  };

  const updatePresetField = (
    organ: OrganDefinition,
    presetId: string,
    fieldKey: string,
    value: string
  ) => {
    const allPresets = getMergedPresetsForOrgan(templateId, organ, customPresets);
    if (fieldKey === 'side') {
      const currentState = organStates[organ.id] ?? DEFAULT_ORGAN_STATE;
      const target = currentState.selectedPresets.find((sp) => sp.presetId === presetId);
      if (target) {
        const previewNext = mergePresetWithConflicts(
          currentState.selectedPresets,
          { presetId, values: { ...target.values, [fieldKey]: value } },
          allPresets
        );
        const keptIds = new Set(previewNext.map((p) => p.presetId));
        const removedLabels = currentState.selectedPresets
          .filter((sp) => sp.presetId !== presetId && !keptIds.has(sp.presetId))
          .map((sp) => allPresets.find((p) => p.id === sp.presetId)?.label ?? sp.presetId);
        showConflictNotice(organ.id, removedLabels);
      }
    }

    onUpdateOrgan(organ.id, (prev) => {
      if (fieldKey === 'side') {
        const target = prev.selectedPresets.find((sp) => sp.presetId === presetId);
        if (!target) return prev;
        return {
          ...prev,
          selectedPresets: mergePresetWithConflicts(
            prev.selectedPresets,
            { presetId, values: { ...target.values, [fieldKey]: value } },
            allPresets
          ),
        };
      }
      return {
        ...prev,
        selectedPresets: prev.selectedPresets.map((sp) =>
          sp.presetId === presetId
            ? { ...sp, values: { ...sp.values, [fieldKey]: value } }
            : sp
        ),
      };
    });
  };

  const handlePolishCustom = async (organ: OrganDefinition, state: OrganState) => {
    if (!state.customFinding.trim()) return;
    setPolishingOrganId(organ.id);
    try {
      const polished = await onPolishText(state.customFinding, organ.label);
      if (polished) {
        onUpdateOrgan(organ.id, (prev) => ({ ...prev, customFinding: polished }));
      }
    } finally {
      setPolishingOrganId(null);
    }
  };

  const handleSavePreset = (organ: OrganDefinition, state: OrganState) => {
    const finding = state.customFinding.trim();
    if (!finding) return;
    const imp = state.customImpression.trim();
    const label = imp
      ? imp.slice(0, 32)
      : finding.split(/[.,]/)[0].slice(0, 32) || `Custom ${organ.label}`;
    onSaveCustomPreset({
      templateId,
      organId: organ.id,
      label,
      findingText: finding,
      impressionText: imp || label,
    });
    setSavedPresetOrganId(organ.id);
    setTimeout(() => setSavedPresetOrganId((curr) => (curr === organ.id ? null : curr)), 1800);
  };

  return (
    <section
      aria-label="Organ Findings"
      className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200/80"
    >
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50/60 rounded-t-xl">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-teal-700 text-white shadow-xs">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h2 className="font-display text-sm font-bold text-slate-900">Organ Findings</h2>
          <span className="text-xs text-slate-300" aria-hidden="true">·</span>
          <span
            className={`text-xs font-semibold tabular-nums ${
              abnormalCount > 0 ? 'text-rose-600' : 'text-slate-500'
            }`}
          >
            {abnormalCount === 0
              ? `All ${includedOrgans.length} normal`
              : `${abnormalCount} abnormal of ${includedOrgans.length}`}
            {omittedCount > 0 ? ` · ${omittedCount} omitted` : ''}
          </span>
        </div>

        {(abnormalCount > 0 || omittedCount > 0) && (
          <button
            type="button"
            onClick={onResetAllNormal}
            className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200/80 hover:bg-rose-100 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset All Normal
          </button>
        )}
      </div>

      <div className="divide-y divide-slate-100">
        {editorOrgans.map((organ) => {
          const state = organStates[organ.id] ?? DEFAULT_ORGAN_STATE;
          const isExcluded = Boolean(state.excluded);
          const isAbnormal = !isExcluded && state.status === 'abnormal';
          const mergedPresets = getMergedPresetsForOrgan(templateId, organ, customPresets);

          const quickPresets = mergedPresets.filter((p) => p.tier !== 'advanced');
          const advancedPresets = mergedPresets.filter((p) => p.tier === 'advanced');
          const selectedIds = new Set(state.selectedPresets.map((sp) => sp.presetId));
          const selectedAdvancedPresets = advancedPresets.filter((p) => selectedIds.has(p.id));
          const hasCustomContent = Boolean(
            state.customFinding.trim() || state.customImpression.trim()
          );
          const customOpen =
            expandedCustomIds[organ.id] !== undefined
              ? expandedCustomIds[organ.id]
              : hasCustomContent;
          const { Icon: OrganIcon, badgeClass } = getOrganSystemBadge(organ.id, organ.label);

          return (
            <div
              key={organ.id}
              id={`organ-row-${organ.id}`}
              data-testid={`organ-row-${organ.id}`}
              className={`px-4 py-2.5 transition-colors border-l-[3px] ${
                isExcluded
                  ? 'border-l-transparent bg-slate-50/75 opacity-70'
                  : isAbnormal
                    ? 'border-l-rose-500 bg-rose-50/40'
                    : 'border-l-transparent bg-white hover:bg-slate-50/70'
              }`}
            >
              {/* Primary Organ Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ring-1 ${
                      isExcluded
                        ? 'bg-slate-100 text-slate-400 ring-slate-200'
                        : isAbnormal
                          ? 'bg-rose-600 text-white ring-rose-500/40 shadow-xs'
                          : badgeClass
                    }`}
                  >
                    <OrganIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span
                    className={`text-[13.5px] font-semibold ${
                      isExcluded
                        ? 'line-through text-slate-400'
                        : isAbnormal
                          ? 'text-rose-950'
                          : 'text-slate-900'
                    }`}
                  >
                    {organ.label}
                  </span>
                  {isExcluded ? (
                    <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      Omitted from report
                    </span>
                  ) : (
                    isAbnormal &&
                    state.selectedPresets.length > 0 && (
                      <span className="rounded-md bg-rose-100/90 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700 tabular-nums">
                        {state.selectedPresets.length} selected
                      </span>
                    )
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* Optional Normal Measurement Input (Single or Paired R / L) */}
                  {!isExcluded && !isAbnormal && organ.sizePlaceholder && (() => {
                    const isPaired =
                      Boolean(organ.isPairedMeasurement) ||
                      (organ.id === 'br_parenchyma' && (!breastSide || breastSide === 'Bilateral'));

                    if (isPaired) {
                      return (
                        <div className="flex items-center gap-1" data-testid={`paired-measure-${organ.id}`}>
                          <input
                            type="text"
                            aria-label={`${organ.label} right measurement`}
                            value={state.rightMeasurement ?? ''}
                            onChange={(e) =>
                              onUpdateOrgan(organ.id, (prev) => ({
                                ...prev,
                                rightMeasurement: e.target.value,
                              }))
                            }
                            placeholder={organ.rightPlaceholder || 'R'}
                            className="h-7 w-20 sm:w-24 rounded-lg border border-slate-200 bg-slate-50/80 px-2 text-xs font-mono-tabular text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                          />
                          <input
                            type="text"
                            aria-label={`${organ.label} left measurement`}
                            value={state.leftMeasurement ?? ''}
                            onChange={(e) =>
                              onUpdateOrgan(organ.id, (prev) => ({
                                ...prev,
                                leftMeasurement: e.target.value,
                              }))
                            }
                            placeholder={organ.leftPlaceholder || 'L'}
                            className="h-7 w-20 sm:w-24 rounded-lg border border-slate-200 bg-slate-50/80 px-2 text-xs font-mono-tabular text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                          />
                        </div>
                      );
                    }

                    return (
                      <input
                        type="text"
                        aria-label={`${organ.label} normal measurement`}
                        value={state.measurement}
                        onChange={(e) =>
                          onUpdateOrgan(organ.id, (prev) => ({
                            ...prev,
                            measurement: e.target.value,
                          }))
                        }
                        placeholder={organ.sizePlaceholder}
                        className="h-7 w-28 sm:w-32 rounded-lg border border-slate-200 bg-slate-50/80 px-2 text-xs font-mono-tabular text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                      />
                    );
                  })()}

                  {/* Normal / Abnormal Segmented Toggle (when included) */}
                  {!isExcluded && (
                    <div
                      className="inline-flex rounded-lg bg-slate-100 p-0.5 ring-1 ring-slate-200/70"
                      role="radiogroup"
                      aria-label={`${organ.label} status`}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={!isAbnormal}
                        onClick={() =>
                          onUpdateOrgan(organ.id, (prev) => ({
                            ...prev,
                            status: 'normal',
                          }))
                        }
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                          !isAbnormal
                            ? 'bg-white text-slate-700 shadow-2xs ring-1 ring-slate-200/90'
                            : 'text-slate-500 hover:bg-white/70 hover:text-slate-800'
                        }`}
                      >
                        Normal
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isAbnormal}
                        onClick={() =>
                          onUpdateOrgan(organ.id, (prev) => ({
                            ...prev,
                            status: 'abnormal',
                          }))
                        }
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                          isAbnormal
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'text-slate-500 hover:bg-white/70 hover:text-rose-700'
                        }`}
                      >
                        Abnormal
                      </button>
                    </div>
                  )}

                  {/* Include / Omit Organ from Report Toggle */}
                  <button
                    type="button"
                    aria-pressed={isExcluded}
                    data-testid={`omit-organ-btn-${organ.id}`}
                    title={
                      isExcluded
                        ? `Include ${organ.label} in report`
                        : `Omit ${organ.label} from report`
                    }
                    onClick={() =>
                      onUpdateOrgan(organ.id, (prev) => ({
                        ...prev,
                        excluded: !Boolean(prev.excluded),
                      }))
                    }
                    className={`inline-flex h-7 items-center gap-1 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isExcluded
                        ? 'border-teal-600 bg-teal-50 px-2 text-teal-800 hover:bg-teal-100'
                        : 'border-transparent bg-transparent px-1.5 text-slate-400 hover:border-slate-200 hover:bg-slate-100 hover:text-slate-700'
                    }`}
                  >
                    {isExcluded ? (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Include</span>
                      </>
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {/* Clinical Guideline Measurement Suggestion (0ms Auto-Alert when measurement exceeds/falls outside normal range) */}
              {!isExcluded && !isAbnormal && (() => {
                const suggestion: OrganMeasurementSuggestion | null = evaluateOrganMeasurement({
                  organId: organ.id,
                  measurement: state.measurement,
                  rightMeasurement: state.rightMeasurement,
                  leftMeasurement: state.leftMeasurement,
                  availablePresetIds: new Set(mergedPresets.map((p) => p.id)),
                });
                if (!suggestion) return null;
                const isInfo = suggestion.severity === 'info';
                return (
                  <div
                    role="status"
                    data-testid={`guideline-suggestion-${organ.id}`}
                    className={`mt-2 ml-8 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                      isInfo
                        ? 'border-teal-200 bg-teal-50/80 text-teal-950'
                        : 'border-amber-300/90 bg-amber-50/90 text-amber-950'
                    }`}
                  >
                    <div className="flex items-start gap-1.5 min-w-0">
                      <AlertTriangle
                        className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                          isInfo ? 'text-teal-700' : 'text-amber-600'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold leading-tight">{suggestion.title}</div>
                        <div className="text-[11px] opacity-80 leading-snug">
                          {suggestion.guidelineNote}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (suggestion.presetId) {
                          const targetPreset = mergedPresets.find((p) => p.id === suggestion.presetId);
                          if (targetPreset) {
                            const defaults: Record<string, string> = {};
                            for (const f of targetPreset.fields ?? []) {
                              defaults[f.key] = f.defaultValue ?? '';
                            }
                            const mergedVals = { ...defaults, ...(suggestion.presetValues ?? {}) };
                            onUpdateOrgan(organ.id, (prev) => ({
                              ...prev,
                              status: 'abnormal',
                              selectedPresets: [
                                ...prev.selectedPresets.filter((sp) => sp.presetId !== targetPreset.id),
                                { presetId: targetPreset.id, values: mergedVals },
                              ],
                            }));
                            return;
                          }
                        }
                        if (suggestion.customFinding) {
                          onUpdateOrgan(organ.id, (prev) => ({
                            ...prev,
                            status: 'abnormal',
                            customFinding: prev.customFinding.trim()
                              ? `${prev.customFinding.trim()} ${suggestion.customFinding}`
                              : suggestion.customFinding!,
                            customImpression:
                              suggestion.customImpression && !prev.customImpression.trim()
                                ? suggestion.customImpression
                                : prev.customImpression,
                          }));
                          setExpandedCustomIds((prev) => ({ ...prev, [organ.id]: true }));
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold text-white shadow-2xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isInfo
                          ? 'bg-teal-700 hover:bg-teal-800'
                          : 'bg-amber-600 hover:bg-amber-700'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      {suggestion.actionLabel}
                    </button>
                  </div>
                );
              })()}

              {/* 1-Click Direct Preset Shortcuts when Normal (Zero-Toggle Speed Workflow) */}
              {!isExcluded && !isAbnormal && quickPresets.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1 pl-8">
                  {quickPresets.slice(0, 4).map((preset) => {
                    const shortLabel = preset.label.replace(/\s*\([^)]*\)\s*$/, '').trim();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => togglePreset(organ, preset)}
                        title={`1-click add: ${preset.label}`}
                        className="inline-flex items-center gap-0.5 rounded-md border border-slate-200/80 bg-slate-50/70 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:border-rose-300 hover:bg-rose-50/70 hover:text-rose-800 transition-colors cursor-pointer"
                      >
                        <Plus className="h-2.5 w-2.5 text-slate-400" aria-hidden="true" />
                        <span>{shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Expanded Abnormal Workspace (Crisp 2-Tier Smart UI) */}
              {isAbnormal && (
                <div className="mt-2.5 space-y-2 border-t border-rose-200/70 pt-2.5">
                  {conflictNotice?.organId === organ.id && (
                    <div
                      role="status"
                      className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900"
                    >
                      {conflictNotice.text}
                    </div>
                  )}

                  {/* Tier 1 Quick Chips + Active Advanced Chips + Tier 2 Searchable Dropdown */}
                  {(quickPresets.length > 0 || advancedPresets.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {quickPresets.map((preset) => {
                        const isSelected = selectedIds.has(preset.id);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => togglePreset(organ, preset)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                              isSelected
                                ? 'border-transparent bg-gradient-to-r from-rose-600 to-orange-500 text-white shadow-xs'
                                : 'border-rose-200/80 bg-white text-slate-700 hover:border-rose-400 hover:bg-rose-50/50 hover:text-rose-800'
                            }`}
                          >
                            {preset.label}
                            {preset.isCustom ? ' ★' : ''}
                          </button>
                        );
                      })}

                      {selectedAdvancedPresets.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={true}
                          onClick={() => togglePreset(organ, preset)}
                          title="Click to remove advanced pathology"
                          className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-rose-600 to-orange-500 px-2.5 py-1 text-xs font-medium text-white shadow-xs transition-all hover:brightness-105 whitespace-nowrap cursor-pointer"
                        >
                          <span>{preset.label}</span>
                          <X className="h-3 w-3 opacity-90" aria-hidden="true" />
                        </button>
                      ))}

                      {advancedPresets.length > 0 && (
                        <AdvancedPathologyDropdown
                          organId={organ.id}
                          organLabel={organ.label}
                          advancedPresets={advancedPresets}
                          selectedPresetIds={selectedIds}
                          onSelectPreset={(preset) => togglePreset(organ, preset)}
                        />
                      )}
                    </div>
                  )}

                  {/* Active Preset Dynamic Parameter Inputs */}
                  {state.selectedPresets.map((sp) => {
                    const preset = mergedPresets.find((p) => p.id === sp.presetId);
                    if (!preset || !preset.fields || preset.fields.length === 0) return null;
                    const sruWarn = getSruViabilityWarning({
                      presetId: preset.id,
                      crlMm: sp.values.size || computedContext?.crl,
                      msdMm: sp.values.size || computedContext?.msd,
                    });
                    return (
                      <div key={sp.presetId} className="space-y-1.5">
                        <div
                          data-testid={`preset-params-${preset.id}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-red-200/80"
                        >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-xs font-semibold text-slate-800 shrink-0">
                            {preset.label}:
                          </span>
                          {preset.fields.map((field) => (
                            <div key={field.key} className="flex items-center gap-1.5">
                              <label
                                htmlFor={`${organ.id}-${preset.id}-${field.key}`}
                                className="text-xs text-slate-500"
                              >
                                {field.label}
                              </label>
                              {field.type === 'select' ? (
                                <select
                                  id={`${organ.id}-${preset.id}-${field.key}`}
                                  value={sp.values[field.key] ?? field.defaultValue ?? ''}
                                  onChange={(e) =>
                                    updatePresetField(
                                      organ,
                                      preset.id,
                                      field.key,
                                      e.target.value
                                    )
                                  }
                                  className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                                >
                                  {(field.options ?? []).map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <div className="inline-flex items-center">
                                  <input
                                    id={`${organ.id}-${preset.id}-${field.key}`}
                                    type="text"
                                    value={sp.values[field.key] ?? ''}
                                    onChange={(e) =>
                                      updatePresetField(
                                        organ,
                                        preset.id,
                                        field.key,
                                        e.target.value
                                      )
                                    }
                                    placeholder={field.placeholder ?? ''}
                                    className={`h-7 ${
                                      field.key === 'site'
                                        ? 'w-32 sm:w-40'
                                        : 'w-20 sm:w-24'
                                    } border border-slate-200 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none ${
                                      field.unit ? 'rounded-l-md border-r-0' : 'rounded-md'
                                    }`}
                                  />
                                  {field.unit && (
                                    <span className="inline-flex h-7 items-center rounded-r-md border border-slate-200 bg-slate-100 px-1.5 text-[11px] font-medium text-slate-600">
                                      {field.unit}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          aria-label={`Remove ${preset.label}`}
                          onClick={() => removePreset(organ.id, preset.id)}
                          className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      {sruWarn && (
                        <div
                          role="alert"
                          className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900"
                        >
                          {sruWarn}
                        </div>
                      )}
                      </div>
                    );
                  })}

                  {/* Collapsible Custom Note / AI Polish Toggle */}
                  <div className="pt-0.5">
                    <button
                      type="button"
                      aria-expanded={customOpen}
                      data-testid={`custom-note-toggle-${organ.id}`}
                      onClick={() => toggleCustomNotePanel(organ.id, customOpen)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-teal-800 transition-colors cursor-pointer"
                    >
                      <FileEdit className="h-3 w-3" aria-hidden="true" />
                      <span>Custom Note / AI Polish</span>
                      {hasCustomContent && !customOpen && (
                        <span className="text-[11px] text-teal-700 font-semibold">(edited)</span>
                      )}
                      <ChevronDown
                        className={`h-3 w-3 transition-transform ${customOpen ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    {customOpen && (
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-lg bg-white/90 p-2.5 ring-1 ring-slate-200/80">
                        <div className="sm:col-span-7">
                          <label
                            htmlFor={`custom-finding-${organ.id}`}
                            className="block text-[11px] font-semibold text-slate-500 mb-1"
                          >
                            Custom Finding (optional)
                          </label>
                          <textarea
                            id={`custom-finding-${organ.id}`}
                            rows={2}
                            value={state.customFinding}
                            onChange={(e) =>
                              onUpdateOrgan(organ.id, (prev) => ({
                                ...prev,
                                customFinding: e.target.value,
                              }))
                            }
                            placeholder={`Type custom abnormal finding for ${organ.label}...`}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-5 flex flex-col justify-between gap-1.5">
                          <div>
                            <label
                              htmlFor={`custom-imp-${organ.id}`}
                              className="block text-[11px] font-semibold text-slate-500 mb-1"
                            >
                              Custom Diagnosis / Impression
                            </label>
                            <input
                              id={`custom-imp-${organ.id}`}
                              type="text"
                              value={state.customImpression}
                              onChange={(e) =>
                                onUpdateOrgan(organ.id, (prev) => ({
                                  ...prev,
                                  customImpression: e.target.value,
                                }))
                              }
                              placeholder="Short diagnosis line"
                              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
                            />
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={!state.customFinding.trim()}
                              onClick={() => handleSavePreset(organ, state)}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 disabled:opacity-40 cursor-pointer"
                            >
                              {savedPresetOrganId === organ.id ? (
                                <>
                                  <Check className="h-3 w-3 text-teal-700" aria-hidden="true" />
                                  Saved Preset
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="h-3 w-3" aria-hidden="true" />
                                  Save to My Presets
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={
                                !isOnline ||
                                !state.customFinding.trim() ||
                                polishingOrganId === organ.id
                              }
                              onClick={() => handlePolishCustom(organ, state)}
                              title={
                                isOnline
                                  ? 'Polish custom finding into international radiology phrasing'
                                  : 'Offline — AI Polish unavailable'
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-40 cursor-pointer"
                            >
                              <Sparkles className="h-3 w-3" aria-hidden="true" />
                              {polishingOrganId === organ.id ? 'Polishing...' : 'AI Polish'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
