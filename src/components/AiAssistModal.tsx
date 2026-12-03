import React, { useState } from 'react';
import { X, Sparkles, WifiOff, Loader2, ShieldAlert, KeyRound } from 'lucide-react';
import type { OrganDefinition, PatientSex, ScanTemplate } from '../types/usg';
import { parseLocalShorthand, type LocalParseResult } from '../utils/shorthandParser';
import { loadPersonalGeminiKey, runByokQuickFill, type AiQuickFillUpdate } from '../utils/aiClient';

export type { AiQuickFillUpdate };

interface AiAssistModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOnline: boolean;
  template: ScanTemplate;
  visibleOrgans: OrganDefinition[];
  patientSex: PatientSex;
  scanDate: string;
  onApplyLocalParse: (result: LocalParseResult) => void;
  onApplyQuickFill: (updates: AiQuickFillUpdate[], suggestedAdvice: string[]) => void;
  onOpenAiKeySettings?: () => void;
}

const EXAMPLE_NOTES = [
  'Grade 2 fatty liver, 12 mm gallstone with normal wall, rest normal.',
  'Rt ovary 4.5cm hemorrhagic cyst, mild free fluid in POD, rest normal.',
  'Rt kidney lower pole 7mm calculus with mild hydronephrosis, prostate 42g Gr II.',
];

export const AiAssistModal: React.FC<AiAssistModalProps> = ({
  isOpen,
  onClose,
  isOnline,
  template,
  visibleOrgans,
  patientSex,
  scanDate,
  onApplyLocalParse,
  onApplyQuickFill,
  onOpenAiKeySettings,
}) => {
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;
  const hasPersonalKey = Boolean(loadPersonalGeminiKey());

  const handleRunQuickFill = async () => {
    const trimmed = notes.trim();
    if (!trimmed) return;
    setError('');

    // Zero-latency local shorthand parse first (0ms, 0 API quota)
    const local = parseLocalShorthand({
      input: trimmed,
      template,
      visibleOrgans,
      patientSex,
      scanDate,
    });
    if (local.confident) {
      onApplyLocalParse(local);
      setNotes('');
      onClose();
      return;
    }

    if (!isOnline) {
      if (local.matched) {
        onApplyLocalParse(local);
        setNotes('');
        onClose();
      } else {
        setError('Offline mode: unrecognized shorthand. Use standard abbreviations like "fl2 gs12" or Quick Macros.');
      }
      return;
    }

    setLoading(true);
    try {
      const data = await runByokQuickFill({
        notes: trimmed,
        templateName: template.name,
        patientSex,
        organs: visibleOrgans.map((o) => ({
          id: o.id,
          label: o.label,
          normalSummary: o.normalCompact,
        })),
      });
      onApplyQuickFill(data.organUpdates, data.suggestedAdvice);
      setNotes('');
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'BYOK_KEY_MISSING') {
        setError('Add your free Personal Gemini API Key in Settings → AI Key (30-sec setup) to run AI Quick Fill.');
      } else {
        setError(msg || 'Network error while connecting to Gemini API. Core reporting and local shorthand work 100% offline.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-assist-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal-700" />
            <h2 id="ai-assist-title" className="font-display text-base font-bold text-slate-900">
              AI Quick Fill
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close AI Assist"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!isOnline ? (
            <div className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>
                You are currently offline. AI Quick Fill is disabled automatically while all structured reporting, presets, calculators, and printing remain 100% available.
              </span>
            </div>
          ) : (
            <>
              <p className="text-xs text-slate-600 leading-relaxed">
                Type rough shorthand notes for <strong>{template.name}</strong>. AI maps abnormal findings and measurements to structured organ fields and updates the impression automatically.
              </p>

              <div
                role="note"
                className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>Patient Privacy Guard:</strong> Do not enter patient names, phone numbers, addresses, or Ref/IDs in AI notes. Enter only anonymized ultrasound findings and measurements.
                </span>
              </div>

              {!hasPersonalKey && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-900">
                  <span className="flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                    <span>Need AI structuring? Add your free Personal Gemini API Key (30-sec setup).</span>
                  </span>
                  {onOpenAiKeySettings && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAiKeySettings();
                      }}
                      className="rounded bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800 cursor-pointer"
                    >
                      Add Free Key
                    </button>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="ai-rough-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Rough Clinical Notes
                </label>
                <textarea
                  id="ai-rough-notes"
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder='e.g. "Rt ovary 4.5cm hemorrhagic cyst, mild free fluid in POD, rest normal"'
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-500">Quick Examples</span>
                <div className="flex flex-col gap-1">
                  {EXAMPLE_NOTES.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setNotes(ex)}
                      className="text-left rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 hover:border-teal-600 hover:bg-teal-50/40 cursor-pointer"
                    >
                      &ldquo;{ex}&rdquo;
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!isOnline || loading || !notes.trim()}
            onClick={handleRunQuickFill}
            className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-45 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Structuring...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Fill Structured Report
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
