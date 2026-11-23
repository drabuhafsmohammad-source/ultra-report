import React, { useState } from 'react';
import { RotateCcw, Sparkles, Edit3 } from 'lucide-react';
import { QUICK_ADVICE_CHIPS } from '../data/templates';

interface ImpressionEditorProps {
  autoImpressionText: string;
  impressionOverride: string | null;
  onChangeImpressionOverride: (val: string | null) => void;
  findingsManualOverride: string | null;
  onChangeFindingsManualOverride: (val: string | null) => void;
  generatedFindingsPlainText: string;
  adviceList: string[];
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
  onToggleAdvice,
  customAdvice,
  onChangeCustomAdvice,
  onPolishText,
  isOnline,
}) => {
  const [polishing, setPolishing] = useState(false);
  const [showManualFindings, setShowManualFindings] = useState(findingsManualOverride !== null);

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
    <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
      {/* Impression Header & Textarea */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900">Impression</h2>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500">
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
              className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-xs font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-40 cursor-pointer"
            >
              <Sparkles className="h-3 w-3" />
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
          className="mt-2.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 leading-relaxed focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
        />
      </div>

      {/* 1-Click Quick Advice Chips */}
      <div>
        <div className="text-xs font-semibold text-slate-700 mb-2">Quick Advice</div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_ADVICE_CHIPS.map((chip) => {
            const active = adviceList.includes(chip);
            return (
              <button
                key={chip}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleAdvice(chip)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5">
          <label htmlFor="custom-advice" className="sr-only">
            Additional custom advice
          </label>
          <input
            id="custom-advice"
            type="text"
            value={customAdvice}
            onChange={(e) => onChangeCustomAdvice(e.target.value)}
            placeholder="Add custom advice note (optional)..."
            className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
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
            className="mt-2 w-full rounded-md border border-amber-300 bg-amber-50/30 px-3 py-2 text-xs font-mono text-slate-900 leading-relaxed focus:border-teal-600 focus:outline-none"
          />
        )}
      </div>
    </section>
  );
};
