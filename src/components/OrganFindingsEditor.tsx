import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AbnormalPreset,
  CustomPresetRecord,
  OrganDefinition,
  OrganState,
} from '../types/usg';
import { getMergedPresetsForOrgan } from '../utils/reportEngine';

interface OrganFindingsEditorProps {
  templateId: string;
  organs: OrganDefinition[];
  organStates: Record<string, OrganState>;
  customPresets: CustomPresetRecord[];
  /** Optional live biometry values (ga, efw, afi, sdp, crl, msd) to auto-fill preset placeholders */
  computedContext?: Record<string, string>;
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
            if (prev) setQuery('');
            return !prev;
          });
        }}
        className={`inline-flex items-center gap-1 rounded-md border border-dashed px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
          open || selectedAdvancedCount > 0
            ? 'border-teal-600 bg-teal-50/70 text-teal-800'
            : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-teal-600 hover:bg-teal-50/50 hover:text-teal-800'
        }`}
      >
        <Plus className="h-3 w-3 shrink-0" />
        <span>More Pathologies...</span>
        {selectedAdvancedCount > 0 && (
          <span className="ml-0.5 rounded bg-teal-700 px-1 text-[10px] font-semibold text-white tabular-nums">
            {selectedAdvancedCount}
          </span>
        )}
        <ChevronDown
          className={`h-3 w-3 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={`Advanced pathologies for ${organLabel}`}
          data-testid={`more-pathologies-menu-${organId}`}
          className="absolute left-0 top-full z-30 mt-1.5 w-72 sm:w-80 rounded-lg border border-slate-200 bg-white shadow-lg"
        >
          {/* Search Input */}
          <div className="flex items-center gap-1.5 border-b border-slate-100 px-2.5 py-2">
            <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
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
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Filtered Advanced Pathology List */}
          <div className="max-h-56 overflow-y-auto py-1 clinical-scroll">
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
                    className={`flex w-full items-start justify-between gap-2 px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-red-50/70 text-red-800'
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
                      <Check className="h-3.5 w-3.5 shrink-0 text-red-600 mt-0.5" />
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
  onUpdateOrgan,
  onResetAllNormal,
  onSaveCustomPreset,
  onPolishText,
  isOnline,
}) => {
  const [polishingOrganId, setPolishingOrganId] = useState<string | null>(null);
  const [savedPresetOrganId, setSavedPresetOrganId] = useState<string | null>(null);

  const abnormalCount = organs.filter((o) => organStates[o.id]?.status === 'abnormal').length;

  const togglePreset = (organId: string, preset: AbnormalPreset) => {
    onUpdateOrgan(organId, (prev) => {
      const exists = prev.selectedPresets.some((p) => p.presetId === preset.id);
      if (exists) {
        return {
          ...prev,
          status: 'abnormal',
          selectedPresets: prev.selectedPresets.filter((p) => p.presetId !== preset.id),
        };
      }
      const defaults: Record<string, string> = {};
      for (const field of preset.fields ?? []) {
        let val = field.defaultValue ?? '';
        if (computedContext) {
          if (field.key === 'ga' && computedContext.ga) val = computedContext.ga;
          else if (field.key === 'efw' && computedContext.efw) val = computedContext.efw;
          else if (field.key === 'afi' && computedContext.afi) val = computedContext.afi;
          else if (field.key === 'sdp' && computedContext.sdp) val = computedContext.sdp;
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
      return {
        ...prev,
        status: 'abnormal',
        selectedPresets: [...prev.selectedPresets, { presetId: preset.id, values: defaults }],
      };
    });
  };

  const removePreset = (organId: string, presetId: string) => {
    onUpdateOrgan(organId, (prev) => ({
      ...prev,
      selectedPresets: prev.selectedPresets.filter((p) => p.presetId !== presetId),
    }));
  };

  const updatePresetField = (
    organId: string,
    presetId: string,
    fieldKey: string,
    value: string
  ) => {
    onUpdateOrgan(organId, (prev) => ({
      ...prev,
      selectedPresets: prev.selectedPresets.map((sp) =>
        sp.presetId === presetId
          ? { ...sp, values: { ...sp.values, [fieldKey]: value } }
          : sp
      ),
    }));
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
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-sm font-bold text-slate-900">Organ Findings</h2>
          <span className="text-xs text-slate-400">·</span>
          <span className="text-xs text-slate-500 tabular-nums">
            {abnormalCount === 0
              ? `All ${organs.length} normal`
              : `${abnormalCount} abnormal of ${organs.length}`}
          </span>
        </div>

        {abnormalCount > 0 && (
          <button
            type="button"
            onClick={onResetAllNormal}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset All Normal
          </button>
        )}
      </div>

      <div className="divide-y divide-slate-100">
        {organs.map((organ) => {
          const state = organStates[organ.id] ?? DEFAULT_ORGAN_STATE;
          const isAbnormal = state.status === 'abnormal';
          const mergedPresets = getMergedPresetsForOrgan(templateId, organ, customPresets);

          const quickPresets = mergedPresets.filter((p) => p.tier !== 'advanced');
          const advancedPresets = mergedPresets.filter((p) => p.tier === 'advanced');
          const selectedIds = new Set(state.selectedPresets.map((sp) => sp.presetId));
          const selectedAdvancedPresets = advancedPresets.filter((p) => selectedIds.has(p.id));

          return (
            <div
              key={organ.id}
              className={`px-4 py-3 transition-colors ${isAbnormal ? 'bg-red-50/35' : 'bg-white'}`}
            >
              {/* Primary Organ Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-sm font-semibold text-slate-900">{organ.label}</span>
                  {isAbnormal && state.selectedPresets.length > 0 && (
                    <span className="text-xs font-medium text-red-700 tabular-nums">
                      ({state.selectedPresets.length} selected)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* Optional Normal Measurement Input */}
                  {!isAbnormal && organ.sizePlaceholder && (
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
                      className="h-7 w-28 sm:w-32 rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-mono-tabular text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
                    />
                  )}

                  {/* Normal / Abnormal Segmented Toggle */}
                  <div
                    className="inline-flex rounded-md bg-slate-100 p-0.5"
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
                      className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        !isAbnormal
                          ? 'bg-white text-teal-800 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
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
                      className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        isAbnormal
                          ? 'bg-red-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-red-700'
                      }`}
                    >
                      Abnormal
                    </button>
                  </div>
                </div>
              </div>

              {/* Expanded Abnormal Workspace (2-Tier Smart UI) */}
              {isAbnormal && (
                <div className="mt-3 space-y-2.5 border-t border-red-100 pt-3">
                  {/* Tier 1 Quick Chips + Selected Advanced Chips + Tier 2 Searchable Dropdown */}
                  {(quickPresets.length > 0 || advancedPresets.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Tier 1: Top Common Quick Chips */}
                      {quickPresets.map((preset) => {
                        const isSelected = selectedIds.has(preset.id);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => togglePreset(organ.id, preset)}
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              isSelected
                                ? 'border-red-600 bg-red-600 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-red-300 hover:text-red-700'
                            }`}
                          >
                            {preset.label}
                            {preset.isCustom ? ' ★' : ''}
                          </button>
                        );
                      })}

                      {/* Active Advanced Pathologies (shown inline as removable selected chips) */}
                      {selectedAdvancedPresets.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={true}
                          onClick={() => togglePreset(organ.id, preset)}
                          title="Click to remove advanced pathology"
                          className="inline-flex items-center gap-1 rounded-md border border-red-700 bg-red-600 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-red-700 whitespace-nowrap cursor-pointer"
                        >
                          <span>{preset.label}</span>
                          <X className="h-3 w-3 opacity-85" />
                        </button>
                      ))}

                      {/* Tier 2: Searchable "+ More Pathologies..." Dropdown */}
                      {advancedPresets.length > 0 && (
                        <AdvancedPathologyDropdown
                          organId={organ.id}
                          organLabel={organ.label}
                          advancedPresets={advancedPresets}
                          selectedPresetIds={selectedIds}
                          onSelectPreset={(preset) => togglePreset(organ.id, preset)}
                        />
                      )}
                    </div>
                  )}

                  {/* Active Preset Dynamic Parameter Inputs (Inline right below chips) */}
                  {state.selectedPresets.map((sp) => {
                    const preset = mergedPresets.find((p) => p.id === sp.presetId);
                    if (!preset || !preset.fields || preset.fields.length === 0) return null;
                    return (
                      <div
                        key={sp.presetId}
                        data-testid={`preset-params-${preset.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200/80 bg-white px-3 py-2"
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
                                      organ.id,
                                      preset.id,
                                      field.key,
                                      e.target.value
                                    )
                                  }
                                  className="h-7 rounded border border-slate-300 bg-slate-50 px-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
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
                                        organ.id,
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
                                    } border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none ${
                                      field.unit ? 'rounded-l border-r-0' : 'rounded'
                                    }`}
                                  />
                                  {field.unit && (
                                    <span className="inline-flex h-7 items-center rounded-r border border-slate-300 bg-slate-100 px-1.5 text-[11px] font-medium text-slate-600">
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
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}

                  {/* Custom Finding & Diagnosis Inputs + Save to My Presets + AI Polish */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-7">
                      <label
                        htmlFor={`custom-finding-${organ.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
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
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-5 flex flex-col justify-between gap-1.5">
                      <div>
                        <label
                          htmlFor={`custom-imp-${organ.id}`}
                          className="block text-xs font-medium text-slate-600 mb-1"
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
                          className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!state.customFinding.trim()}
                          onClick={() => handleSavePreset(organ, state)}
                          className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 disabled:opacity-40 cursor-pointer"
                        >
                          {savedPresetOrganId === organ.id ? (
                            <>
                              <Check className="h-3 w-3 text-teal-700" />
                              Saved Preset
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-3 w-3" />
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
                          className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2 text-xs font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-40 cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3" />
                          {polishingOrganId === organ.id ? 'Polishing...' : 'AI Polish'}
                        </button>
                      </div>
                    </div>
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
