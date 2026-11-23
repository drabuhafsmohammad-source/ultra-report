import { useCallback, useEffect, useMemo, useState } from 'react';
import { WifiOff } from 'lucide-react';
import type {
  AppSettings,
  ChamberHeader,
  CustomPresetRecord,
  DoctorProfile,
  OrganState,
  ReportDraftState,
  ReportFormat,
  SavedReportRecord,
  ScanTemplate,
} from './types/usg';
import {
  createFreshDraft,
  exportAllDataToJson,
  generateId,
  getAllTemplates,
  loadActiveDraft,
  loadCustomPresets,
  loadCustomTemplates,
  loadReports,
  loadSettings,
  parseBackupJson,
  saveActiveDraft,
  saveCustomPresets,
  saveCustomTemplates,
  saveReports,
  saveSettings,
  todayIso,
} from './utils/storage';
import {
  generateAutoImpression,
  getVisibleOrgans,
  renderOrganEntry,
} from './utils/reportEngine';
import { calculatePregnancyBiometry } from './utils/biometry';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { TopBar } from './components/TopBar';
import { PatientInfoForm } from './components/PatientInfoForm';
import { SpecializedScanPanels } from './components/SpecializedScanPanels';
import { OrganFindingsEditor } from './components/OrganFindingsEditor';
import { ImpressionEditor } from './components/ImpressionEditor';
import { A4PrintPreview } from './components/A4PrintPreview';
import { HistoryModal } from './components/HistoryModal';
import { SettingsModal } from './components/SettingsModal';
import { CreateTemplateModal } from './components/CreateTemplateModal';
import { AiAssistModal, type AiQuickFillUpdate } from './components/AiAssistModal';

const DEFAULT_ORGAN: OrganState = {
  status: 'normal',
  measurement: '',
  selectedPresets: [],
  customFinding: '',
  customImpression: '',
};

