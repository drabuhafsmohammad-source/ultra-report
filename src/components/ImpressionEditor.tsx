import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ClipboardCheck, Edit3, Plus, RotateCcw, Sparkles, X } from 'lucide-react';
import { QUICK_ADVICE_CHIPS } from '../data/templates';

interface ImpressionEditorProps {
  autoImpressionText: string;
  impressionOverride: string | null;
  onChangeImpressionOverride: (val: string | null) => void;
  findingsManualOverride: string | null;
  onChangeFindingsManualOverride: (val: string | null) => void;
  generatedFindingsPlainText: string;
  adviceList: string[];
  recommendedAdvice?: string[];
  onToggleAdvice: (chip: string) => void;
  customAdvice: string;
  onChangeCustomAdvice: (val: string) => void;
  onPolishText: (text: string, mode: 'finding' | 'impression') => Promise<string | null>;
  isOnline: boolean;
}

export const ImpressionEditor: React.FC<ImpressionEditorProps> = ({
  autoImpressionText,
  impressionOverride,
  onChangeImpressionOverride,
  findingsManualOverride,
  onChangeFindingsManualOverride,
  generatedFindingsPlainText,
  adviceList,
  recommendedAdvice = [],
  onToggleAdvice,
  customAdvice,
  onChangeCustomAdvice,
  onPolishText,
  isOnline,
}) => {
  const [polishing, setPolishing] = useState(false);
  const [showManualFindings, setShowManualFindings] = useState(findingsManualOverride !== null);
  const [adviceMenuOpen, setAdviceMenuOpen] = useState(false);
  const adviceMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!adviceMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (adviceMenuRef.current && !adviceMenuRef.current.contains(e.target as Node)) {
        setAdviceMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAdviceMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [adviceMenuOpen]);

  const displayedImpression =
    impressionOverride !== null ? impressionOverride : autoImpressionText;

  const handlePolishImpression = async () => {
    if (!displayedImpression.trim()) return;
    setPolishing(true);
    try {
      const polished = await onPolishText(displayedImpression, 'impression');
      if (polished) {
        onChangeImpressionOverride(polished);
      }
    } finally {
      setPolishing(false);
    }
  };

  const handleToggleManualFindings = () => {
    if (showManualFindings) {
      setShowManualFindings(false);
      onChangeFindingsManualOverride(null);
    } else {
      setShowManualFindings(true);
      onChangeFindingsManualOverride(findingsManualOverride ?? generatedFindingsPlainText);
    }
  };

  return (
    <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-900/5">
      {/* Slim Colourful Top Accent Strip */}
      <div className="h-[3px] w-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500" />

      <div className="p-4 space-y-4">
        {/* Impression Header & Textarea */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-xs">
                <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <h2 className="font-display text-sm font-bold text-slate-900">Impression &amp; Advice</h2>
              <span className="text-xs text-slate-300" aria-hidden="true">·</span>
              <span className="text-xs font-medium text-amber-700">
                {impressionOverride !== null ? 'Manual edit active' : 'Auto-generated'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {impressionOverride !== null && (
                <button
                  type="button"
                  onClick={() => onChangeImpressionOverride(null)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset to Auto
                </button>
              )}
              <button
                type="button"
                disabled={!isOnline || polishing || !displayedImpression.trim()}
                onClick={handlePolishImpression}
                title={isOnline ? 'Polish impression into standard radiology language' : 'Offline — AI Polish unavailable'}
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-gradient-to-r from-violet-50 to-indigo-50 px-2.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/80 hover:from-violet-100 hover:to-indigo-100 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Sparkles className="h-3 w-3 text-indigo-600" />
                {polishing ? 'Polishing...' : 'AI Polish'}
              </button>
            </div>
          </div>

          <label htmlFor="impression-textarea" className="sr-only">
            Report Impression
          </label>
          <textarea
            id="impression-textarea"
            rows={3}
            value={displayedImpression}
            onChange={(e) => onChangeImpressionOverride(e.target.value)}
            className="mt-2.5 w-full rounded-lg border border-amber-200/80 bg-amber-50/25 px-3 py-2 text-sm font-medium text-slate-900 leading-relaxed focus:border-amber-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
          />
        </div>

        {/* Quick Advice Dropdown Selector + Active Selected Pills */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-700">Advice</span>
              {adviceList.length === 0 && !customAdvice.trim() && (
                <span className="text-[11px] text-slate-400">None selected</span>
              )}
            </div>

            <div ref={adviceMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={adviceMenuOpen}
                data-testid="quick-advice-dropdown-btn"
                onClick={() => setAdviceMenuOpen((prev) => !prev)}
                className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  adviceMenuOpen || adviceList.length > 0
                    ? 'border-teal-600/60 bg-teal-50/70 text-teal-800'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-cyan-400 hover:bg-cyan-50/40 hover:text-teal-900'
                }`}
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Add Advice</span>
                {adviceList.length > 0 && (
                  <span className="ml-0.5 rounded bg-teal-700 px-1 text-[10px] font-bold text-white tabular-nums">
                    {adviceList.length}
                  </span>
                )}
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${adviceMenuOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {adviceMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Quick Advice Options"
                  data-testid="quick-advice-menu"
                  className="absolute right-0 bottom-full mb-1.5 z-30 w-72 sm:w-80 overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-slate-900/10"
                >
                  <div className="max-h-56 overflow-y-auto p-1 clinical-scroll">
                    {QUICK_ADVICE_CHIPS.map((chip) => {
                      const active = adviceList.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => onToggleAdvice(chip)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-teal-50 font-semibold text-teal-900'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="leading-snug">{chip}</span>
                          {active && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {recommendedAdvice.filter((a) => !adviceList.includes(a)).length > 0 && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-teal-800">Suggested:</span>
              {recommendedAdvice
                .filter((a) => !adviceList.includes(a))
                .map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => onToggleAdvice(sug)}
                    className="inline-flex items-center gap-1 rounded-md border border-dashed border-teal-400 bg-teal-50/70 px-2 py-0.5 text-[11px] font-medium text-teal-900 hover:bg-teal-100 cursor-pointer"
                  >
                    <Plus className="h-2.5 w-2.5 text-teal-700" aria-hidden="true" />
                    <span>{sug}</span>
                  </button>
                ))}
            </div>
          )}

          {adviceList.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {adviceList.map((chip) => (
                <span
                  key={chip}
                  className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-teal-600 to-cyan-600 pl-2.5 pr-1.5 py-1 text-xs font-medium text-white shadow-xs"
                >
                  <span>{chip}</span>
                  <button
                    type="button"
                    aria-label={`Remove advice: ${chip}`}
                    onClick={() => onToggleAdvice(chip)}
                    className="rounded p-0.5 text-white/80 hover:bg-white/20 hover:text-white cursor-pointer"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div>
            <label htmlFor="custom-advice" className="sr-only">
              Additional custom advice
            </label>
            <input
              id="custom-advice"
              type="text"
              value={customAdvice}
              onChange={(e) => onChangeCustomAdvice(e.target.value)}
              placeholder="Add custom advice note (optional)..."
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>
        </div>

        {/* Optional Direct Free-Text Findings Override */}
        <div className="border-t border-slate-100 pt-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handleToggleManualFindings}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-800 cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
              {showManualFindings
                ? 'Revert to structured organ findings'
                : 'Directly edit full findings text (manual override)'}
            </button>
            {showManualFindings && (
              <span className="text-xs text-amber-700 font-medium">Manual findings override active</span>
            )}
          </div>

          {showManualFindings && (
            <textarea
              aria-label="Manual Findings Text Override"
              rows={6}
              value={findingsManualOverride ?? ''}
              onChange={(e) => onChangeFindingsManualOverride(e.target.value)}
              className="mt-2 w-full rounded-lg border border-amber-300 bg-amber-50/30 px-3 py-2 text-xs font-mono text-slate-900 leading-relaxed focus:border-teal-600 focus:outline-none"
            />
          )}
        </div>
      </div>
    </section>
  );
};
