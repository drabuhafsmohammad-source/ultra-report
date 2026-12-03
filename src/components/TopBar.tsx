import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Printer,
  ArrowRight,
  Save,
  FilePlus2,
  History,
  Settings,
  Sparkles,
  Download,
  WifiOff,
  FileText,
  X,
  ChevronDown,
  Check,
  Plus,
  Crown,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { AccountRole } from '../types/commercial';
import type {
  AppSettings,
  DoctorProfile,
  ReportFormat,
  ScanTemplate,
} from '../types/usg';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface TopBarProps {
  templates: ScanTemplate[];
  activeTemplate: ScanTemplate;
  onSelectTemplate: (templateId: string) => void;
  onOpenCreateTemplate: () => void;
  settings: AppSettings;
  activeDoctor: DoctorProfile;
  onChangeDoctorId: (id: string) => void;
  format: ReportFormat;
  onFormatChange: (fmt: ReportFormat) => void;
  onPrint: () => void;
  onPrintAndNext: () => void;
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
  accountLabel?: string;
  accountRole?: AccountRole | null;
  onOpenAccount?: () => void;
  onOpenCentreAdmin?: () => void;
  onOpenSuperAdmin?: () => void;
}

function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(?:dr\.?|prof\.?|assoc\.?\s*prof\.?)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getShortDoctorName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return name.trim();
  return `${parts[0]} ${parts[1]}`;
}