export default function App() {
  const isOnline = useOnlineStatus();

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [customTemplates, setCustomTemplates] = useState<ScanTemplate[]>(() =>
    loadCustomTemplates()
  );
  const [customPresets, setCustomPresets] = useState<CustomPresetRecord[]>(() =>
    loadCustomPresets()
  );
  const [reports, setReports] = useState<SavedReportRecord[]>(() =>
    loadReports(loadSettings())
  );
  const [draft, setDraft] = useState<ReportDraftState>(() =>
    loadActiveDraft(loadSettings())
  );

  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'neutral' | 'error' } | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [createTplOpen, setCreateTplOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const showToast = useCallback((text: string, tone: 'neutral' | 'error' = 'neutral') => {
    setToast({ text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist active draft automatically (offline auto-draft)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveActiveDraft(draft);
      const now = new Date();
      setLastSavedAt(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [draft]);

  // Persist settings, reports, custom templates, custom presets
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveReports(reports);
  }, [reports]);

  useEffect(() => {
    saveCustomTemplates(customTemplates);
  }, [customTemplates]);

  useEffect(() => {
    saveCustomPresets(customPresets);
  }, [customPresets]);

  const allTemplates = useMemo(
    () => getAllTemplates(customTemplates),
    [customTemplates]
  );

  const activeTemplate = useMemo(
    () => allTemplates.find((t) => t.id === draft.templateId) ?? allTemplates[0],
    [allTemplates, draft.templateId]
  );

  const visibleOrgans = useMemo(
    () =>
      getVisibleOrgans(
        activeTemplate,
        draft.patient.sex,
        draft.postpartum.deliveryMode
      ),
    [activeTemplate, draft.patient.sex, draft.postpartum.deliveryMode]
  );

  const scanComputedContext = useMemo((): Record<string, string> | undefined => {
    if (
      activeTemplate.kind === 'early_pregnancy' ||
      activeTemplate.kind === 'pregnancy_profile'
    ) {
      const bio = calculatePregnancyBiometry(
        draft.pregnancy,
        draft.patient.date,
        activeTemplate.kind === 'early_pregnancy'
      );
      return {
        ga: bio.finalGaFormatted !== '—' ? bio.finalGaFormatted : '',
        efw: bio.efwGrams !== null ? String(bio.efwGrams) : '',
        afi: draft.pregnancy.afiCm.trim(),
        sdp: draft.pregnancy.sdpCm.trim(),
        crl: draft.pregnancy.crlMm.trim(),
        msd: draft.pregnancy.gsdMm.trim(),
      };
    }
    if (activeTemplate.kind === 'soft_tissue') {
      return {
        site: draft.softTissue.site.trim() || 'examined region',
      };
    }
    if (activeTemplate.kind === 'breast') {
      if (draft.breast.side === 'Right Breast') return { side: 'Right' };
      if (draft.breast.side === 'Left Breast') return { side: 'Left' };
    }
    return undefined;
  }, [
    activeTemplate.kind,
    draft.pregnancy,
    draft.patient.date,
    draft.softTissue.site,
    draft.breast.side,
  ]);

  const renderedOrgans = useMemo(
    () =>
      visibleOrgans.map((organ) =>
        renderOrganEntry(
          activeTemplate.id,
          organ,
          draft.organs[organ.id],
          customPresets,
          draft.pregnancy,
          { breast: draft.breast, softTissue: draft.softTissue }
        )
      ),
    [
      activeTemplate.id,
      visibleOrgans,
      draft.organs,
      customPresets,
      draft.pregnancy,
      draft.breast,
      draft.softTissue,
    ]
  );

  const autoImpression = useMemo(
    () =>
      generateAutoImpression({
        template: activeTemplate,
        visibleOrgans,
        organStates: draft.organs,
        customPresets,
        kubPvr: draft.kubPvr,
        pregnancy: draft.pregnancy,
        scanDate: draft.patient.date,
        breast: draft.breast,
        softTissue: draft.softTissue,
      }),
    [
      activeTemplate,
      visibleOrgans,
      draft.organs,
      customPresets,
      draft.kubPvr,
      draft.pregnancy,
      draft.patient.date,
      draft.breast,
      draft.softTissue,
    ]
  );

  const finalImpressionText =
    draft.impressionOverride !== null
      ? draft.impressionOverride
      : autoImpression.formattedText;

  const generatedFindingsPlainText = useMemo(
    () => renderedOrgans.map((o) => `${o.label}: ${o.classicText}`).join('\n'),
    [renderedOrgans]
  );

  const activeDoctor: DoctorProfile = useMemo(() => {
    if (settings.profileMode === 'individual') {
      return settings.individualDoctor;
    }
    return (
      settings.doctors.find((d) => d.id === draft.activeDoctorId) ??
      settings.doctors[0]
    );
  }, [settings, draft.activeDoctorId]);

  const activeHeader: ChamberHeader = useMemo(() => {
    if (settings.profileMode === 'diagnostic_center') {
      return settings.centerHeader;
    }
    return (
      settings.chambers.find((c) => c.id === draft.activeChamberId) ??
      settings.chambers[0]
    );
  }, [settings, draft.activeChamberId]);

  const upsertReportRecord = useCallback(
    (status: 'draft' | 'completed') => {
      const nowIso = new Date().toISOString();
      const record: SavedReportRecord = {
        ...draft,
        status,
        templateName: activeTemplate.name,
        impressionPreview: finalImpressionText,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setReports((prev) => {
        const idx = prev.findIndex((r) => r.id === record.id);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = { ...record, createdAt: prev[idx].createdAt };
          return updated;
        }
        return [record, ...prev];
      });
    },
    [draft, activeTemplate.name, finalImpressionText]
  );

  const handlePrint = useCallback(() => {
    // Save current report as completed when printing if patient name exists
    if (draft.patient.name.trim()) {
      upsertReportRecord('completed');
    }
    window.print();
  }, [draft.patient.name, upsertReportRecord]);

  // Global Ctrl+P / Cmd+P print shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handlePrint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrint]);

  const handleSaveDraft = () => {
    upsertReportRecord('draft');
    showToast('Draft saved to local archive.');
  };

  const handleSaveAndNew = () => {
    upsertReportRecord('completed');
    const fresh = createFreshDraft(settings, draft.templateId);
    fresh.format = draft.format;
    fresh.activeDoctorId = draft.activeDoctorId;
    fresh.activeChamberId = draft.activeChamberId;
    setDraft(fresh);
    showToast('Report archived. Ready for next patient.');
  };

  const handleSelectTemplate = (templateId: string) => {
    if (templateId === draft.templateId) return;
    const isFemaleDefault =
      templateId === 'early_pregnancy' ||
      templateId === 'pregnancy_profile' ||
      templateId === 'postpartum' ||
      templateId === 'breast';
    const isMaleDefault = templateId === 'scrotum';
    setDraft((prev) => ({
      ...prev,
      templateId,
      organs: {},
      impressionOverride: null,
      findingsManualOverride: null,
      patient: {
        ...prev.patient,
        sex: isFemaleDefault ? 'Female' : isMaleDefault ? 'Male' : prev.patient.sex,
      },
    }));
  };

  const handleUpdateOrgan = (
    organId: string,
    updater: (prev: OrganState) => OrganState
  ) => {
    setDraft((prev) => ({
      ...prev,
      organs: {
        ...prev.organs,
        [organId]: updater(prev.organs[organId] ?? DEFAULT_ORGAN),
      },
    }));
  };

  const handleResetAllNormal = () => {
    setDraft((prev) => ({
      ...prev,
      organs: {},
      impressionOverride: null,
      findingsManualOverride: null,
    }));
  };

  const handleSaveCustomPreset = (params: {
    templateId: string;
    organId: string;
    label: string;
    findingText: string;
    impressionText: string;
  }) => {
    const next: CustomPresetRecord = {
      id: generateId('preset'),
      ...params,
      createdAt: new Date().toISOString(),
    };
    setCustomPresets((prev) => [...prev, next]);
    showToast(`Saved "${params.label}" to My Presets.`);
  };

  const handleToggleAdvice = (chip: string) => {
    setDraft((prev) => {
      const exists = prev.adviceList.includes(chip);
      return {
        ...prev,
        adviceList: exists
          ? prev.adviceList.filter((a) => a !== chip)
          : [...prev.adviceList, chip],
      };
    });
  };

  const handleLoadHistoryReport = (
    record: SavedReportRecord,
    mode: 'edit' | 'duplicate' | 'print'
  ) => {
    if (mode === 'duplicate') {
      setDraft({
        ...record,
        id: generateId('rpt'),
        patient: {
          ...record.patient,
          date: todayIso(),
          patientId: `USG-${new Date().getFullYear().toString().slice(-2)}${String(
            Math.floor(1000 + Math.random() * 9000)
          )}`,
        },
      });
      showToast('Duplicated report into a new record.');
      return;
    }

    setDraft({
      id: record.id,
      templateId: record.templateId,
      format: record.format,
      patient: record.patient,
      organs: record.organs,
      kubPvr: record.kubPvr,
      pregnancy: record.pregnancy,
      postpartum: record.postpartum ?? {
        deliveryMode: 'Post-NVD',
        deliveryDate: '',
        postpartumDays: '',
      },
      breast: record.breast ?? {
        side: 'Bilateral',
        birads: 'BI-RADS 1: Negative',
      },
      softTissue: record.softTissue ?? {
        site: '',
      },
      adviceList: record.adviceList,
      customAdvice: record.customAdvice,
      impressionOverride: record.impressionOverride,
      findingsManualOverride: record.findingsManualOverride,
      activeDoctorId: record.activeDoctorId,
      activeChamberId: record.activeChamberId,
    });

    if (mode === 'print') {
      window.setTimeout(() => window.print(), 250);
    } else {
      showToast(`Loaded report for ${record.patient.name || 'patient'}.`);
    }
  };

  const handleDeleteReport = (id: string) => {
    setReports((prev) => prev.filter((r) => r.id !== id));
    showToast('Removed report from local archive.');
  };

  const handleExportBackup = () => {
    const json = exportAllDataToJson({
      settings,
      reports,
      customTemplates,
      customPresets,
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sonodesk-bd-backup-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded.');
  };

  const handleImportBackup = (rawJson: string): { ok: boolean; message: string } => {
    try {
      const payload = parseBackupJson(rawJson);
      setSettings(payload.settings);
      setReports(payload.reports);
      setCustomTemplates(payload.customTemplates);
      setCustomPresets(payload.customPresets);
      showToast(`Restored ${payload.reports.length} reports and settings.`);
      return {
        ok: true,
        message: `Successfully restored ${payload.reports.length} reports, ${payload.customTemplates.length} custom templates, and ${payload.customPresets.length} presets.`,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid backup file.';
      return { ok: false, message: msg };
    }
  };

  const handlePolishText = async (
    text: string,
    labelOrMode: string,
    explicitMode?: 'finding' | 'impression'
  ): Promise<string | null> => {
    if (!isOnline) {
      showToast('AI Polish requires an internet connection.', 'error');
      return null;
    }
    const mode: 'finding' | 'impression' =
      explicitMode ?? (labelOrMode === 'impression' ? 'impression' : 'finding');
    try {
      const resp = await fetch('/api/ai/polish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          organLabel: mode === 'finding' ? labelOrMode : 'Impression',
          mode,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data?.error || 'AI Polish failed.', 'error');
        return null;
      }
      showToast('Text polished into standard radiology phrasing.');
      return typeof data.polished === 'string' ? data.polished : null;
    } catch {
      showToast('Unable to reach AI Polish endpoint.', 'error');
      return null;
    }
  };

  const handleApplyQuickFill = (
    updates: AiQuickFillUpdate[],
    suggestedAdvice: string[]
  ) => {
    setDraft((prev) => {
      const nextOrgans: Record<string, OrganState> = { ...prev.organs };
      for (const item of updates) {
        if (!visibleOrgans.some((o) => o.id === item.organId)) continue;
        if (item.status === 'abnormal') {
          nextOrgans[item.organId] = {
            status: 'abnormal',
            measurement: item.measurement || '',
            selectedPresets: [],
            customFinding: item.customFinding || '',
            customImpression: item.impressionLine || '',
          };
        } else if (item.measurement) {
          nextOrgans[item.organId] = {
            ...(nextOrgans[item.organId] ?? DEFAULT_ORGAN),
            status: 'normal',
            measurement: item.measurement,
          };
        }
      }
      const nextAdvice = Array.from(new Set([...prev.adviceList, ...suggestedAdvice]));
      return {
        ...prev,
        organs: nextOrgans,
        adviceList: nextAdvice,
        impressionOverride: null,
      };
    });
    showToast(`AI structured ${updates.length} organ finding(s).`);
  };

  const completedCount = useMemo(
    () => reports.filter((r) => r.status === 'completed').length,
    [reports]
  );
  const draftsCount = useMemo(
    () => reports.filter((r) => r.status === 'draft').length,
    [reports]
  );

  return (
    <div className="print-app-shell flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900">
      <TopBar
        format={draft.format}
        onFormatChange={(fmt: ReportFormat) =>
          setDraft((prev) => ({ ...prev, format: fmt }))
        }
        onPrint={handlePrint}
        onSaveDraft={handleSaveDraft}
        onSaveAndNew={handleSaveAndNew}
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenAiAssist={() => setAiOpen(true)}
        historyCount={completedCount}
        draftsCount={draftsCount}
        isOnline={isOnline}
        lastSavedAt={lastSavedAt}
        mobileTab={mobileTab}
        onMobileTabChange={setMobileTab}
      />

      {/* Split-Screen Workspace: Left 55% Data Entry | Right 45% Live A4 Print Preview */}
      <main className="print-main flex flex-1 min-h-0 overflow-hidden">
        {/* Left Entry Panel (55% on Desktop) */}
        <div
          className={`no-print clinical-scroll h-full overflow-y-auto p-4 lg:p-5 space-y-4 border-r border-slate-200 bg-slate-50 ${
            mobileTab === 'edit' ? 'block w-full' : 'hidden'
          } lg:block lg:w-[55%]`}
        >
          <PatientInfoForm
            templates={allTemplates}
            activeTemplateId={activeTemplate.id}
            onSelectTemplate={handleSelectTemplate}
            onOpenCreateTemplate={() => setCreateTplOpen(true)}
            patient={draft.patient}
            onChangePatient={(patch) =>
              setDraft((prev) => ({
                ...prev,
                patient: { ...prev.patient, ...patch },
              }))
            }
            settings={settings}
            activeDoctorId={activeDoctor.id}
            activeChamberId={activeHeader.id}
            onChangeDoctorId={(id) =>
              setDraft((prev) => ({ ...prev, activeDoctorId: id }))
            }
            onChangeChamberId={(id) =>
              setDraft((prev) => ({ ...prev, activeChamberId: id }))
            }
          />

          <SpecializedScanPanels
            kind={activeTemplate.kind}
            scanDate={draft.patient.date}
            kubPvr={draft.kubPvr}
            onChangeKubPvr={(patch) =>
              setDraft((prev) => ({
                ...prev,
                kubPvr: { ...prev.kubPvr, ...patch },
              }))
            }
            pregnancy={draft.pregnancy}
            onChangePregnancy={(patch) =>
              setDraft((prev) => ({
                ...prev,
                pregnancy: { ...prev.pregnancy, ...patch },
              }))
            }
            postpartum={draft.postpartum}
            onChangePostpartum={(patch) =>
              setDraft((prev) => ({
                ...prev,
                postpartum: { ...prev.postpartum, ...patch },
              }))
            }
            breast={draft.breast}
            onChangeBreast={(patch) =>
              setDraft((prev) => ({
                ...prev,
                breast: { ...prev.breast, ...patch },
              }))
            }
            softTissue={draft.softTissue}
            onChangeSoftTissue={(patch) =>
              setDraft((prev) => ({
                ...prev,
                softTissue: { ...prev.softTissue, ...patch },
              }))
            }
          />

          <OrganFindingsEditor
            templateId={activeTemplate.id}
            organs={visibleOrgans}
            organStates={draft.organs}
            customPresets={customPresets}
            computedContext={scanComputedContext}
            onUpdateOrgan={handleUpdateOrgan}
            onResetAllNormal={handleResetAllNormal}
            onSaveCustomPreset={handleSaveCustomPreset}
            onPolishText={(text, organLabel) =>
              handlePolishText(text, organLabel, 'finding')
            }
            isOnline={isOnline}
          />

          <ImpressionEditor
            autoImpressionText={autoImpression.formattedText}
            impressionOverride={draft.impressionOverride}
            onChangeImpressionOverride={(val) =>
              setDraft((prev) => ({ ...prev, impressionOverride: val }))
            }
            findingsManualOverride={draft.findingsManualOverride}
            onChangeFindingsManualOverride={(val) =>
              setDraft((prev) => ({ ...prev, findingsManualOverride: val }))
            }
            generatedFindingsPlainText={generatedFindingsPlainText}
            adviceList={draft.adviceList}
            onToggleAdvice={handleToggleAdvice}
            customAdvice={draft.customAdvice}
            onChangeCustomAdvice={(val) =>
              setDraft((prev) => ({ ...prev, customAdvice: val }))
            }
            onPolishText={(text, mode) =>
              handlePolishText(text, mode, mode)
            }
            isOnline={isOnline}
          />
        </div>

        {/* Right Live A4 Print Preview Panel (45% on Desktop) */}
        <div
          className={`print-pane h-full min-w-0 ${
            mobileTab === 'preview' ? 'block w-full' : 'hidden'
          } lg:block lg:w-[45%]`}
        >
          <A4PrintPreview
            draft={draft}
            template={activeTemplate}
            renderedOrgans={renderedOrgans}
            impressionText={finalImpressionText}
            settings={settings}
            activeDoctor={activeDoctor}
            activeHeader={activeHeader}
            onToggleFitToOnePage={() =>
              setSettings((prev) => ({
                ...prev,
                print: {
                  ...prev.print,
                  fitToOnePage: !prev.print.fitToOnePage,
                },
              }))
            }
          />
        </div>
      </main>

      {/* Modals */}
      <HistoryModal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        reports={reports}
        onLoadReport={handleLoadHistoryReport}
        onDeleteReport={handleDeleteReport}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={setSettings}
        customPresets={customPresets}
        onDeleteCustomPreset={(id) =>
          setCustomPresets((prev) => prev.filter((p) => p.id !== id))
        }
        customTemplates={customTemplates}
        onDeleteCustomTemplate={(id) => {
          setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
          if (draft.templateId === id) {
            setDraft((prev) => ({ ...prev, templateId: 'whole_abdomen' }));
          }
        }}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      <CreateTemplateModal
        isOpen={createTplOpen}
        onClose={() => setCreateTplOpen(false)}
        onCreateTemplate={(tpl) => {
          setCustomTemplates((prev) => [...prev, tpl]);
          setDraft((prev) => ({
            ...prev,
            templateId: tpl.id,
            organs: {},
            impressionOverride: null,
            findingsManualOverride: null,
          }));
          showToast(`Created custom template "${tpl.shortTitle}".`);
        }}
      />

      <AiAssistModal
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        isOnline={isOnline}
        template={activeTemplate}
        visibleOrgans={visibleOrgans}
        patientSex={draft.patient.sex}
        onApplyQuickFill={handleApplyQuickFill}
      />

      {/* Non-intrusive Offline Banner */}
      {!isOnline && (
        <div className="no-print fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 shadow-md">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Offline Mode — All reports and settings save locally.</span>
        </div>
      )}

      {/* Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-4 right-4 z-50 rounded-lg border px-3.5 py-2 text-xs font-semibold shadow-lg ${
            toast.tone === 'error'
              ? 'border-red-200 bg-red-600 text-white'
              : 'border-slate-700 bg-slate-900 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
