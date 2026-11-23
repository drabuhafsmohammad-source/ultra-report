import React, { useState } from 'react';
import {
  Printer,
  Save,
  FilePlus2,
  History,
  Settings,
  Sparkles,
  Download,
  WifiOff,
  FileText,
  X,
} from 'lucide-react';
import type { ReportFormat } from '../types/usg';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface TopBarProps {
  format: ReportFormat;
  onFormatChange: (fmt: ReportFormat) => void;
  onPrint: () => void;
  onSaveDraft: () => void;
  onSaveAndNew: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onOpenAiAssist: () => void;
  historyCount: number;
  draftsCount: number;
  isOnline: boolean;
  lastSavedAt: string | null;
  mobileTab: 'edit' | 'preview';
  onMobileTabChange: (tab: 'edit' | 'preview') => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  format,
  onFormatChange,
  onPrint,
  onSaveDraft,
  onSaveAndNew,
  onOpenHistory,
  onOpenSettings,
  onOpenAiAssist,
  historyCount,
  draftsCount,
  isOnline,
  lastSavedAt,
  mobileTab,
  onMobileTabChange,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  return (
    <>
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="flex h-14 items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 lg:px-5">
          {/* Left: Brand Wordmark + Format Switcher */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white shrink-0">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 13h4l2.2-6 3.2 11 2.8-8 1.8 3H21" />
                </svg>
              </div>
              <span className="hidden sm:inline font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
                SonoDesk BD
              </span>
            </div>

            <div className="hidden md:block h-5 w-px bg-slate-200 shrink-0" aria-hidden="true" />

            {/* Format Switcher Dropdown */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <label htmlFor="report-format-select" className="text-xs font-medium text-slate-500 whitespace-nowrap">
                Format
              </label>
              <select
                id="report-format-select"
                aria-label="Report Format"
                value={format}
                onChange={(e) => onFormatChange(e.target.value as ReportFormat)}
                className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                <option value="bd_classic">BD Classic</option>
                <option value="rsna_structured">International Structured (RSNA)</option>
                <option value="compact_bullet">Compact Bullet</option>
              </select>
            </div>

            {lastSavedAt && (
              <span className="hidden xl:inline text-xs text-slate-400 tabular-nums whitespace-nowrap">
                Draft saved {lastSavedAt}
              </span>
            )}
          </div>

          {/* Right: Clinical Actions */}
          <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0">
            {!isOnline && (
              <span
                className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-amber-700 whitespace-nowrap"
                title="Working offline — all reports and settings save locally"
              >
                <WifiOff className="h-3.5 w-3.5" />
                Offline
              </span>
            )}

            <button
              type="button"
              onClick={onOpenAiAssist}
              disabled={!isOnline}
              aria-label="AI Assist"
              title={isOnline ? 'AI Quick Fill & Polish (Gemini)' : 'AI Assist is unavailable while offline'}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 sm:px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-700" />
              <span className="hidden lg:inline">AI Assist</span>
            </button>

            <button
              type="button"
              onClick={onSaveDraft}
              aria-label="Save Draft"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 sm:px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-slate-500" />
              <span className="hidden sm:inline">Save Draft</span>
            </button>

            <button
              type="button"
              onClick={onSaveAndNew}
              aria-label="Save & New"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 sm:px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="h-3.5 w-3.5 text-slate-500" />
              <span className="hidden lg:inline">Save &amp; New</span>
            </button>

            <button
              type="button"
              onClick={onOpenHistory}
              aria-label={`History and Drafts (${historyCount + draftsCount})`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 sm:px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <History className="h-3.5 w-3.5 text-slate-500" />
              <span className="hidden md:inline">History</span>
              <span className="text-slate-400 tabular-nums">{historyCount + draftsCount}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 sm:px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5 text-slate-500" />
              <span className="hidden xl:inline">Settings</span>
            </button>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2.5 text-xs font-medium text-teal-800 hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Install App
              </button>
            )}

            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Install
              </button>
            )}

            <button
              type="button"
              onClick={onPrint}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
              <span className="hidden xl:inline text-teal-200 font-normal">(Ctrl+P)</span>
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Edit vs Preview Tab Switcher + Format */}
        <div className="flex lg:hidden items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-3 py-1.5">
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/80 p-0.5" role="tablist" aria-label="Workspace view">
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'edit'}
              onClick={() => onMobileTabChange('edit')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mobileTab === 'edit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'preview'}
              onClick={() => onMobileTabChange('preview')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mobileTab === 'preview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Printer className="h-3.5 w-3.5" />
              A4 Preview
            </button>
          </div>

          <select
            aria-label="Mobile Report Format"
            value={format}
            onChange={(e) => onFormatChange(e.target.value as ReportFormat)}
            className="h-7 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800"
          >
            <option value="bd_classic">BD Classic</option>
            <option value="rsna_structured">RSNA Structured</option>
            <option value="compact_bullet">Compact Bullet</option>
          </select>
        </div>
      </header>

      {/* iOS Safari Install Guide Modal */}
      {showIOSGuide && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">Install SonoDesk BD</h3>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setShowIOSGuide(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
              1. Tap the <strong>Share</strong> button in your Safari toolbar.
              <br />
              2. Scroll down and tap <strong>Add to Home Screen</strong> to use SonoDesk offline like a native app.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-lg bg-teal-700 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
