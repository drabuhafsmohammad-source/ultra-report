import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2,
  Mic,
  MicOff,
  Search,
  Zap,
  CheckCircle2,
  AlertCircle,
  LayoutTemplate,
  UserRound,
  Sparkles,
  CornerDownLeft,
  X,
  FileCheck2,
  Stethoscope,
} from 'lucide-react';
import type {
  CustomPresetRecord,
  OrganDefinition,
  PatientSex,
  SavedReportRecord,
  ScanTemplate,
} from '../types/usg';
import { parseLocalShorthand, type LocalParseResult } from '../utils/shorthandParser';
import {
  isSubstantialFreeTextClinicalNote,
  searchDiseasesLocally,
  searchHistoryReportsLocally,
  searchMacrosLocally,
  searchTemplatesLocally,
  type DiseaseSearchSuggestion,
} from '../utils/smartSearch';
import { getMacrosForTemplate, type QuickMacro } from '../data/quickMacros';
import { formatDisplayDate } from '../utils/biometry';
import { loadPersonalGeminiKey, runByokQuickFill } from '../utils/aiClient';
import type { AiQuickFillUpdate } from './AiAssistModal';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

type CommandSuggestionItem =
  | {
      id: string;
      kind: 'select_disease';
      title: string;
      subtitle: string;
      disease: DiseaseSearchSuggestion;
    }
  | {
      id: string;
      kind: 'local_shorthand';
      title: string;
      subtitle: string;
      result: LocalParseResult;
    }
  | {
      id: string;
      kind: 'switch_template';
      title: string;
      subtitle: string;
      template: ScanTemplate;
      isCurrent: boolean;
    }
  | {
      id: string;
      kind: 'open_report';
      title: string;
      subtitle: string;
      record: SavedReportRecord;
    }
  | {
      id: string;
      kind: 'apply_macro';
      title: string;
      subtitle: string;
      macro: QuickMacro;
      isActive: boolean;
    }
  | {
      id: string;
      kind: 'ask_ai';
      title: string;
      subtitle: string;
      query: string;
    };

interface QuickCommandBarProps {
  template: ScanTemplate;
  allTemplates: ScanTemplate[];
  onSelectTemplate: (templateId: string) => void;
  reports: SavedReportRecord[];
  onOpenHistoryReport: (record: SavedReportRecord) => void;
  visibleOrgans: OrganDefinition[];
  customPresets?: CustomPresetRecord[];
  patientSex: PatientSex;
  scanDate: string;
  isOnline: boolean;
  activeMacroId: string | null;
  onSelectDiseaseSuggestion?: (disease: DiseaseSearchSuggestion) => void;
  onApplyLocalParse: (result: LocalParseResult) => void;
  onApplyAiFallback: (
    updates: AiQuickFillUpdate[],
    suggestedAdvice: string[],
    modelUsed?: string
  ) => void;
  onApplyMacro: (macro: QuickMacro) => void;
  /** True when user pressed Tab from Sex straight into Quick Bar */
  cameFromSex: boolean;
  onClearCameFromSex: () => void;
  onReturnToSex: () => void;
  onTabExitAfterSex: () => void;
  onOpenAiKeySettings?: () => void;
}