export const TopBar: React.FC<TopBarProps> = ({
  templates,
  activeTemplate,
  onSelectTemplate,
  onOpenCreateTemplate,
  settings,
  activeDoctor,
  onChangeDoctorId,
  format,
  onFormatChange,
  onPrint,
  onPrintAndNext,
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
  accountLabel,
  accountRole,
  onOpenAccount,
  onOpenCentreAdmin,
  onOpenSuperAdmin,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [doctorMenuOpen, setDoctorMenuOpen] = useState(false);

  const templateMenuRef = useRef<HTMLDivElement>(null);
  const doctorMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!templateMenuOpen && !doctorMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        templateMenuOpen &&
        templateMenuRef.current &&
        !templateMenuRef.current.contains(e.target as Node)
      ) {
        setTemplateMenuOpen(false);
      }
      if (
        doctorMenuOpen &&
        doctorMenuRef.current &&
        !doctorMenuRef.current.contains(e.target as Node)
      ) {
        setDoctorMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTemplateMenuOpen(false);
        setDoctorMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [templateMenuOpen, doctorMenuOpen]);

  const groupedTemplates = useMemo(() => {
    const order = ['Abdomen & Pelvis', 'Obstetrics', 'Small Parts & Superficial', 'Custom'];
    const map = new Map<string, ScanTemplate[]>();
    for (const label of order) map.set(label, []);

    for (const tpl of templates) {
      const cat =
        tpl.category === 'Obstetrics'
          ? 'Obstetrics'
          : tpl.category === 'Small Parts & Superficial' || tpl.category === 'Small Parts'
            ? 'Small Parts & Superficial'
            : tpl.isCustom
              ? 'Custom'
              : 'Abdomen & Pelvis';
      map.get(cat)?.push(tpl);
    }

    return order
      .map((label) => ({ label, items: map.get(label) ?? [] }))
      .filter((g) => g.items.length > 0);
  }, [templates]);

  const isDiagnosticCenter = settings.profileMode === 'diagnostic_center';

  const getCategoryDotClass = (label: string) => {
    if (label === 'Obstetrics') return 'bg-rose-500';
    if (label === 'Small Parts & Superficial') return 'bg-indigo-500';
    if (label === 'Custom') return 'bg-amber-500';
    return 'bg-teal-500';
  };

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-cyan-400/20 bg-gradient-to-r from-slate-900 via-teal-900 to-cyan-900 text-white shadow-md">
        <div className="flex h-14 items-center justify-between gap-1.5 sm:gap-2.5 px-2.5 sm:px-4 lg:px-5">
          {/* Left Zone: Glowing Brand Wordmark + Frosted Categorized Report Type Dropdown */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-300 via-cyan-400 to-sky-400 text-slate-950 shadow-md shadow-cyan-400/35 ring-1 ring-white/40 shrink-0">
                <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 13h4l2.2-6 3.2 11 2.8-8 1.8 3H21" />
                </svg>
              </div>
              <span className="hidden md:inline font-display text-[15px] font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                Ultra <span className="text-cyan-300">Report</span>
              </span>
            </div>

            <div className="h-5 w-px bg-white/20 shrink-0" aria-hidden="true" />

            {/* Frosted Categorized Report Type Dropdown */}
            <div ref={templateMenuRef} className="relative min-w-0">
              <button
                type="button"
                data-testid="report-type-dropdown-btn"
                aria-haspopup="menu"
                aria-expanded={templateMenuOpen}
                aria-label={`Report Type: ${activeTemplate.shortTitle}`}
                onClick={() => setTemplateMenuOpen((v) => !v)}
                className={`inline-flex h-8 max-w-[132px] sm:max-w-[190px] md:max-w-[215px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-white backdrop-blur-xs transition-all cursor-pointer ${
                  templateMenuOpen
                    ? 'bg-white/25 ring-1 ring-cyan-300/70 shadow-sm'
                    : 'bg-white/15 ring-1 ring-white/20 hover:bg-white/25'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_6px_rgba(110,231,183,0.9)] shrink-0" aria-hidden="true" />
                <span className="truncate">{activeTemplate.shortTitle}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-cyan-200 transition-transform duration-150 ${
                    templateMenuOpen ? 'rotate-180 text-white' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {templateMenuOpen && (
                <div
                  role="menu"
                  aria-label="Select Report Type"
                  data-testid="report-type-dropdown-menu"
                  className="absolute left-0 top-full z-50 mt-2 w-72 sm:w-80 overflow-hidden rounded-xl bg-white text-slate-900 shadow-2xl ring-1 ring-slate-900/15"
                >
                  <div className="h-[3px] w-full bg-gradient-to-r from-teal-500 via-cyan-500 to-indigo-500" />
                  <div className="clinical-scroll max-h-[68vh] overflow-y-auto p-1.5 space-y-2">
                    {groupedTemplates.map((group) => (
                      <div key={group.label}>
                        <div className="flex items-center gap-1.5 px-2.5 pt-1.5 pb-1 text-[11px] font-bold tracking-wide text-slate-400 uppercase">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${getCategoryDotClass(group.label)}`}
                            aria-hidden="true"
                          />
                          {group.label}
                        </div>
                        <div className="space-y-0.5">
                          {group.items.map((tpl) => {
                            const isActive = tpl.id === activeTemplate.id;
                            return (
                              <button
                                key={tpl.id}
                                type="button"
                                role="menuitemradio"
                                aria-checked={isActive}
                                onClick={() => {
                                  onSelectTemplate(tpl.id);
                                  setTemplateMenuOpen(false);
                                }}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                                  isActive
                                    ? 'bg-gradient-to-r from-teal-50 to-cyan-50 text-teal-950 ring-1 ring-teal-500/25'
                                    : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-950'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold truncate">
                                    {tpl.shortTitle}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {tpl.organs.length} sections
                                  </div>
                                </div>
                                {isActive && (
                                  <Check className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-slate-100 bg-slate-50/80 p-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTemplateMenuOpen(false);
                        onOpenCreateTemplate();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50 transition-colors cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Create Custom Template</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {lastSavedAt && (
              <span className="hidden 2xl:inline text-xs text-cyan-200/75 tabular-nums whitespace-nowrap">
                Saved {lastSavedAt}
              </span>
            )}
          </div>

          {/* Right Zone: Frosted Doctor Chip (Diagnostic Center Mode only) + Frosted Glass Actions + Vivid CTAs */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {!isOnline && (
              <span
                className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-1 text-xs font-semibold text-amber-200 ring-1 ring-amber-300/30 whitespace-nowrap"
                title="Working offline — all reports and settings save locally"
              >
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Offline</span>
              </span>
            )}

            {/* Compact Sonologist Avatar Switcher — ONLY in Diagnostic Center Mode */}
            {isDiagnosticCenter && (
              <div ref={doctorMenuRef} className="relative hidden md:block">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={doctorMenuOpen}
                  aria-label={`Active Sonologist: ${activeDoctor.name}`}
                  title={`Reporting as ${activeDoctor.name} — click to switch`}
                  onClick={() => setDoctorMenuOpen((v) => !v)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-1.5 xl:pr-2.5 text-xs font-medium text-white ring-1 ring-white/20 hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-gradient-to-br from-cyan-400 to-teal-400 text-[10px] font-bold text-slate-950 shrink-0">
                    {getInitials(activeDoctor.name)}
                  </span>
                  <span className="hidden xl:inline max-w-[116px] truncate">
                    {getShortDoctorName(activeDoctor.name)}
                  </span>
                </button>

                {doctorMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Switch Reporting Sonologist"
                    className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl bg-white p-1.5 text-slate-900 shadow-2xl ring-1 ring-slate-900/15"
                  >
                    <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                      Reporting Sonologist
                    </div>
                    <div className="space-y-0.5">
                      {settings.doctors.map((doc) => {
                        const selected = doc.id === activeDoctor.id;
                        return (
                          <button
                            key={doc.id}
                            type="button"
                            role="menuitemradio"
                            aria-checked={selected}
                            onClick={() => {
                              onChangeDoctorId(doc.id);
                              setDoctorMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                              selected
                                ? 'bg-teal-50 text-teal-900'
                                : 'text-slate-700 hover:bg-slate-100/80'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{doc.name}</div>
                              <div className="text-[11px] text-slate-500 truncate">{doc.degrees}</div>
                            </div>
                            {selected && <Check className="h-3.5 w-3.5 shrink-0 text-teal-700" />}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-1 border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setDoctorMenuOpen(false);
                          onOpenSettings();
                        }}
                        className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        Manage Profiles in Settings
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onOpenAiAssist}
              disabled={!isOnline}
              aria-label="AI Assist"
              title={isOnline ? 'AI Quick Fill & Polish' : 'AI Assist is unavailable while offline'}
              className="hidden md:inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-2 text-xs font-semibold text-white ring-1 ring-white/20 hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span className="hidden 2xl:inline">AI Assist</span>
            </button>

            <button
              type="button"
              onClick={onSaveDraft}
              aria-label="Save Draft"
              title="Save Draft"
              className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-2 xl:px-2.5 text-xs font-medium text-white ring-1 ring-white/20 hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-cyan-200" aria-hidden="true" />
              <span className="hidden xl:inline">Draft</span>
            </button>

            <button
              type="button"
              onClick={onSaveAndNew}
              aria-label="Save & New"
              title="Save & New Patient (Alt+N)"
              className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-2 xl:px-2.5 text-xs font-medium text-white ring-1 ring-white/20 hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              <span className="hidden xl:inline">Save &amp; New</span>
            </button>

            <button
              type="button"
              onClick={onOpenHistory}
              aria-label={`History and Drafts (${historyCount + draftsCount})`}
              title="Report History & Drafts"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-2 lg:px-2.5 text-xs font-medium text-white ring-1 ring-white/20 hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <History className="h-3.5 w-3.5 text-sky-200" aria-hidden="true" />
              <span className="hidden lg:inline">History</span>
              <span className="text-cyan-200 font-semibold tabular-nums">{historyCount + draftsCount}</span>
            </button>

            {accountRole === 'centre_admin' && onOpenCentreAdmin && (
              <button
                type="button"
                onClick={onOpenCentreAdmin}
                aria-label="Centre Staff Manager"
                title="Manage Diagnostic Centre Staff & Seats"
                className="hidden md:inline-flex h-8 items-center gap-1 rounded-lg bg-indigo-500/25 px-2 text-xs font-semibold text-indigo-100 ring-1 ring-indigo-300/35 hover:bg-indigo-500/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Staff</span>
              </button>
            )}

            {accountRole === 'super_admin' && onOpenSuperAdmin && (
              <button
                type="button"
                onClick={onOpenSuperAdmin}
                aria-label="Super Admin Console"
                title="Open Super Admin Panel"
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-400/25 px-2 text-xs font-bold text-amber-200 ring-1 ring-amber-300/40 hover:bg-amber-400/35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Admin</span>
              </button>
            )}

            {onOpenAccount && (
              <button
                type="button"
                onClick={onOpenAccount}
                aria-label="Account and Plan"
                title="Ultra Report Account, Trial & Plan"
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-white/15 px-2 text-xs font-medium text-white ring-1 ring-white/20 hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                <span className="hidden xl:inline max-w-[115px] truncate">{accountLabel || 'Account'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              title="Center, Doctor, AI Key & Print Settings"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-2 text-xs font-medium text-white ring-1 ring-white/20 hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5 text-cyan-100" aria-hidden="true" />
            </button>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="hidden lg:inline-flex h-8 items-center gap-1.5 rounded-lg bg-cyan-400/20 px-2.5 text-xs font-semibold text-cyan-100 ring-1 ring-cyan-300/35 hover:bg-cyan-400/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Install
              </button>
            )}

            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="hidden lg:inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-2.5 text-xs font-medium text-white ring-1 ring-white/20 hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Install
              </button>
            )}

            <button
              type="button"
              onClick={onPrint}
              aria-label="Print Report"
              title="Print Report (Ctrl+P)"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-teal-500 px-2.5 sm:px-3 text-xs font-semibold text-white shadow-sm shadow-cyan-500/30 ring-1 ring-white/25 hover:from-cyan-400 hover:to-teal-400 focus:outline-none focus:ring-2 focus:ring-cyan-300 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={onPrintAndNext}
              aria-label="Print and Next Patient"
              title="Save, Print & Reset for Next Patient"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 px-2 sm:px-2.5 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/25 ring-1 ring-white/40 hover:brightness-105 focus:outline-none focus:ring-2 focus:ring-amber-300 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="hidden sm:inline">Print &amp; Next</span>
              <span className="sm:hidden">Next</span>
              <ArrowRight className="h-3 w-3 text-slate-900" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Sub-Bar: Frosted Dark Edit vs Preview Segmented Switch + Compact Actions */}
        <div className="flex lg:hidden items-center justify-between gap-1.5 border-t border-white/10 bg-slate-950/35 px-2.5 py-1.5 backdrop-blur-xs">
          <div
            className="flex items-center gap-0.5 rounded-lg bg-white/10 p-0.5 ring-1 ring-white/15 shrink-0"
            role="tablist"
            aria-label="Workspace view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'edit'}
              onClick={() => onMobileTabChange('edit')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mobileTab === 'edit'
                  ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-white shadow-xs'
                  : 'text-cyan-100/80 hover:text-white'
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'preview'}
              onClick={() => onMobileTabChange('preview')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mobileTab === 'preview'
                  ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-white shadow-xs'
                  : 'text-cyan-100/80 hover:text-white'
              }`}
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              A4 Preview
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onSaveDraft}
              aria-label="Save Draft Mobile"
              title="Save Draft"
              className="sm:hidden inline-flex h-7 items-center gap-1 rounded-md bg-white/15 px-2 text-xs font-medium text-white ring-1 ring-white/15"
            >
              <Save className="h-3 w-3 text-cyan-200" aria-hidden="true" />
              Draft
            </button>
            <button
              type="button"
              onClick={onSaveAndNew}
              aria-label="Save & New Mobile"
              title="Save & New"
              className="sm:hidden inline-flex h-7 items-center gap-1 rounded-md bg-white/15 px-2 text-xs font-medium text-white ring-1 ring-white/15"
            >
              <FilePlus2 className="h-3 w-3 text-emerald-300" aria-hidden="true" />
              New
            </button>

            <select
              aria-label="Mobile Report Format"
              value={format}
              onChange={(e) => onFormatChange(e.target.value as ReportFormat)}
              className="h-7 rounded-md bg-white/15 px-2 text-xs font-semibold text-white ring-1 ring-white/20 focus:outline-none focus:ring-2 focus:ring-cyan-300"
            >
              <option value="bd_classic" className="bg-slate-900 text-white">BD Classic</option>
              <option value="rsna_structured" className="bg-slate-900 text-white">RSNA</option>
              <option value="compact_bullet" className="bg-slate-900 text-white">Compact</option>
            </select>
          </div>
        </div>
      </header>

      {/* iOS Safari Install Guide Modal */}
      {showIOSGuide && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl ring-1 ring-slate-900/10">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">Install Ultra Report</h3>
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
              2. Scroll down and tap <strong>Add to Home Screen</strong> to use Ultra Report offline like a native app.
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
