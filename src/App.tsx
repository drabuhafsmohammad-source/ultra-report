import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FilePlus2, Printer, Save, WifiOff } from 'lucide-react';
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
  hydrateReportsFromIdb,
  hydrateSettingsMediaFromIdb,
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
  type StorageWriteResult,
} from './utils/storage';
import {
  generateAutoImpression,
  getMergedPresetsForOrgan,
  getVisibleOrgans,
  mergePresetWithConflicts,
  renderOrganEntry,
} from './utils/reportEngine';
import { calculatePregnancyBiometry } from './utils/biometry';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { TopBar } from './components/TopBar';
import { QuickCommandBar } from './components/QuickCommandBar';
import { PatientInfoForm } from './components/PatientInfoForm';
import { SpecializedScanPanels } from './components/SpecializedScanPanels';
import { OrganFindingsEditor } from './components/OrganFindingsEditor';
import { ImpressionEditor } from './components/ImpressionEditor';
import { A4PrintPreview } from './components/A4PrintPreview';
import type { SettingsTab } from './components/SettingsModal';
import type { AiQuickFillUpdate } from './components/AiAssistModal';
import { ConfirmDialog } from './components/ConfirmDialog';

const HistoryModal = lazy(() =>
  import('./components/HistoryModal').then((m) => ({ default: m.HistoryModal }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const CreateTemplateModal = lazy(() =>
  import('./components/CreateTemplateModal').then((m) => ({ default: m.CreateTemplateModal }))
);
const AiAssistModal = lazy(() =>
  import('./components/AiAssistModal').then((m) => ({ default: m.AiAssistModal }))
);
const AuthGateModal = lazy(() =>
  import('./components/AuthGateModal').then((m) => ({ default: m.AuthGateModal }))
);
const UpgradePlanModal = lazy(() =>
  import('./components/UpgradePlanModal').then((m) => ({ default: m.UpgradePlanModal }))
);
const CentreAdminModal = lazy(() =>
  import('./components/CentreAdminModal').then((m) => ({ default: m.CentreAdminModal }))
);
const SuperAdminModal = lazy(() =>
  import('./components/SuperAdminModal').then((m) => ({ default: m.SuperAdminModal }))
);
import type { QuickMacro } from './data/quickMacros';
import type { LocalParseResult } from './utils/shorthandParser';
import type { DiseaseSearchSuggestion } from './utils/smartSearch';
import type { CommercialStateSnapshot } from './types/commercial';
import { computeLicenseAccessState } from './utils/commercialLogic';
import {
  hydrateCommercialSessionAction,
  loadCommercialState,
  saveCommercialState,
} from './utils/commercialStore';
import { subscribeFirebaseAuthUser } from './utils/firebaseClient';
import { computeDeviceFingerprintHash } from './utils/deviceFingerprint';
import { loadPersonalGeminiKey, runByokPolishText } from './utils/aiClient';

const DEFAULT_ORGAN: OrganState = {
  status: 'normal',
  measurement: '',
  selectedPresets: [],
  customFinding: '',
  customImpression: '',
};

const NON_VIABLE_OB_IDS = new Set([
  'pp_iud',
  'ep_missed',
  'ep_blighted',
  'ep_rpoc',
  'ep_complete_abortion',
  'ep_inevitable_abortion',
  'ep_ectopic',
  'ep_molar',
  'ep_pul',
]);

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
  const [draft, setDraft] = useState<ReportDraftState>(() => {
    const initial = loadActiveDraft(loadSettings());
    if (
      [
        'early_pregnancy',
        'abortion_loss',
        'pregnancy_profile',
        'whole_abdomen_early_pregnancy',
        'whole_abdomen_pregnancy',
        'postpartum',
      ].includes(initial.templateId) &&
      initial.patient.sex !== 'Female'
    ) {
      return { ...initial, patient: { ...initial.patient, sex: 'Female' } };
    }
    return initial;
  });

  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [darkRoomMode, setDarkRoomMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ultra_report_dark_room_v1') === '1';
    } catch {
      return false;
    }
  });
  const toggleDarkRoomMode = () => {
    setDarkRoomMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('ultra_report_dark_room_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'neutral' | 'error' } | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('profiles');
  const [createTplOpen, setCreateTplOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [centreAdminOpen, setCentreAdminOpen] = useState(false);
  const [superAdminOpen, setSuperAdminOpen] = useState(false);
  const [commercialState, setCommercialState] = useState<CommercialStateSnapshot>(() =>
    loadCommercialState('dev_init')
  );
  const [resetNormalConfirmOpen, setResetNormalConfirmOpen] = useState(false);
  const [activeMacroId, setActiveMacroId] = useState<string | null>(null);
  const [cameFromSex, setCameFromSex] = useState(false);

  const reportsModifiedRef = useRef(false);
  const settingsMediaModifiedRef = useRef(false);
  const pendingPrintResetRef = useRef(false);
  const lastAutoDayRef = useRef(todayIso());
  const commercialStateRef = useRef(commercialState);
  commercialStateRef.current = commercialState;

  useEffect(() => {
    void computeDeviceFingerprintHash().then((hash) => {
      setCommercialState((prev) => {
        if (prev.currentDeviceHash === hash) return prev;
        const next = { ...prev, currentDeviceHash: hash };
        saveCommercialState(next);
        return next;
      });
    });
  }, []);

  useEffect(() => {
    if (commercialState.mode !== 'firebase') return;
    let cancelled = false;
    let unsubscribe = () => {};
    void subscribeFirebaseAuthUser(async (fbUser) => {
      if (cancelled) return;
      if (!fbUser) return;
      try {
        const res = await hydrateCommercialSessionAction(commercialStateRef.current, fbUser);
        if (!cancelled) {
          setCommercialState(res.nextState);
          if (res.needsOnboarding) {
            setAuthOpen(true);
          }
        }
      } catch (err) {
        console.warn('Session restore failed:', err);
      }
    }).then((unsub) => {
      if (cancelled) {
        unsub();
      } else {
        unsubscribe = unsub;
      }
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [commercialState.mode]);

  const licenseAccess = useMemo(
    () =>
      computeLicenseAccessState(
        commercialState.currentUser,
        commercialState.currentCentre,
        Date.now(),
        commercialState.pricing.graceDays
      ),
    [commercialState.currentUser, commercialState.currentCentre, commercialState.pricing.graceDays]
  );

  const isSoftLocked =
    commercialState.currentUser !== null && !licenseAccess.canPrintAndCreate;

  const isPrintAuthRequired =
    (commercialState.enforceLoginGate || commercialState.mode === 'firebase') &&
    commercialState.currentUser === null;

  // Everything can be used without login; login is only prompted when printing
  const isBlockingAuthGate = false;

  // Keep report date synced to today's calendar date if the tab stays open past midnight
  useEffect(() => {
    const syncDateIfDayChanged = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const currentToday = todayIso();
      if (currentToday === lastAutoDayRef.current) return;
      const prevAutoDay = lastAutoDayRef.current;
      lastAutoDayRef.current = currentToday;
      setDraft((prev) => {
        if (prev.patient.date !== prevAutoDay) return prev;
        const clearStaleManualGa =
          prev.pregnancy.eddMode === 'manual' && Boolean(prev.pregnancy.manualEdd);
        return {
          ...prev,
          patient: { ...prev.patient, date: currentToday },
          ...(clearStaleManualGa
            ? { pregnancy: { ...prev.pregnancy, manualGa: '' } }
            : {}),
        };
      });
    };
    window.addEventListener('focus', syncDateIfDayChanged);
    document.addEventListener('visibilitychange', syncDateIfDayChanged);
    return () => {
      window.removeEventListener('focus', syncDateIfDayChanged);
      document.removeEventListener('visibilitychange', syncDateIfDayChanged);
    };
  }, []);

  const showToast = useCallback((text: string, tone: 'neutral' | 'error' = 'neutral') => {
    setToast({ text, tone });
  }, []);

  const reportStorageOutcome = useCallback(
    (res: StorageWriteResult) => {
      if (!res.ok && res.quotaExceeded) {
        showToast(
          'Browser storage quota reached. Export a JSON backup and remove old reports in History.',
          'error'
        );
      }
    },
    [showToast]
  );

  // Hydrate heavy logos/signatures and full report archive from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    void hydrateSettingsMediaFromIdb(settings).then((hydrated) => {
      if (cancelled || settingsMediaModifiedRef.current) return;
      setSettings((prev) => ({
        ...prev,
        individualDoctor: {
          ...prev.individualDoctor,
          signatureDataUrl:
            prev.individualDoctor.signatureDataUrl || hydrated.individualDoctor.signatureDataUrl,
        },
        centerHeader: {
          ...prev.centerHeader,
          logoDataUrl: prev.centerHeader.logoDataUrl || hydrated.centerHeader.logoDataUrl,
        },
        doctors: prev.doctors.map((d) => {
          const match = hydrated.doctors.find((hd) => hd.id === d.id);
          return {
            ...d,
            signatureDataUrl: d.signatureDataUrl || match?.signatureDataUrl || '',
          };
        }),
        chambers: prev.chambers.map((c) => {
          const match = hydrated.chambers.find((hc) => hc.id === c.id);
          return {
            ...c,
            logoDataUrl: c.logoDataUrl || match?.logoDataUrl || '',
          };
        }),
      }));
    });

    void hydrateReportsFromIdb(settings).then((idbReports) => {
      if (cancelled || reportsModifiedRef.current || !idbReports) return;
      if (idbReports.length >= reports.length) {
        setReports(idbReports);
      }
    });

    return () => {
      cancelled = true;
    };
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist active draft automatically (offline auto-draft)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      reportStorageOutcome(saveActiveDraft(draft));
      const now = new Date();
      setLastSavedAt(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [draft, reportStorageOutcome]);

  // Persist settings, reports, custom templates, custom presets
  useEffect(() => {
    reportStorageOutcome(saveSettings(settings));
  }, [settings, reportStorageOutcome]);

  useEffect(() => {
    reportStorageOutcome(saveReports(reports));
  }, [reports, reportStorageOutcome]);

  useEffect(() => {
    reportStorageOutcome(saveCustomTemplates(customTemplates));
  }, [customTemplates, reportStorageOutcome]);

  useEffect(() => {
    reportStorageOutcome(saveCustomPresets(customPresets));
  }, [customPresets, reportStorageOutcome]);

  const allTemplates = useMemo(
    () => getAllTemplates(customTemplates),
    [customTemplates]
  );

  const activeTemplate = useMemo(
    () => allTemplates.find((t) => t.id === draft.templateId) ?? allTemplates[0],
    [allTemplates, draft.templateId]
  );

  const isFemaleOnlyTemplate =
    activeTemplate.kind === 'early_pregnancy' ||
    activeTemplate.id === 'abortion_loss' ||
    activeTemplate.id === 'follicular_monitoring' ||
    activeTemplate.id === 'tvs_pelvis' ||
    activeTemplate.id === 'obs_doppler_bpp' ||
    activeTemplate.kind === 'pregnancy_profile' ||
    activeTemplate.kind === 'whole_abdomen_early_pregnancy' ||
    activeTemplate.kind === 'whole_abdomen_pregnancy' ||
    activeTemplate.kind === 'postpartum';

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
      activeTemplate.kind === 'whole_abdomen_early_pregnancy' ||
      activeTemplate.kind === 'pregnancy_profile' ||
      activeTemplate.kind === 'whole_abdomen_pregnancy'
    ) {
      const bio = calculatePregnancyBiometry(
        draft.pregnancy,
        draft.patient.date,
        activeTemplate.kind === 'early_pregnancy' ||
          activeTemplate.kind === 'whole_abdomen_early_pregnancy'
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
      visibleOrgans
        .filter((organ) => !draft.organs[organ.id]?.excluded)
        .map((organ) =>
          renderOrganEntry(
            activeTemplate.id,
            organ,
            draft.organs[organ.id],
            customPresets,
            draft.pregnancy,
            {
              breast: draft.breast,
              softTissue: draft.softTissue,
              allOrganStates: draft.organs,
              scanDate: draft.patient.date,
            }
          )
        )
        .filter((entry) => entry.isAbnormal || Boolean(entry.classicText.trim())),
    [
      activeTemplate.id,
      visibleOrgans,
      draft.organs,
      customPresets,
      draft.pregnancy,
      draft.breast,
      draft.softTissue,
      draft.patient.date,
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

  const recommendedAdvice = useMemo(() => {
    const rec = new Set<string>();
    for (const organ of visibleOrgans) {
      const st = draft.organs[organ.id];
      if (!st || st.excluded || st.status !== 'abnormal') continue;
      for (const sp of st.selectedPresets) {
        const pDef = organ.presets.find((p) => p.id === sp.presetId);
        for (const adv of pDef?.suggestedAdvice ?? []) {
          rec.add(adv);
        }
        if (/liver|gb_|hbs_/.test(sp.presetId)) {
          rec.add('Correlate with LFT and fasting lipid profile.');
        } else if (/rpd|contracted|adpkd|pyelo|staghorn/.test(sp.presetId)) {
          rec.add('Correlate with renal function tests (RFT).');
        } else if (/cystitis|stone|pvr|pyelo|hun/.test(sp.presetId)) {
          rec.add('Urine R/M/E & C/S correlation is advised.');
        } else if (/^th_/.test(sp.presetId)) {
          rec.add('Correlate with thyroid function tests (TSH, FT4).');
        } else if (/^ep_|^pp_|^ab_|^post_/.test(sp.presetId)) {
          rec.add('Obstetrician review is advised.');
        }
      }
    }
    if (rec.size > 0) rec.add('Clinical correlation is advised.');
    return Array.from(rec);
  }, [visibleOrgans, draft.organs]);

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
      reportsModifiedRef.current = true;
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

  const resetDraftForNextPatient = useCallback(
    (toastText: string, completedId?: string) => {
      const nextQueued = reports
        .filter(
          (r) =>
            r.status === 'draft' &&
            r.id !== draft.id &&
            r.id !== completedId &&
            r.patient.date === todayIso() &&
            Boolean(r.patient.name.trim())
        )
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];

      if (nextQueued) {
        setDraft({
          id: nextQueued.id,
          templateId: nextQueued.templateId,
          format: nextQueued.format,
          patient: nextQueued.patient,
          organs: nextQueued.organs,
          kubPvr: nextQueued.kubPvr,
          pregnancy: nextQueued.pregnancy,
          postpartum: nextQueued.postpartum ?? {
            deliveryMode: 'Post-NVD',
            deliveryDate: '',
            postpartumDays: '',
          },
          breast: nextQueued.breast ?? {
            side: 'Bilateral',
            birads: 'BI-RADS 1: Negative',
          },
          softTissue: nextQueued.softTissue ?? { site: '' },
          adviceList: nextQueued.adviceList,
          customAdvice: nextQueued.customAdvice,
          impressionOverride: nextQueued.impressionOverride,
          findingsManualOverride: nextQueued.findingsManualOverride,
          activeDoctorId: draft.activeDoctorId,
          activeChamberId: draft.activeChamberId,
        });
        setActiveMacroId(null);
        setCameFromSex(false);
        showToast(`Loaded next patient from queue: ${nextQueued.patient.name}`);
        return;
      }

      const fresh = createFreshDraft(settings, draft.templateId);
      fresh.format = draft.format;
      fresh.activeDoctorId = draft.activeDoctorId;
      fresh.activeChamberId = draft.activeChamberId;
      setDraft(fresh);
      setActiveMacroId(null);
      setCameFromSex(false);
      showToast(toastText);
      window.requestAnimationFrame(() => {
        document.getElementById('patient-name')?.focus();
      });
    },
    [reports, settings, draft.id, draft.templateId, draft.format, draft.activeDoctorId, draft.activeChamberId, showToast]
  );

  const handlePrint = useCallback(() => {
    if (isPrintAuthRequired) {
      showToast('Please sign in (or start your 30-day free trial) to print reports.', 'error');
      setAuthOpen(true);
      return;
    }
    if (isSoftLocked) {
      showToast(
        licenseAccess.lockReason || 'Plan expired or awaiting verification. Please upgrade or sign in.',
        'error'
      );
      if (commercialState.currentUser) setUpgradeOpen(true);
      else setAuthOpen(true);
      return;
    }
    // Save current report as completed when printing if patient name exists
    if (draft.patient.name.trim()) {
      upsertReportRecord('completed');
    }
    window.print();
  }, [
    isPrintAuthRequired,
    isSoftLocked,
    licenseAccess.lockReason,
    commercialState.currentUser,
    draft.patient.name,
    upsertReportRecord,
    showToast,
  ]);

  const handleSaveDraft = () => {
    if (isPrintAuthRequired) {
      showToast('Please sign in (or start your 30-day free trial) to save reports.', 'error');
      setAuthOpen(true);
      return;
    }
    if (isSoftLocked) {
      showToast(
        licenseAccess.lockReason || 'Plan expired or awaiting verification. Please upgrade or sign in.',
        'error'
      );
      if (commercialState.currentUser) setUpgradeOpen(true);
      else setAuthOpen(true);
      return;
    }
    upsertReportRecord('draft');
    showToast('Draft saved to local archive.');
  };

  const handleSaveAndNew = useCallback(() => {
    if (isPrintAuthRequired) {
      showToast('Please sign in (or start your 30-day free trial) to save reports.', 'error');
      setAuthOpen(true);
      return;
    }
    if (isSoftLocked) {
      showToast(
        licenseAccess.lockReason || 'Plan expired or awaiting verification. Please upgrade or sign in.',
        'error'
      );
      if (commercialState.currentUser) setUpgradeOpen(true);
      else setAuthOpen(true);
      return;
    }
    upsertReportRecord('completed');
    resetDraftForNextPatient('Report archived. Ready for next patient.');
  }, [
    isPrintAuthRequired,
    isSoftLocked,
    licenseAccess.lockReason,
    commercialState.currentUser,
    showToast,
    upsertReportRecord,
    resetDraftForNextPatient,
  ]);

  const handlePrintAndNext = useCallback(() => {
    if (isPrintAuthRequired) {
      showToast('Please sign in (or start your 30-day free trial) to print reports.', 'error');
      setAuthOpen(true);
      return;
    }
    if (isSoftLocked) {
      showToast(
        licenseAccess.lockReason || 'Plan expired or awaiting verification.',
        'error'
      );
      if (commercialState.currentUser) setUpgradeOpen(true);
      else setAuthOpen(true);
      return;
    }
    upsertReportRecord('completed');
    pendingPrintResetRef.current = true;
    const finalizeReset = () => {
      if (!pendingPrintResetRef.current) return;
      pendingPrintResetRef.current = false;
      resetDraftForNextPatient('Report printed & archived. Ready for next patient.');
    };
    window.addEventListener('afterprint', finalizeReset, { once: true });
    window.print();
    window.setTimeout(finalizeReset, 200);
  }, [
    isPrintAuthRequired,
    isSoftLocked,
    licenseAccess.lockReason,
    commercialState.currentUser,
    showToast,
    upsertReportRecord,
    resetDraftForNextPatient,
  ]);

  // Global keyboard shortcuts: Ctrl/Cmd+P (Print), Ctrl/Cmd+K or Alt+Q (Smart Search), Alt+N (Save & New)
  useEffect(() => {
    const focusSmartBar = () => {
      setMobileTab('edit');
      const el = document.getElementById('quick-command-input');
      if (el && el.offsetParent !== null) {
        el.focus();
        if (el instanceof HTMLInputElement) el.select();
      } else {
        window.requestAnimationFrame(() => {
          const nextEl = document.getElementById('quick-command-input');
          nextEl?.focus();
          if (nextEl instanceof HTMLInputElement) nextEl.select();
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (key === 'p' || e.code === 'KeyP')) {
        e.preventDefault();
        handlePrint();
      } else if ((e.ctrlKey || e.metaKey) && !e.altKey && (key === 'k' || e.code === 'KeyK')) {
        e.preventDefault();
        focusSmartBar();
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && (key === 'n' || e.code === 'KeyN')) {
        e.preventDefault();
        handleSaveAndNew();
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && (key === 'q' || e.code === 'KeyQ')) {
        e.preventDefault();
        focusSmartBar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrint, handleSaveAndNew]);

  const handleSelectTemplate = (templateId: string) => {
    if (templateId === draft.templateId) return;
    setActiveMacroId(null);
    const isFemaleDefault =
      templateId === 'early_pregnancy' ||
      templateId === 'abortion_loss' ||
      templateId === 'follicular_monitoring' ||
      templateId === 'tvs_pelvis' ||
      templateId === 'obs_doppler_bpp' ||
      templateId === 'pregnancy_profile' ||
      templateId === 'whole_abdomen_early_pregnancy' ||
      templateId === 'whole_abdomen_pregnancy' ||
      templateId === 'postpartum' ||
      templateId === 'breast';
    const isMaleDefault = templateId === 'scrotum';
    const fresh = createFreshDraft(settings, templateId);
    setDraft((prev) => ({
      ...prev,
      templateId,
      organs: fresh.organs,
      kubPvr: fresh.kubPvr,
      pregnancy: fresh.pregnancy,
      postpartum: fresh.postpartum,
      breast: fresh.breast,
      softTissue: fresh.softTissue,
      adviceList: fresh.adviceList,
      customAdvice: '',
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
    setActiveMacroId(null);
    setDraft((prev) => {
      const prevOrgan = prev.organs[organId] ?? DEFAULT_ORGAN;
      const nextOrgan = updater(prevOrgan);
      const nextOrgans = {
        ...prev.organs,
        [organId]: nextOrgan,
      };
      let nextPregnancy = prev.pregnancy;
      if (organId === 'pp_fetus' || organId === 'ep_gsac' || organId === 'ep_abortion') {
        const hadNonViable =
          prevOrgan.status === 'abnormal' &&
          prevOrgan.selectedPresets.some((p) => NON_VIABLE_OB_IDS.has(p.presetId));
        const hasNonViable =
          nextOrgan.status === 'abnormal' &&
          nextOrgan.selectedPresets.some((p) => NON_VIABLE_OB_IDS.has(p.presetId));
        if (!hadNonViable && hasNonViable) {
          nextPregnancy = {
            ...prev.pregnancy,
            cardiacActivity: 'Absent',
            fhrBpm: '',
            fetalMovements: organId === 'pp_fetus' ? 'Absent' : prev.pregnancy.fetalMovements,
          };
        } else if (hadNonViable && !hasNonViable) {
          nextPregnancy = {
            ...prev.pregnancy,
            cardiacActivity: 'Present',
            fetalMovements:
              organId === 'pp_fetus' && prev.pregnancy.fetalMovements === 'Absent'
                ? 'Present / Active'
                : prev.pregnancy.fetalMovements,
          };
        }
      }
      let nextBreast = prev.breast;
      let nextPatient = prev.patient;
      if (prev.templateId === 'breast') {
        const allBreastPresets = Object.entries(nextOrgans).flatMap(([, st]) =>
          st?.status === 'abnormal' ? st.selectedPresets.map((p) => p.presetId) : []
        );
        if (
          allBreastPresets.includes('br_gynecomastia') ||
          allBreastPresets.includes('br_skin_gynecomastia')
        ) {
          nextPatient = { ...prev.patient, sex: 'Male' };
        }
        if (allBreastPresets.includes('br_malignant')) {
          if (
            !prev.breast.birads.startsWith('BI-RADS 4') &&
            !prev.breast.birads.startsWith('BI-RADS 5')
          ) {
            nextBreast = { ...prev.breast, birads: 'BI-RADS 4: Suspicious' };
          }
        } else if (allBreastPresets.length > 0 && prev.breast.birads === 'BI-RADS 1: Negative') {
          nextBreast = { ...prev.breast, birads: 'BI-RADS 2: Benign' };
        } else if (allBreastPresets.length === 0 && prev.breast.birads === 'BI-RADS 2: Benign') {
          nextBreast = { ...prev.breast, birads: 'BI-RADS 1: Negative' };
        }
      }
      return {
        ...prev,
        organs: nextOrgans,
        pregnancy: nextPregnancy,
        breast: nextBreast,
        patient: nextPatient,
      };
    });
  };

  const handleResetAllNormal = () => {
    setActiveMacroId(null);
    const fresh = createFreshDraft(settings, draft.templateId);
    setDraft((prev) => ({
      ...prev,
      organs: fresh.organs,
      pregnancy: {
        ...prev.pregnancy,
        cardiacActivity: 'Present',
        fetalMovements:
          prev.pregnancy.fetalMovements === 'Absent'
            ? 'Present / Active'
            : prev.pregnancy.fetalMovements,
      },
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
    const recordTemplate = allTemplates.find((t) => t.id === record.templateId);
    const forceFemale =
      recordTemplate?.kind === 'early_pregnancy' ||
      recordTemplate?.id === 'abortion_loss' ||
      recordTemplate?.kind === 'pregnancy_profile' ||
      recordTemplate?.kind === 'whole_abdomen_early_pregnancy' ||
      recordTemplate?.kind === 'whole_abdomen_pregnancy' ||
      recordTemplate?.kind === 'postpartum';
    const normalizedPatient = forceFemale
      ? { ...record.patient, sex: 'Female' as const }
      : record.patient;

    if (mode === 'duplicate') {
      setDraft({
        ...record,
        id: generateId('rpt'),
        patient: {
          ...normalizedPatient,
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
      patient: normalizedPatient,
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
    reportsModifiedRef.current = true;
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
    a.download = `ultra-report-backup-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded.');
  };

  const handleImportBackup = (rawJson: string): { ok: boolean; message: string } => {
    try {
      const payload = parseBackupJson(rawJson);
      settingsMediaModifiedRef.current = true;
      reportsModifiedRef.current = true;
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
    if (!loadPersonalGeminiKey()) {
      setSettingsInitialTab('ai');
      setSettingsOpen(true);
      showToast('Add your free Gemini API Key in Settings → AI Key to use AI Polish.', 'error');
      return null;
    }
    const mode: 'finding' | 'impression' =
      explicitMode ?? (labelOrMode === 'impression' ? 'impression' : 'finding');
    try {
      const polished = await runByokPolishText({
        text,
        organLabel: mode === 'finding' ? labelOrMode : 'Impression',
        mode,
      });
      showToast('Text polished into standard radiology phrasing.');
      return polished;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Gemini API.';
      showToast(msg, 'error');
      return null;
    }
  };

  const handleApplyQuickFill = (
    updates: AiQuickFillUpdate[],
    suggestedAdvice: string[],
    modelUsed?: string
  ) => {
    setActiveMacroId(null);
    setDraft((prev) => {
      const nextOrgans: Record<string, OrganState> = { ...prev.organs };
      for (const item of updates) {
        if (!activeTemplate.organs.some((o) => o.id === item.organId)) continue;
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
        findingsManualOverride: null,
      };
    });
    showToast(
      `AI structured ${updates.length} organ finding(s)${modelUsed ? ` (${modelUsed})` : ''}.`
    );
  };

  const handleApplyLocalParse = useCallback(
    (result: LocalParseResult) => {
      setActiveMacroId(null);
      setDraft((prev) => {
        const nextOrgans: Record<string, OrganState> = result.isResetNormal
          ? { ...createFreshDraft(settings, activeTemplate.id).organs }
          : { ...prev.organs };

        for (const item of result.organUpdates) {
          const organDef = activeTemplate.organs.find((o) => o.id === item.organId);
          if (!organDef) continue;
          const existing = nextOrgans[item.organId] ?? DEFAULT_ORGAN;

          if (item.status === 'abnormal') {
            if (item.preset) {
              const allPresets = getMergedPresetsForOrgan(
                activeTemplate.id,
                organDef,
                customPresets
              );
              const nextSelected = mergePresetWithConflicts(
                existing.selectedPresets,
                {
                  presetId: item.preset.presetId,
                  values: { ...item.preset.values },
                },
                allPresets
              );
              nextOrgans[item.organId] = {
                ...existing,
                excluded: false,
                status: 'abnormal',
                measurement: item.measurement ?? existing.measurement,
                selectedPresets: nextSelected,
                customFinding: item.customFinding ?? existing.customFinding,
                customImpression: item.customImpression ?? existing.customImpression,
              };
            } else {
              nextOrgans[item.organId] = {
                ...existing,
                excluded: false,
                status: 'abnormal',
                measurement: item.measurement ?? existing.measurement,
                customFinding: item.customFinding ?? existing.customFinding,
                customImpression: item.customImpression ?? existing.customImpression,
              };
            }
          } else {
            nextOrgans[item.organId] = {
              ...existing,
              excluded: false,
              status: 'normal',
              measurement: item.measurement ?? '',
              selectedPresets: [],
              customFinding: '',
              customImpression: '',
            };
          }
        }

        const nextAdvice =
          result.isResetNormal && result.organUpdates.length === 0
            ? []
            : Array.from(new Set([...prev.adviceList, ...result.suggestedAdvice]));

        return {
          ...prev,
          organs: nextOrgans,
          kubPvr: result.kubPvrUpdate
            ? { ...prev.kubPvr, ...result.kubPvrUpdate }
            : prev.kubPvr,
          pregnancy: result.pregnancyUpdate
            ? { ...prev.pregnancy, ...result.pregnancyUpdate }
            : result.isResetNormal
              ? {
                  ...prev.pregnancy,
                  cardiacActivity: 'Present',
                  fhrRhythm: 'Regular',
                  fetalMovements:
                    prev.pregnancy.fetalMovements === 'Absent'
                      ? 'Present / Active'
                      : prev.pregnancy.fetalMovements,
                }
              : prev.pregnancy,
          breast: result.breastUpdate
            ? { ...prev.breast, ...result.breastUpdate }
            : prev.breast,
          softTissue: result.softTissueUpdate
            ? { ...prev.softTissue, ...result.softTissueUpdate }
            : prev.softTissue,
          patient: result.suggestedSex
            ? { ...prev.patient, sex: result.suggestedSex }
            : prev.patient,
          adviceList: nextAdvice,
          impressionOverride: null,
          findingsManualOverride: null,
        };
      });
      showToast(
        result.summaryParts.length > 0
          ? `Applied: ${result.summaryParts.join(' · ')}`
          : 'Report updated locally.'
      );
    },
    [activeTemplate.id, activeTemplate.organs, customPresets, showToast]
  );

  const handleApplyMacro = useCallback(
    (macro: QuickMacro) => {
      const fresh = createFreshDraft(settings, draft.templateId);
      const nextOrgans: Record<string, OrganState> = { ...fresh.organs };
      for (const [organId, presets] of Object.entries(macro.organs)) {
        if (presets.length === 0) continue;
        nextOrgans[organId] = {
          status: 'abnormal',
          measurement: '',
          selectedPresets: presets.map((p) => ({
            presetId: p.presetId,
            values: { ...p.values },
          })),
          customFinding: '',
          customImpression: '',
        };
      }
      setActiveMacroId(macro.id);
      setDraft((prev) => ({
        ...prev,
        organs: nextOrgans,
        kubPvr: macro.kubPvr ? { ...fresh.kubPvr, ...macro.kubPvr } : fresh.kubPvr,
        pregnancy: macro.pregnancy
          ? { ...fresh.pregnancy, ...macro.pregnancy }
          : fresh.pregnancy,
        postpartum: macro.postpartum
          ? { ...fresh.postpartum, ...macro.postpartum }
          : fresh.postpartum,
        breast: macro.breast ? { ...fresh.breast, ...macro.breast } : fresh.breast,
        patient: macro.requiredSex
          ? { ...prev.patient, sex: macro.requiredSex }
          : prev.patient,
        adviceList: macro.adviceList ? [...macro.adviceList] : [],
        customAdvice: '',
        impressionOverride: null,
        findingsManualOverride: null,
      }));
      showToast(`Applied macro: ${macro.label}`);
    },
    [settings, draft.templateId, showToast]
  );

  const completedCount = useMemo(
    () => reports.filter((r) => r.status === 'completed').length,
    [reports]
  );
  const draftsCount = useMemo(
    () => reports.filter((r) => r.status === 'draft').length,
    [reports]
  );

  const waitingQueue = useMemo(
    () =>
      reports
        .filter(
          (r) =>
            r.status === 'draft' &&
            r.id !== draft.id &&
            r.patient.date === todayIso() &&
            Boolean(r.patient.name.trim())
        )
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [reports, draft.id]
  );

  const handleAddQueuePatient = useCallback(
    (params: {
      name: string;
      age: string;
      sex: 'Male' | 'Female' | 'Other';
      templateId: string;
      referredBy: string;
    }) => {
      const tpl = allTemplates.find((t) => t.id === params.templateId) ?? allTemplates[0];
      const fresh = createFreshDraft(settings, tpl.id);
      const nowIso = new Date().toISOString();
      const queuedRecord: SavedReportRecord = {
        ...fresh,
        patient: {
          ...fresh.patient,
          name: params.name,
          age: params.age,
          sex: params.sex,
          referredBy: params.referredBy,
          date: todayIso(),
        },
        activeDoctorId: draft.activeDoctorId,
        activeChamberId: draft.activeChamberId,
        status: 'draft',
        templateName: tpl.name,
        impressionPreview: 'Waiting in queue',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      reportsModifiedRef.current = true;
      setReports((prev) => [queuedRecord, ...prev]);
      showToast(`Added ${params.name} (${tpl.shortTitle}) to Waiting Queue.`);
    },
    [allTemplates, settings, draft.activeDoctorId, draft.activeChamberId, showToast]
  );

  const referringDoctors = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const r of reports) {
      const ref = r.patient.referredBy?.trim();
      if (ref && ref.toLowerCase() !== 'self' && !seen.has(ref.toLowerCase())) {
        seen.add(ref.toLowerCase());
        list.push(ref);
      }
      if (list.length >= 25) break;
    }
    return list;
  }, [reports]);

  const handleSelectDiseaseSuggestion = useCallback(
    (suggestion: DiseaseSearchSuggestion) => {
      const defaults: Record<string, string> = {};
      for (const field of suggestion.preset.fields ?? []) {
        defaults[field.key] = field.defaultValue ?? '';
      }

      if (!suggestion.isCurrentTemplate) {
        const targetTpl = allTemplates.find((t) => t.id === suggestion.templateId);
        if (!targetTpl) return;
        const fresh = createFreshDraft(settings, targetTpl.id);
        const organDef = targetTpl.organs.find((o) => o.id === suggestion.organId);
        const requiredSex =
          organDef?.sexFilter ??
          (targetTpl.id === 'scrotum'
            ? 'Male'
            : targetTpl.kind === 'early_pregnancy' ||
                targetTpl.id === 'abortion_loss' ||
                targetTpl.kind === 'pregnancy_profile' ||
                targetTpl.id === 'obs_doppler_bpp' ||
                targetTpl.id === 'follicular_monitoring' ||
                targetTpl.id === 'tvs_pelvis' ||
                targetTpl.kind === 'whole_abdomen_early_pregnancy' ||
                targetTpl.kind === 'whole_abdomen_pregnancy' ||
                targetTpl.kind === 'postpartum' ||
                targetTpl.kind === 'breast'
              ? 'Female'
              : draft.patient.sex);
        setActiveMacroId(null);
        setDraft((prev) => ({
          ...prev,
          templateId: targetTpl.id,
          organs: {
            ...fresh.organs,
            [suggestion.organId]: {
              status: 'abnormal',
              excluded: false,
              measurement: '',
              selectedPresets: [{ presetId: suggestion.preset.id, values: defaults }],
              customFinding: '',
              customImpression: '',
            },
          },
          kubPvr: fresh.kubPvr,
          pregnancy: fresh.pregnancy,
          postpartum: fresh.postpartum,
          breast: fresh.breast,
          softTissue: fresh.softTissue,
          adviceList: fresh.adviceList,
          impressionOverride: null,
          findingsManualOverride: null,
          patient: {
            ...prev.patient,
            sex: requiredSex,
          },
        }));
      } else {
        const organDef = activeTemplate.organs.find((o) => o.id === suggestion.organId);
        if (!organDef) return;
        const allPresets = getMergedPresetsForOrgan(activeTemplate.id, organDef, customPresets);
        if (organDef.sexFilter && draft.patient.sex !== organDef.sexFilter) {
          setDraft((prev) => ({
            ...prev,
            patient: { ...prev.patient, sex: organDef.sexFilter! },
          }));
        }
        handleUpdateOrgan(organDef.id, (prev) => ({
          ...prev,
          excluded: false,
          status: 'abnormal',
          selectedPresets: mergePresetWithConflicts(
            prev.selectedPresets,
            { presetId: suggestion.preset.id, values: defaults },
            allPresets
          ),
        }));
      }

      window.setTimeout(() => {
        const rowEl = document.querySelector(`[data-testid="organ-row-${suggestion.organId}"]`);
        rowEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const firstInput = (suggestion.preset.fields ?? []).find((f) => f.type !== 'select');
        if (firstInput) {
          const inputEl = document.getElementById(
            `${suggestion.organId}-${suggestion.preset.id}-${firstInput.key}`
          );
          if (inputEl instanceof HTMLInputElement) {
            inputEl.focus();
            inputEl.select();
          }
        }
      }, 45);
    },
    [activeTemplate, allTemplates, customPresets, draft.patient.sex, settings]
  );

  const accountPillLabel = commercialState.currentUser
    ? commercialState.currentUser.role === 'super_admin'
      ? 'Super Admin'
      : licenseAccess.effectiveStatus === 'trial'
        ? `Trial (${licenseAccess.daysRemaining}d)`
        : licenseAccess.effectiveStatus === 'active'
          ? `${commercialState.currentCentre ? `${commercialState.currentCentre.maxUsers} Seats` : 'Active'} (${licenseAccess.daysRemaining}d)`
          : licenseAccess.effectiveStatus.toUpperCase()
    : 'Login / Trial';

  return (
    <div
      className={`print-app-shell flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900 ${
        darkRoomMode ? 'dark-room' : ''
      }`}
    >
      {commercialState.broadcastNotice && (
        <div className="no-print bg-teal-900 px-4 py-1 text-center text-[11px] font-medium text-cyan-100">
          {commercialState.broadcastNotice}
        </div>
      )}
      {commercialState.currentUser &&
        (licenseAccess.isExpiringSoon || !licenseAccess.canPrintAndCreate) &&
        commercialState.currentUser.role !== 'super_admin' && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-amber-100 px-4 py-1.5 text-xs text-amber-950 border-b border-amber-300">
            <span>
              {licenseAccess.lockReason ||
                `Your ${licenseAccess.effectiveStatus} plan ends in ${licenseAccess.daysRemaining} day(s).`}
            </span>
            {commercialState.currentUser.role !== 'centre_staff' && (
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                className="rounded bg-amber-800 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-900 cursor-pointer"
              >
                Upgrade / Renew
              </button>
            )}
          </div>
        )}
      <TopBar
        templates={allTemplates}
        activeTemplate={activeTemplate}
        onSelectTemplate={handleSelectTemplate}
        onOpenCreateTemplate={() => setCreateTplOpen(true)}
        settings={settings}
        activeDoctor={activeDoctor}
        onChangeDoctorId={(id) =>
          setDraft((prev) => ({ ...prev, activeDoctorId: id }))
        }
        format={draft.format}
        onFormatChange={(fmt: ReportFormat) =>
          setDraft((prev) => ({ ...prev, format: fmt }))
        }
        onPrint={handlePrint}
        onPrintAndNext={handlePrintAndNext}
        onSaveDraft={handleSaveDraft}
        onSaveAndNew={handleSaveAndNew}
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenSettings={() => {
          setSettingsInitialTab('profiles');
          setSettingsOpen(true);
        }}
        onOpenAiAssist={() => setAiOpen(true)}
        historyCount={completedCount}
        draftsCount={draftsCount}
        isOnline={isOnline}
        lastSavedAt={lastSavedAt}
        mobileTab={mobileTab}
        onMobileTabChange={setMobileTab}
        accountLabel={accountPillLabel}
        accountRole={commercialState.currentUser?.role ?? null}
        onOpenAccount={() => {
          const user = commercialState.currentUser;
          if (user && user.role !== 'super_admin' && user.role !== 'centre_staff') {
            setUpgradeOpen(true);
          } else {
            setAuthOpen(true);
          }
        }}
        onOpenCentreAdmin={() => setCentreAdminOpen(true)}
        onOpenSuperAdmin={() => setSuperAdminOpen(true)}
        darkRoomMode={darkRoomMode}
        onToggleDarkRoomMode={toggleDarkRoomMode}
      />

      {/* Split-Screen Workspace: Left 55% Data Entry | Right 45% Live A4 Print Preview */}
      <main className="print-main flex flex-1 min-h-0 overflow-hidden">
        {/* Left Entry Panel (55% on Desktop) */}
        <div
          className={`no-print clinical-scroll h-full overflow-y-auto p-3 lg:p-3.5 space-y-3 border-r border-slate-200/80 bg-slate-50/90 ${
            mobileTab === 'edit' ? 'block w-full' : 'hidden'
          } lg:block lg:w-[55%]`}
        >
          <QuickCommandBar
            template={activeTemplate}
            allTemplates={allTemplates}
            onSelectTemplate={handleSelectTemplate}
            reports={reports}
            onOpenHistoryReport={(rec) => handleLoadHistoryReport(rec, 'edit')}
            visibleOrgans={visibleOrgans}
            customPresets={customPresets}
            patientSex={draft.patient.sex}
            scanDate={draft.patient.date}
            isOnline={isOnline}
            activeMacroId={activeMacroId}
            onSelectDiseaseSuggestion={handleSelectDiseaseSuggestion}
            onApplyLocalParse={handleApplyLocalParse}
            onApplyAiFallback={handleApplyQuickFill}
            onApplyMacro={handleApplyMacro}
            cameFromSex={cameFromSex}
            onClearCameFromSex={() => setCameFromSex(false)}
            onReturnToSex={() => {
              document.getElementById('patient-sex-active')?.focus();
            }}
            onTabExitAfterSex={() => {
              document.getElementById('patient-ref')?.focus();
            }}
            onOpenAiKeySettings={() => {
              setSettingsInitialTab('ai');
              setSettingsOpen(true);
            }}
          />

          {waitingQueue.length > 0 && (
            <div
              className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-teal-200/80 bg-white px-3 py-1.5 shadow-xs clinical-scroll"
              aria-label="Today's Waiting Queue"
            >
              <span className="shrink-0 text-[11px] font-bold text-teal-800">
                Waiting Queue ({waitingQueue.length}):
              </span>
              {waitingQueue.map((qRec, idx) => (
                <button
                  key={qRec.id}
                  type="button"
                  onClick={() => handleLoadHistoryReport(qRec, 'edit')}
                  className="shrink-0 inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50/70 px-2 py-0.5 text-xs font-semibold text-teal-950 hover:bg-teal-100 cursor-pointer"
                >
                  <span className="text-[10px] font-mono-tabular text-teal-700">{idx + 1}.</span>
                  <span>{qRec.patient.name}</span>
                  <span className="text-[10px] font-normal text-slate-500">
                    ({allTemplates.find((t) => t.id === qRec.templateId)?.shortTitle || qRec.templateName})
                  </span>
                </button>
              ))}
            </div>
          )}

          <PatientInfoForm
            patient={draft.patient}
            onChangePatient={(patch) =>
              setDraft((prev) => ({
                ...prev,
                patient: { ...prev.patient, ...patch },
              }))
            }
            settings={settings}
            femaleOnly={isFemaleOnlyTemplate}
            referringDoctors={referringDoctors}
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
            liquorStatus={{
              isOligo:
                draft.organs.pp_liquor?.status === 'abnormal' &&
                draft.organs.pp_liquor.selectedPresets.some((p) => p.presetId === 'pp_oligo'),
              isPoly:
                draft.organs.pp_liquor?.status === 'abnormal' &&
                draft.organs.pp_liquor.selectedPresets.some((p) => p.presetId === 'pp_poly'),
            }}
            onApplyAfiSuggestion={(type, grade) => {
              handleUpdateOrgan('pp_liquor', (prev) => ({
                ...prev,
                excluded: false,
                status: 'abnormal',
                selectedPresets: [
                  {
                    presetId: type === 'oligo' ? 'pp_oligo' : 'pp_poly',
                    values: { grade },
                  },
                ],
              }));
              setDraft((prev) => ({
                ...prev,
                pregnancy: {
                  ...prev.pregnancy,
                  liquorVolume:
                    type === 'oligo'
                      ? 'Reduced (Oligohydramnios)'
                      : 'Increased (Polyhydramnios)',
                },
              }));
            }}
            onResetLiquorNormal={() => {
              handleUpdateOrgan('pp_liquor', (prev) => ({
                ...prev,
                status: 'normal',
                selectedPresets: [],
              }));
              setDraft((prev) => ({
                ...prev,
                pregnancy: {
                  ...prev.pregnancy,
                  liquorVolume: 'Adequate',
                },
              }));
            }}
            onChangePregnancy={(patch) =>
              setDraft((prev) => {
                const nextPregnancy = {
                  ...prev.pregnancy,
                  ...patch,
                  ...(patch.cervixLengthCm !== undefined ? { omitCervixLength: false } : {}),
                };
                let nextOrgans = prev.organs;
                if (patch.placentaLowerEdge !== undefined && prev.organs.pp_placenta !== undefined || patch.placentaLowerEdge !== undefined && (activeTemplate.kind === 'pregnancy_profile' || activeTemplate.kind === 'whole_abdomen_pregnancy')) {
                  const curPlac = nextOrgans.pp_placenta ?? DEFAULT_ORGAN;
                  if (
                    patch.placentaLowerEdge === 'Covering internal os' ||
                    patch.placentaLowerEdge === 'Reaching internal os' ||
                    patch.placentaLowerEdge === 'Low-lying'
                  ) {
                    const mappedType =
                      patch.placentaLowerEdge === 'Covering internal os'
                        ? 'Complete'
                        : patch.placentaLowerEdge === 'Reaching internal os'
                          ? 'Marginal'
                          : 'Low-lying';
                    const existingNonPrevia = curPlac.selectedPresets.filter(
                      (p) => p.presetId !== 'pp_previa'
                    );
                    nextOrgans = {
                      ...nextOrgans,
                      pp_placenta: {
                        ...curPlac,
                        excluded: false,
                        status: 'abnormal',
                        selectedPresets: [
                          ...existingNonPrevia,
                          { presetId: 'pp_previa', values: { type: mappedType, distance: '' } },
                        ],
                      },
                    };
                  } else if (patch.placentaLowerEdge === 'Away from internal os') {
                    const remaining = curPlac.selectedPresets.filter((p) => p.presetId !== 'pp_previa');
                    if (remaining.length !== curPlac.selectedPresets.length) {
                      nextOrgans = {
                        ...nextOrgans,
                        pp_placenta: {
                          ...curPlac,
                          status: remaining.length > 0 || curPlac.customFinding.trim() ? 'abnormal' : 'normal',
                          selectedPresets: remaining,
                        },
                      };
                    }
                  }
                }
                if (patch.cervixLengthCm !== undefined && patch.cervixLengthCm.trim() !== '') {
                  const curCx = prev.organs.pp_cervix ?? DEFAULT_ORGAN;
                  if (curCx.excluded) {
                    nextOrgans = {
                      ...nextOrgans,
                      pp_cervix: { ...curCx, excluded: false },
                    };
                  }
                }
                if (
                  patch.cardiacActivity === 'Present' &&
                  prev.pregnancy.cardiacActivity === 'Absent'
                ) {
                  let changed = false;
                  const updatedOrgans = { ...nextOrgans };
                  for (const obOrganId of ['pp_fetus', 'ep_gsac', 'ep_abortion'] as const) {
                    const obState = updatedOrgans[obOrganId];
                    if (!obState || obState.status !== 'abnormal') continue;
                    const filtered = obState.selectedPresets.filter(
                      (sp) => !NON_VIABLE_OB_IDS.has(sp.presetId)
                    );
                    if (filtered.length !== obState.selectedPresets.length) {
                      changed = true;
                      const hasRemaining =
                        filtered.length > 0 ||
                        Boolean(obState.customFinding.trim()) ||
                        Boolean(obState.customImpression.trim());
                      updatedOrgans[obOrganId] = {
                        ...obState,
                        status: hasRemaining ? 'abnormal' : 'normal',
                        selectedPresets: filtered,
                      };
                    }
                  }
                  if (changed) {
                    nextOrgans = updatedOrgans;
                  }
                }
                return {
                  ...prev,
                  organs: nextOrgans,
                  pregnancy: nextPregnancy,
                };
              })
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
            breastSide={activeTemplate.kind === 'breast' ? draft.breast.side : undefined}
            onUpdateOrgan={handleUpdateOrgan}
            onResetAllNormal={() => setResetNormalConfirmOpen(true)}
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
            recommendedAdvice={recommendedAdvice}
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

          {/* Bottom Quick Print & Save Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/95 px-3.5 py-2.5 shadow-sm ring-1 ring-slate-900/5 border border-slate-200/70">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveDraft}
                data-testid="bottom-save-draft-btn"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <Save className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                Save Draft
              </button>
              <button
                type="button"
                onClick={handleSaveAndNew}
                data-testid="bottom-save-new-btn"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                Save &amp; New
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                data-testid="bottom-print-btn"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print
              </button>
              <button
                type="button"
                onClick={handlePrintAndNext}
                data-testid="bottom-print-next-btn"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 px-3.5 text-xs font-bold text-white shadow-sm hover:from-emerald-400 hover:via-teal-400 hover:to-cyan-400 transition-all cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print &amp; Next
              </button>
            </div>
          </div>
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
            onFormatChange={(fmt: ReportFormat) =>
              setDraft((prev) => ({ ...prev, format: fmt }))
            }
            onToggleFitToOnePage={() =>
              setSettings((prev) => ({
                ...prev,
                print: {
                  ...prev.print,
                  fitToOnePage: !prev.print.fitToOnePage,
                },
              }))
            }
            onFocusOrgan={(organId: string) => {
              setMobileTab('edit');
              window.requestAnimationFrame(() => {
                const el = document.getElementById(`organ-row-${organId}`);
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  el.classList.remove('organ-flash-ring');
                  void el.offsetWidth;
                  el.classList.add('organ-flash-ring');
                }
              });
            }}
            onOpenSettings={() => {
              setSettingsInitialTab('profiles');
              setSettingsOpen(true);
            }}
            onCopyReport={() => {
              const lines = [
                activeTemplate.name.toUpperCase(),
                draft.patient.name ? `Patient: ${draft.patient.name}${draft.patient.age ? ` (${draft.patient.age} ${draft.patient.ageUnit} / ${draft.patient.sex})` : ''}` : '',
                '',
                ...renderedOrgans.map((o) => `${o.label}: ${o.classicText}`),
                '',
                `IMPRESSION:\n${finalImpressionText}`,
                ...(draft.adviceList.length > 0 || draft.customAdvice.trim()
                  ? ['', `Advice: ${[...draft.adviceList, draft.customAdvice.trim()].filter(Boolean).join(' ')}`]
                  : []),
              ].filter((l, i, arr) => !(l === '' && arr[i - 1] === ''));
              void navigator.clipboard?.writeText(lines.join('\n')).then(() => {
                showToast('Report text copied to clipboard.');
              });
            }}
          />
        </div>
      </main>

      {/* Mobile Sticky Bottom Dock (Edit | Preview | Print) */}
      <nav
        aria-label="Mobile quick navigation"
        className="no-print lg:hidden shrink-0 border-t border-slate-200 bg-white/95 backdrop-blur-md px-3 py-1.5 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setMobileTab('edit')}
            className={`flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mobileTab === 'edit'
                ? 'bg-teal-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Edit Form
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mobileTab === 'preview'
                ? 'bg-teal-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            A4 Preview
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex h-9 items-center justify-center gap-1 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print
          </button>
        </div>
      </nav>

      {/* Modals (Code-Split Lazy Chunks) */}
      <Suspense fallback={null}>
        {historyOpen && (
          <HistoryModal
            isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        reports={reports}
        templates={allTemplates}
        onAddQueuePatient={handleAddQueuePatient}
        onLoadReport={handleLoadHistoryReport}
        onDeleteReport={handleDeleteReport}
      />
        )}

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        initialTab={settingsInitialTab}
        settings={settings}
        onUpdateSettings={(next) => {
          settingsMediaModifiedRef.current = true;
          if (next.defaultChamberId !== settings.defaultChamberId) {
            setDraft((prev) => ({ ...prev, activeChamberId: next.defaultChamberId }));
          }
          setSettings(next);
        }}
        customPresets={customPresets}
        onDeleteCustomPreset={(id) =>
          setCustomPresets((prev) => prev.filter((p) => p.id !== id))
        }
        customTemplates={customTemplates}
        onDeleteCustomTemplate={(id) => {
          setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
          if (draft.templateId === id) {
            handleSelectTemplate('whole_abdomen');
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
          const fresh = createFreshDraft(settings, tpl.id);
          setDraft((prev) => ({
            ...prev,
            templateId: tpl.id,
            organs: fresh.organs,
            kubPvr: fresh.kubPvr,
            pregnancy: fresh.pregnancy,
            postpartum: fresh.postpartum,
            breast: fresh.breast,
            softTissue: fresh.softTissue,
            adviceList: fresh.adviceList,
            customAdvice: '',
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
        scanDate={draft.patient.date}
        onApplyLocalParse={handleApplyLocalParse}
        onApplyQuickFill={handleApplyQuickFill}
        onOpenAiKeySettings={() => {
          setSettingsInitialTab('ai');
          setSettingsOpen(true);
        }}
      />

      <AuthGateModal
        isOpen={authOpen || isBlockingAuthGate}
        blockingGate={isBlockingAuthGate}
        onClose={() => setAuthOpen(false)}
        commercialState={commercialState}
        onUpdateCommercialState={setCommercialState}
        onOpenUpgrade={() => setUpgradeOpen(true)}
        onOpenCentreAdmin={() => setCentreAdminOpen(true)}
        onOpenSuperAdmin={() => setSuperAdminOpen(true)}
      />

      <UpgradePlanModal
        isOpen={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        commercialState={commercialState}
        onUpdateCommercialState={setCommercialState}
      />

      <CentreAdminModal
        isOpen={centreAdminOpen}
        onClose={() => setCentreAdminOpen(false)}
        commercialState={commercialState}
        onUpdateCommercialState={setCommercialState}
        onOpenUpgrade={() => setUpgradeOpen(true)}
      />

      {superAdminOpen && (
        <SuperAdminModal
          isOpen={superAdminOpen}
          onClose={() => setSuperAdminOpen(false)}
          commercialState={commercialState}
          onUpdateCommercialState={setCommercialState}
        />
      )}
      </Suspense>

      <ConfirmDialog
        isOpen={resetNormalConfirmOpen}
        title="Reset All Findings to Normal?"
        message="This will clear all selected abnormal pathologies, custom organ notes, omitted organ toggles, and manual overrides back to normal defaults."
        confirmLabel="Yes, Reset"
        cancelLabel="No, Keep"
        tone="danger"
        onConfirm={() => {
          handleResetAllNormal();
          setResetNormalConfirmOpen(false);
          showToast('All organ findings reset to normal.');
        }}
        onCancel={() => setResetNormalConfirmOpen(false)}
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