export const QuickCommandBar: React.FC<QuickCommandBarProps> = ({
  template,
  allTemplates,
  onSelectTemplate,
  reports,
  onOpenHistoryReport,
  visibleOrgans,
  customPresets,
  patientSex,
  scanDate,
  isOnline,
  activeMacroId,
  onSelectDiseaseSuggestion,
  onApplyLocalParse,
  onApplyAiFallback,
  onApplyMacro,
  cameFromSex,
  onClearCameFromSex,
  onReturnToSex,
  onTabExitAfterSex,
  onOpenAiKeySettings,
}) => {
  const [command, setCommand] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [listening, setListening] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    tone: 'ok' | 'warn';
    text: string;
    showAiKeyAction?: boolean;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const macros = useMemo(() => getMacrosForTemplate(template.id), [template.id]);

  // Live 0ms computation across local shorthand, templates, history patients, and quick macros
  const trimmedQuery = command.trim();

  const liveLocalParse = useMemo(() => {
    if (!trimmedQuery) return null;
    return parseLocalShorthand({
      input: trimmedQuery,
      template,
      visibleOrgans,
      patientSex,
      scanDate,
    });
  }, [trimmedQuery, template, visibleOrgans, patientSex, scanDate]);

  const matchedDiseases = useMemo(
    () =>
      searchDiseasesLocally({
        rawQuery: trimmedQuery,
        activeTemplate: template,
        visibleOrgans,
        allTemplates,
        customPresets,
      }),
    [trimmedQuery, template, visibleOrgans, allTemplates, customPresets]
  );

  const matchedTemplates = useMemo(
    () => searchTemplatesLocally(trimmedQuery, allTemplates),
    [trimmedQuery, allTemplates]
  );

  const matchedReports = useMemo(
    () => searchHistoryReportsLocally(trimmedQuery, reports),
    [trimmedQuery, reports]
  );

  const matchedMacros = useMemo(
    () => searchMacrosLocally(trimmedQuery, macros),
    [trimmedQuery, macros]
  );

  const suggestions = useMemo<CommandSuggestionItem[]>(() => {
    const items: CommandSuggestionItem[] = [];

    if (!trimmedQuery) {
      for (const macro of macros) {
        items.push({
          id: `macro-${macro.id}`,
          kind: 'apply_macro',
          title: macro.label,
          subtitle: macro.description,
          macro,
          isActive: activeMacroId === macro.id,
        });
      }
      return items;
    }

    const currentDiseases = matchedDiseases.filter((d) => d.isCurrentTemplate);
    const crossDiseases = matchedDiseases.filter((d) => !d.isCurrentTemplate);
    const hasNumericOrMultiShorthand =
      Boolean(liveLocalParse?.confident) &&
      (/\d/.test(trimmedQuery) ||
        trimmedQuery.includes(',') ||
        trimmedQuery.includes('+') ||
        (liveLocalParse?.summaryParts.length ?? 0) > 1);

    // 1. If user typed multi-shorthand or measurement shorthand (e.g. "fl2 gs12", "crl 24"), show instant parse first
    if (hasNumericOrMultiShorthand && liveLocalParse) {
      items.push({
        id: 'local-confident',
        kind: 'local_shorthand',
        title: `Apply Findings: ${liveLocalParse.summaryParts.join(' · ') || 'Update Report'}`,
        subtitle: 'Instant 0ms clinical shorthand',
        result: liveLocalParse,
      });
    }

    // 2. 2-Letter Instant Disease Suggestions in current template (Top priority for 2+ character queries!)
    for (const d of currentDiseases) {
      const fieldHints = (d.preset.fields ?? []).map((f) => f.label).join(', ');
      items.push({
        id: `dis-${d.id}`,
        kind: 'select_disease',
        title: d.preset.label,
        subtitle: `${d.organLabel}${fieldHints ? ` · Inputs: ${fieldHints}` : ' · 1-Click Add'}`,
        disease: d,
      });
    }

    // 3. Single-keyword confident local shorthand (if not already shown above and no direct disease matched)
    if (liveLocalParse?.confident && !hasNumericOrMultiShorthand && currentDiseases.length === 0) {
      items.push({
        id: 'local-confident',
        kind: 'local_shorthand',
        title: `Apply Findings: ${liveLocalParse.summaryParts.join(' · ') || 'Update Report'}`,
        subtitle: 'Instant 0ms local clinical parser',
        result: liveLocalParse,
      });
    }

    // 4. Cross-template disease matches (switches template + adds disease in 1 click)
    for (const d of crossDiseases.slice(0, 4)) {
      items.push({
        id: `dis-cross-${d.id}`,
        kind: 'select_disease',
        title: `${d.preset.label}`,
        subtitle: `Switch to ${d.templateShortTitle} → ${d.organLabel}`,
        disease: d,
      });
    }

    // 2. Instant template switches
    for (const tpl of matchedTemplates) {
      items.push({
        id: `tpl-${tpl.id}`,
        kind: 'switch_template',
        title: `Switch Template: ${tpl.shortTitle}`,
        subtitle: `${tpl.category} · ${tpl.organs.length} sections`,
        template: tpl,
        isCurrent: tpl.id === template.id,
      });
    }

    // 3. Matching saved patient records from History
    for (const rec of matchedReports) {
      const pidPart = rec.patient.patientId ? `${rec.patient.patientId} · ` : '';
      items.push({
        id: `rpt-${rec.id}`,
        kind: 'open_report',
        title: `Open Report: ${rec.patient.name || 'Unnamed Patient'}`,
        subtitle: `${pidPart}${rec.templateName} · ${formatDisplayDate(rec.patient.date)}`,
        record: rec,
      });
    }

    // 4. Matching Quick Macros for active template
    for (const macro of matchedMacros.slice(0, 3)) {
      items.push({
        id: `macro-${macro.id}`,
        kind: 'apply_macro',
        title: `Macro: ${macro.label}`,
        subtitle: macro.description,
        macro,
        isActive: activeMacroId === macro.id,
      });
    }

    // 5. Partial local shorthand match (if not already added as confident)
    if (liveLocalParse && liveLocalParse.matched && !liveLocalParse.confident) {
      items.push({
        id: 'local-partial',
        kind: 'local_shorthand',
        title: `Apply Recognized Findings: ${liveLocalParse.summaryParts.join(' · ')}`,
        subtitle: `Unrecognized: ${liveLocalParse.unmatchedClauses.join(', ')}`,
        result: liveLocalParse,
      });
    }

    // 6. Explicit Cloud AI fallback option (never triggered automatically for names or templates)
    if (trimmedQuery.length >= 3 && !liveLocalParse?.confident) {
      items.push({
        id: 'ask-ai',
        kind: 'ask_ai',
        title: 'Ask AI to Structure Note',
        subtitle: isOnline
          ? `Send "${trimmedQuery.slice(0, 56)}${trimmedQuery.length > 56 ? '…' : ''}" to Gemini AI`
          : 'Offline mode — connect to internet for AI structuring',
        query: trimmedQuery,
      });
    }

    return items;
  }, [
    trimmedQuery,
    macros,
    activeMacroId,
    matchedDiseases,
    liveLocalParse,
    matchedTemplates,
    template.id,
    matchedReports,
    matchedMacros,
    isOnline,
  ]);

  // Reset highlight index when query or suggestions list changes
  useEffect(() => {
    setActiveIndex(0);
  }, [trimmedQuery, template.id]);

  // Close popover on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  const invokeCloudAi = async (noteText: string, partialLocal?: LocalParseResult | null) => {
    if (!isOnline) {
      if (partialLocal?.matched) {
        onApplyLocalParse(partialLocal);
        setCommand('');
        setIsOpen(false);
        setStatusNotice({
          tone: 'warn',
          text: `Applied locally: ${partialLocal.summaryParts.join(', ')}. Remaining text needs internet.`,
        });
      } else {
        setStatusNotice({
          tone: 'warn',
          text: 'Offline mode: shorthand not recognized. Try e.g. "fl2", "fatty liver g2", "gs12", "bph", or "normal pregnancy".',
        });
      }
      return;
    }

    if (!loadPersonalGeminiKey()) {
      if (partialLocal?.matched) {
        onApplyLocalParse(partialLocal);
        setCommand('');
      }
      setIsOpen(false);
      setStatusNotice({
        tone: 'warn',
        text: partialLocal?.matched
          ? `Applied local shorthand (${partialLocal.summaryParts.join(', ')}). Add your free Gemini Key in Settings → AI Key for full AI notes.`
          : 'No Personal Gemini Key set. Add your free key in Settings → AI Key (30 sec), or use 0ms shorthand.',
        showAiKeyAction: true,
      });
      return;
    }

    setLoadingAi(true);
    setIsOpen(false);
    try {
      const data = await runByokQuickFill({
        notes: noteText,
        templateName: template.name,
        patientSex,
        organs: visibleOrgans.map((o) => ({
          id: o.id,
          label: o.label,
          normalSummary: o.normalCompact,
        })),
      });

      onApplyAiFallback(data.organUpdates, data.suggestedAdvice, data.modelUsed);
      setCommand('');
      setStatusNotice({
        tone: 'ok',
        text: `AI structured ${data.organUpdates.length} organ finding(s) via your personal key.`,
      });
    } catch (err) {
      if (partialLocal?.matched) {
        onApplyLocalParse(partialLocal);
        setCommand('');
      }
      const errMsg = err instanceof Error ? err.message : '';
      setStatusNotice({
        tone: 'warn',
        text:
          errMsg ||
          'Could not reach Gemini API with your personal key. Continue seamlessly with local shorthand or Quick Macros.',
      });
    } finally {
      setLoadingAi(false);
    }
  };

  const executeSuggestion = (item: CommandSuggestionItem) => {
    setStatusNotice(null);
    if (item.kind === 'select_disease') {
      onSelectDiseaseSuggestion?.(item.disease);
      setCommand('');
      setIsOpen(false);
      setStatusNotice({
        tone: 'ok',
        text: item.disease.isCurrentTemplate
          ? `Added ${item.disease.preset.label} under ${item.disease.organLabel}`
          : `Switched to ${item.disease.templateShortTitle} & added ${item.disease.preset.label}`,
      });
      return;
    }

    if (item.kind === 'local_shorthand') {
      onApplyLocalParse(item.result);
      setCommand('');
      setIsOpen(false);
      setStatusNotice({
        tone: 'ok',
        text: `Applied locally (0ms): ${item.result.summaryParts.join(' · ') || 'Report updated'}`,
      });
      return;
    }

    if (item.kind === 'switch_template') {
      onSelectTemplate(item.template.id);
      setCommand('');
      setIsOpen(false);
      setStatusNotice({
        tone: 'ok',
        text: `Switched report template to ${item.template.shortTitle}`,
      });
      return;
    }

    if (item.kind === 'open_report') {
      onOpenHistoryReport(item.record);
      setCommand('');
      setIsOpen(false);
      setStatusNotice({
        tone: 'ok',
        text: `Opened report for ${item.record.patient.name || 'patient'}`,
      });
      return;
    }

    if (item.kind === 'apply_macro') {
      onApplyMacro(item.macro);
      setCommand('');
      setIsOpen(false);
      setStatusNotice({
        tone: 'ok',
        text: `Applied macro: ${item.macro.label}`,
      });
      return;
    }

    if (item.kind === 'ask_ai') {
      void invokeCloudAi(item.query, liveLocalParse);
    }
  };

  const handleSubmitCommand = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    setStatusNotice(null);

    // 1. If popover is open and user highlighted a specific Disease / Template / History / Macro suggestion, execute it immediately!
    const highlighted = suggestions[activeIndex];
    if (isOpen && highlighted && highlighted.kind === 'select_disease') {
      executeSuggestion(highlighted);
      return;
    }

    // 2. Evaluate 0ms local shorthand (e.g. "fl2 gs12", "crl 24", "all normal")
    const local = parseLocalShorthand({
      input: trimmed,
      template,
      visibleOrgans,
      patientSex,
      scanDate,
    });

    if (local.confident) {
      onApplyLocalParse(local);
      setCommand('');
      setIsOpen(false);
      setStatusNotice({
        tone: 'ok',
        text: `Applied locally (0ms): ${local.summaryParts.join(' · ') || 'Report updated'}`,
      });
      return;
    }

    // 3. Direct 2-letter disease match fallback even if popover wasn't navigated
    if (matchedDiseases.length > 0) {
      executeSuggestion({
        id: `dis-${matchedDiseases[0].id}`,
        kind: 'select_disease',
        title: matchedDiseases[0].preset.label,
        subtitle: matchedDiseases[0].organLabel,
        disease: matchedDiseases[0],
      });
      return;
    }

    // 4. Other non-AI suggestion highlighted
    if (isOpen && highlighted && highlighted.kind !== 'ask_ai') {
      executeSuggestion(highlighted);
      return;
    }

    // 3. Direct 0ms matches for templates or saved patient history (never send to Cloud AI!)
    const tpls = searchTemplatesLocally(trimmed, allTemplates);
    if (tpls.length > 0) {
      onSelectTemplate(tpls[0].id);
      setCommand('');
      setIsOpen(false);
      setStatusNotice({
        tone: 'ok',
        text: `Switched report template to ${tpls[0].shortTitle}`,
      });
      return;
    }

    const hist = searchHistoryReportsLocally(trimmed, reports);
    if (hist.length > 0) {
      onOpenHistoryReport(hist[0]);
      setCommand('');
      setIsOpen(false);
      setStatusNotice({
        tone: 'ok',
        text: `Opened report for ${hist[0].patient.name || 'patient'}`,
      });
      return;
    }

    const macroMatches = searchMacrosLocally(trimmed, macros);
    if (macroMatches.length > 0) {
      onApplyMacro(macroMatches[0]);
      setCommand('');
      setIsOpen(false);
      setStatusNotice({
        tone: 'ok',
        text: `Applied macro: ${macroMatches[0].label}`,
      });
      return;
    }

    // 4. Only auto-invoke Cloud AI on Enter for multi-sentence / substantial free-text clinical notes
    if (isSubstantialFreeTextClinicalNote(trimmed)) {
      await invokeCloudAi(trimmed, local);
      return;
    }

    // 5. Short unrecognized query: keep popover open so user can pick "Ask AI to Structure Note" explicitly
    if (local.matched) {
      onApplyLocalParse(local);
      setCommand('');
      setIsOpen(false);
      setStatusNotice({
        tone: 'warn',
        text: `Applied locally: ${local.summaryParts.join(', ')}. Click "Ask AI" for extra free-text.`,
      });
    } else {
      setIsOpen(true);
      setStatusNotice({
        tone: 'warn',
        text: 'No instant local match. Select "Ask AI to Structure Note" below or try shorthand like "fatty liver g2", "gs12", or a template/patient name.',
      });
    }
  };

  const toggleVoice = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setStatusNotice({
        tone: 'warn',
        text: 'Browser voice dictation is unavailable here (use Chrome/Edge or type shorthand directly).',
      });
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      let latestTranscript = '';

      rec.onstart = () => {
        setListening(true);
        setStatusNotice(null);
      };

      rec.onresult = (ev) => {
        let combined = '';
        let hasFinal = false;
        for (let i = 0; i < ev.results.length; i += 1) {
          const r = ev.results[i];
          combined += r[0]?.transcript ?? '';
          if (r.isFinal) hasFinal = true;
        }
        latestTranscript = combined.trim();
        setCommand(latestTranscript);
        if (hasFinal && latestTranscript) {
          void handleSubmitCommand(latestTranscript);
        }
      };

      rec.onerror = (ev) => {
        setListening(false);
        const msg =
          ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
            ? 'Microphone permission denied. Allow mic access or type shorthand.'
            : ev.error === 'no-speech'
              ? 'No speech detected. Try speaking again or type shorthand.'
              : `Voice input stopped (${ev.error}). You can type shorthand anytime.`;
        setStatusNotice({ tone: 'warn', text: msg });
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      setStatusNotice({
        tone: 'warn',
        text: 'Unable to start microphone input in this browser context.',
      });
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) setIsOpen(true);
      if (suggestions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (suggestions.length > 0) {
        setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
      }
      return;
    }
    if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const highlighted = suggestions[activeIndex];
      if (isOpen && highlighted && highlighted.kind === 'ask_ai' && activeIndex > 0) {
        executeSuggestion(highlighted);
      } else if (isOpen && highlighted && !trimmedQuery) {
        executeSuggestion(highlighted);
      } else {
        void handleSubmitCommand(command);
      }
      return;
    }
    if (e.key === 'Tab' && e.shiftKey && cameFromSex) {
      e.preventDefault();
      setIsOpen(false);
      onClearCameFromSex();
      onReturnToSex();
    }
  };

  const handleLastControlKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Tab' && !e.shiftKey && cameFromSex) {
      e.preventDefault();
      setIsOpen(false);
      onClearCameFromSex();
      onTabExitAfterSex();
    }
  };

  return (
    <section
      ref={containerRef}
      aria-label="Universal Smart Command and Search Bar"
      className="relative"
    >
      <div className="rounded-xl bg-gradient-to-r from-teal-400/55 via-cyan-400/50 to-indigo-400/55 p-[1.5px] shadow-sm shadow-cyan-900/10 transition-all focus-within:from-teal-500 focus-within:via-cyan-500 focus-within:to-indigo-500 focus-within:shadow-md focus-within:shadow-cyan-500/20">
        <div className="rounded-[10.5px] bg-white p-1.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmitCommand(command);
            }}
            className="flex items-center gap-1.5"
          >
            <div className="relative flex-1 min-w-0">
              <div className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-teal-500/15 to-cyan-500/20 text-teal-700">
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <input
                ref={inputRef}
                id="quick-command-input"
                type="text"
                role="combobox"
                aria-expanded={isOpen}
                aria-controls="smart-command-listbox"
                aria-autocomplete="list"
                aria-label="Smart command, shorthand, template, or patient search"
                value={command}
                onFocus={() => setIsOpen(true)}
                onChange={(e) => {
                  setCommand(e.target.value);
                  setIsOpen(true);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder='Type 2+ letters to find any disease (e.g. "fa", "ch", "st", "fi") or search patient/template...'
                className="h-9 w-full rounded-lg bg-slate-50/70 pl-10 pr-16 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none"
              />

              {command ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setCommand('');
                    inputRef.current?.focus();
                    setIsOpen(true);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <kbd className="pointer-events-none hidden sm:inline-flex absolute right-2 top-1/2 -translate-y-1/2 items-center rounded-md border border-indigo-200/80 bg-indigo-50/60 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-indigo-600">
                  Ctrl K
                </kbd>
              )}
            </div>

            <button
              type="button"
              onClick={toggleVoice}
              aria-pressed={listening}
              aria-label={listening ? 'Stop voice dictation' : 'Start voice dictation'}
              title={listening ? 'Stop voice dictation' : 'Speak findings (free browser Web Speech)'}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                listening
                  ? 'bg-gradient-to-r from-rose-600 to-red-500 text-white shadow-sm shadow-rose-500/30'
                  : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80 hover:bg-indigo-100'
              }`}
            >
              {listening ? (
                <>
                  <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Listening</span>
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  <span className="hidden sm:inline">Mic</span>
                </>
              )}
            </button>

            <button
              type="submit"
              disabled={loadingAi || !trimmedQuery}
              onKeyDown={handleLastControlKeyDown}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-600 via-cyan-600 to-indigo-600 px-3 text-xs font-semibold text-white shadow-sm shadow-cyan-600/20 hover:brightness-105 disabled:opacity-45 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loadingAi ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>AI...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-amber-200" aria-hidden="true" />
                  <span>Apply</span>
                </>
              )}
            </button>
          </form>

          {/* Always-Visible 1-Click Quick Cases & Clinical Combos Strip */}
          {macros.length > 0 && (
            <div
              className="mt-1.5 flex items-center gap-1 overflow-x-auto pt-1 border-t border-slate-100 pb-0.5 clinical-scroll"
              aria-label={`1-Click Quick Cases for ${template.shortTitle}`}
            >
              <span className="shrink-0 inline-flex items-center gap-1 pr-1 text-[10.5px] font-bold text-teal-800">
                <Zap className="h-3 w-3 text-teal-600" aria-hidden="true" />
                1-Click:
              </span>
              {macros.map((macro) => {
                const active = activeMacroId === macro.id;
                return (
                  <button
                    key={macro.id}
                    type="button"
                    onClick={() => onApplyMacro(macro)}
                    title={macro.description}
                    className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-xs'
                        : macro.id.endsWith('_normal')
                          ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80 hover:bg-emerald-100'
                          : 'bg-slate-100/90 text-slate-700 ring-1 ring-slate-200/70 hover:bg-teal-50 hover:text-teal-900 hover:ring-teal-300'
                    }`}
                  >
                    {macro.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Inline Feedback Notice */}
          {statusNotice && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-1.5 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                statusNotice.tone === 'ok'
                  ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500/20'
                  : 'bg-amber-50 text-amber-900 ring-1 ring-amber-500/25'
              }`}
            >
              {statusNotice.tone === 'ok' ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1 truncate sm:whitespace-normal">{statusNotice.text}</span>
              {statusNotice.showAiKeyAction && onOpenAiKeySettings && (
                <button
                  type="button"
                  onClick={onOpenAiKeySettings}
                  className="shrink-0 rounded bg-amber-700 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  Set AI Key
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live 0ms Universal Suggestion Popover */}
      {isOpen && (
        <div
          id="smart-command-listbox"
          role="listbox"
          data-testid="smart-command-popover"
          aria-label="Smart command suggestions"
          className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-slate-900/10"
        >
          <div className="h-[2.5px] w-full bg-gradient-to-r from-teal-500 via-cyan-500 to-indigo-500" />
          <div className="clinical-scroll max-h-80 overflow-y-auto p-1.5">
            {!trimmedQuery ? (
              <div>
                <div className="flex items-center justify-between px-2.5 pt-1 pb-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                    Quick Macros · {template.shortTitle}
                  </span>
                  <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                    0ms · 1-Click
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {suggestions.map((item, idx) => {
                    if (item.kind !== 'apply_macro') return null;
                    const focused = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={focused}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          executeSuggestion(item);
                        }}
                        className={`flex items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          item.isActive
                            ? 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-xs'
                            : focused
                              ? 'bg-gradient-to-r from-teal-50 to-cyan-50/70 text-teal-950 ring-1 ring-teal-500/20'
                              : 'text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{item.title}</div>
                          <div
                            className={`text-[11px] truncate ${
                              item.isActive ? 'text-teal-100' : 'text-slate-500'
                            }`}
                          >
                            {item.subtitle}
                          </div>
                        </div>
                        <Zap
                          className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                            item.isActive ? 'text-amber-200' : 'text-teal-600'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : suggestions.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-500">
                Type a pathology (e.g. &ldquo;fatty liver g2&rdquo;), template name, or patient name.
              </div>
            ) : (
              <div className="space-y-0.5">
                {suggestions.map((item, idx) => {
                  const focused = idx === activeIndex;
                  const Icon =
                    item.kind === 'select_disease'
                      ? Stethoscope
                      : item.kind === 'local_shorthand'
                        ? Zap
                        : item.kind === 'switch_template'
                          ? LayoutTemplate
                          : item.kind === 'open_report'
                            ? UserRound
                            : item.kind === 'apply_macro'
                              ? FileCheck2
                              : Sparkles;
                  const iconBoxClass =
                    item.kind === 'select_disease'
                      ? item.disease.isCurrentTemplate
                        ? 'bg-rose-100/90 text-rose-700 ring-rose-200/80'
                        : 'bg-indigo-100/90 text-indigo-700 ring-indigo-200/80'
                      : item.kind === 'local_shorthand'
                        ? 'bg-emerald-100/90 text-emerald-700 ring-emerald-200/80'
                        : item.kind === 'apply_macro'
                          ? 'bg-teal-100/90 text-teal-700 ring-teal-200/80'
                          : item.kind === 'switch_template'
                            ? 'bg-violet-100/90 text-violet-700 ring-violet-200/80'
                            : item.kind === 'open_report'
                              ? 'bg-sky-100/90 text-sky-700 ring-sky-200/80'
                              : 'bg-amber-100/90 text-amber-700 ring-amber-200/80';

                  const tagInfo =
                    item.kind === 'select_disease'
                      ? item.disease.isCurrentTemplate
                        ? {
                            label: item.disease.organLabel,
                            cls: 'bg-rose-50 text-rose-700 ring-rose-200/80',
                          }
                        : {
                            label: item.disease.templateShortTitle,
                            cls: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
                          }
                      : item.kind === 'switch_template'
                      ? {
                          label: item.isCurrent ? 'Active' : 'Template',
                          cls: item.isCurrent
                            ? 'bg-emerald-100 text-emerald-800 ring-emerald-200'
                            : 'bg-violet-50 text-violet-700 ring-violet-200/80',
                        }
                      : item.kind === 'open_report'
                        ? {
                            label: 'History',
                            cls: 'bg-sky-50 text-sky-700 ring-sky-200/80',
                          }
                        : item.kind === 'apply_macro'
                          ? {
                              label: 'Macro',
                              cls: 'bg-teal-50 text-teal-700 ring-teal-200/80',
                            }
                          : item.kind === 'ask_ai'
                            ? {
                                label: 'Cloud AI',
                                cls: 'bg-amber-50 text-amber-700 ring-amber-200/80',
                              }
                            : {
                                label: '0ms',
                                cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
                              };

                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={focused}
                      data-testid={`smart-option-${item.kind}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        executeSuggestion(item);
                      }}
                      className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        focused
                          ? 'bg-gradient-to-r from-cyan-50/90 to-indigo-50/60 text-slate-950 ring-1 ring-cyan-500/20'
                          : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ring-1 ${iconBoxClass}`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{item.title}</div>
                          <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ring-1 whitespace-nowrap ${tagInfo.cls}`}
                        >
                          {tagInfo.label}
                        </span>
                        {focused && (
                          <CornerDownLeft className="h-3 w-3 text-teal-600" aria-hidden="true" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-gradient-to-r from-slate-50 via-cyan-50/40 to-indigo-50/40 px-3 py-1.5 text-[11px] text-slate-500">
            <span>
              Try: <span className="font-mono-tabular font-medium text-teal-800">fatty liver g2</span> ·{' '}
              <span className="font-mono-tabular font-medium text-teal-800">fl2 gs12</span> ·{' '}
              <span className="font-mono-tabular font-medium text-violet-700">KUB</span> · patient name
            </span>
            <span className="hidden sm:inline text-slate-400">↑↓ navigate · Enter apply · Esc close</span>
          </div>
        </div>
      )}
    </section>
  );
};
