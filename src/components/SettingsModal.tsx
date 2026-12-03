import React, { useRef, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  Upload,
  Download,
  Building2,
  UserRound,
  Printer,
  Database,
} from 'lucide-react';
import type {
  AppSettings,
  ChamberHeader,
  CustomPresetRecord,
  DoctorProfile,
  ScanTemplate,
} from '../types/usg';
import { generateId } from '../utils/storage';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  customPresets: CustomPresetRecord[];
  onDeleteCustomPreset: (id: string) => void;
  customTemplates: ScanTemplate[];
  onDeleteCustomTemplate: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => { ok: boolean; message: string };
}

type SettingsTab = 'profiles' | 'print' | 'presets' | 'backup';

function readImageAsDataUrl(file: File, onLoaded: (url: string) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onLoaded(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  customPresets,
  onDeleteCustomPreset,
  customTemplates,
  onDeleteCustomTemplate,
  onExportBackup,
  onImportBackup,
}) => {
  const [tab, setTab] = useState<SettingsTab>('profiles');
  const [importStatus, setImportStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'preset' | 'template';
    id: string;
    label: string;
  } | null>(null);
  const backupFileRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const updateDoctorInList = (id: string, patch: Partial<DoctorProfile>) => {
    onUpdateSettings({
      ...settings,
      doctors: settings.doctors.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    });
  };

  const addDoctor = () => {
    const newDoc: DoctorProfile = {
      id: generateId('doc'),
      name: 'Dr. New Sonologist',
      degrees: 'MBBS, DMU',
      designation: 'Consultant Sonologist',
      bmdcReg: 'BMDC Reg: A-',
      signatureDataUrl: '',
    };
    onUpdateSettings({
      ...settings,
      doctors: [...settings.doctors, newDoc],
    });
  };

  const removeDoctor = (id: string) => {
    if (settings.doctors.length <= 1) return;
    const remaining = settings.doctors.filter((d) => d.id !== id);
    onUpdateSettings({
      ...settings,
      doctors: remaining,
      defaultDoctorId:
        settings.defaultDoctorId === id ? remaining[0].id : settings.defaultDoctorId,
    });
  };

  const updateChamberInList = (id: string, patch: Partial<ChamberHeader>) => {
    onUpdateSettings({
      ...settings,
      chambers: settings.chambers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const addChamber = () => {
    const nextChamber: ChamberHeader = {
      id: generateId('ch'),
      name: 'New Consultation Chamber',
      subtitle: 'Ultrasonography Unit',
      address: 'Dhaka, Bangladesh',
      phone: '',
      logoDataUrl: '',
    };
    onUpdateSettings({
      ...settings,
      chambers: [...settings.chambers, nextChamber],
    });
  };

  const removeChamber = (id: string) => {
    if (settings.chambers.length <= 1) return;
    const remaining = settings.chambers.filter((c) => c.id !== id);
    onUpdateSettings({
      ...settings,
      chambers: remaining,
      defaultChamberId:
        settings.defaultChamberId === id ? remaining[0].id : settings.defaultChamberId,
    });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const res = onImportBackup(reader.result);
        setImportStatus(res);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 id="settings-modal-title" className="font-display text-base font-bold text-slate-900">
              Clinical Profiles, Print &amp; Backup Settings
            </h2>
            <p className="text-xs text-slate-500">All settings are saved automatically offline</p>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Settings Tab Bar */}
        <div className="flex gap-1 border-b border-slate-200 bg-slate-50 px-5 py-2 overflow-x-auto" role="tablist">
          {(
            [
              { id: 'profiles', label: 'Doctor & Center Profiles', icon: Building2 },
              { id: 'print', label: 'Print & Pad Margins', icon: Printer },
              { id: 'presets', label: `Saved Presets & Templates (${customPresets.length + customTemplates.length})`, icon: UserRound },
              { id: 'backup', label: 'Backup & Restore', icon: Database },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="clinical-scroll flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'profiles' && (
            <>
              {/* Profile Mode Selector */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                  Workspace Mode
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Profile Mode">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={settings.profileMode === 'individual'}
                    onClick={() => onUpdateSettings({ ...settings, profileMode: 'individual' })}
                    className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                      settings.profileMode === 'individual'
                        ? 'border-teal-700 bg-teal-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">Individual Doctor Mode</div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      1 personal doctor profile + multiple chamber headers you visit.
                    </p>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={settings.profileMode === 'diagnostic_center'}
                    onClick={() => onUpdateSettings({ ...settings, profileMode: 'diagnostic_center' })}
                    className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                      settings.profileMode === 'diagnostic_center'
                        ? 'border-teal-700 bg-teal-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">Diagnostic Center Mode</div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Fixed clinic header/pad + Manage multiple sonologists selectable on main screen.
                    </p>
                  </button>
                </div>
              </div>

              {/* Individual Doctor Mode Form */}
              {settings.profileMode === 'individual' ? (
                <div className="space-y-5">
                  <div className="rounded-lg border border-slate-200 p-4 space-y-3">
                    <h4 className="font-display text-sm font-bold text-slate-900">My Doctor Profile</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
                        <input
                          type="text"
                          value={settings.individualDoctor.name}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              individualDoctor: { ...settings.individualDoctor, name: e.target.value },
                            })
                          }
                          className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Degrees</label>
                        <input
                          type="text"
                          value={settings.individualDoctor.degrees}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              individualDoctor: { ...settings.individualDoctor, degrees: e.target.value },
                            })
                          }
                          className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Designation</label>
                        <input
                          type="text"
                          value={settings.individualDoctor.designation}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              individualDoctor: { ...settings.individualDoctor, designation: e.target.value },
                            })
                          }
                          className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">BMDC Registration</label>
                        <input
                          type="text"
                          value={settings.individualDoctor.bmdcReg}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              individualDoctor: { ...settings.individualDoctor, bmdcReg: e.target.value },
                            })
                          }
                          className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs font-mono-tabular text-slate-900"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <label className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        Upload Digital Signature
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              readImageAsDataUrl(file, (url) =>
                                onUpdateSettings({
                                  ...settings,
                                  individualDoctor: {
                                    ...settings.individualDoctor,
                                    signatureDataUrl: url,
                                  },
                                })
                              );
                            }
                          }}
                        />
                      </label>
                      {settings.individualDoctor.signatureDataUrl && (
                        <div className="flex items-center gap-2">
                          <img
                            src={settings.individualDoctor.signatureDataUrl}
                            alt="Doctor signature preview"
                            referrerPolicy="no-referrer"
                            className="h-8 border border-slate-200 rounded bg-white px-2 object-contain"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                ...settings,
                                individualDoctor: { ...settings.individualDoctor, signatureDataUrl: '' },
                              })
                            }
                            className="text-xs text-red-600 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Multiple Chamber Headers */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display text-sm font-bold text-slate-900">
                        My Chambers ({settings.chambers.length})
                      </h4>
                      <button
                        type="button"
                        onClick={addChamber}
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-teal-700 px-2.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Chamber
                      </button>
                    </div>

                    {settings.chambers.map((chamber) => {
                      const isActiveChamber = settings.defaultChamberId === chamber.id;
                      return (
                      <div
                        key={chamber.id}
                        className={`rounded-lg border p-3.5 space-y-2.5 ${
                          isActiveChamber
                            ? 'border-teal-600/60 bg-teal-50/20'
                            : 'border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-bold text-slate-800 truncate">{chamber.name}</span>
                            {isActiveChamber ? (
                              <span className="rounded bg-teal-700 px-1.5 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap shrink-0">
                                Active Header
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateSettings({
                                    ...settings,
                                    defaultChamberId: chamber.id,
                                  })
                                }
                                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-teal-600 hover:text-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Set Active
                              </button>
                            )}
                          </div>
                          {settings.chambers.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeChamber(chamber.id)}
                              className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline shrink-0 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Remove
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            value={chamber.name}
                            onChange={(e) => updateChamberInList(chamber.id, { name: e.target.value })}
                            placeholder="Chamber Name"
                            className="h-8 rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                          />
                          <input
                            type="text"
                            value={chamber.subtitle}
                            onChange={(e) => updateChamberInList(chamber.id, { subtitle: e.target.value })}
                            placeholder="Department / Subtitle"
                            className="h-8 rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                          />
                          <input
                            type="text"
                            value={chamber.address}
                            onChange={(e) => updateChamberInList(chamber.id, { address: e.target.value })}
                            placeholder="Address"
                            className="h-8 rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                          />
                          <input
                            type="text"
                            value={chamber.phone}
                            onChange={(e) => updateChamberInList(chamber.id, { phone: e.target.value })}
                            placeholder="Phone / Hotline"
                            className="h-8 rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                          />
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Diagnostic Center Mode */
                <div className="space-y-5">
                  <div className="rounded-lg border border-slate-200 p-4 space-y-3">
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Diagnostic Center Header (Blank A4 Mode)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Center Name</label>
                        <input
                          type="text"
                          value={settings.centerHeader.name}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              centerHeader: { ...settings.centerHeader, name: e.target.value },
                            })
                          }
                          className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Department Subtitle</label>
                        <input
                          type="text"
                          value={settings.centerHeader.subtitle}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              centerHeader: { ...settings.centerHeader, subtitle: e.target.value },
                            })
                          }
                          className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Address</label>
                        <input
                          type="text"
                          value={settings.centerHeader.address}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              centerHeader: { ...settings.centerHeader, address: e.target.value },
                            })
                          }
                          className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Phone / Hotline</label>
                        <input
                          type="text"
                          value={settings.centerHeader.phone}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              centerHeader: { ...settings.centerHeader, phone: e.target.value },
                            })
                          }
                          className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <label className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        Upload Center Logo
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              readImageAsDataUrl(file, (url) =>
                                onUpdateSettings({
                                  ...settings,
                                  centerHeader: { ...settings.centerHeader, logoDataUrl: url },
                                })
                              );
                            }
                          }}
                        />
                      </label>
                      {settings.centerHeader.logoDataUrl && (
                        <div className="flex items-center gap-2">
                          <img
                            src={settings.centerHeader.logoDataUrl}
                            alt="Clinic logo preview"
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 rounded border border-slate-200 object-contain"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                ...settings,
                                centerHeader: { ...settings.centerHeader, logoDataUrl: '' },
                              })
                            }
                            className="text-xs text-red-600 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Manage Doctors List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display text-sm font-bold text-slate-900">
                        Manage Doctors / Sonologists ({settings.doctors.length})
                      </h4>
                      <button
                        type="button"
                        onClick={addDoctor}
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-teal-700 px-2.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Sonologist
                      </button>
                    </div>

                    {settings.doctors.map((doc) => (
                      <div key={doc.id} className="rounded-lg border border-slate-200 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">{doc.name}</span>
                          {settings.doctors.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeDoctor(doc.id)}
                              className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Remove
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            value={doc.name}
                            onChange={(e) => updateDoctorInList(doc.id, { name: e.target.value })}
                            placeholder="Doctor Name"
                            className="h-8 rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                          />
                          <input
                            type="text"
                            value={doc.degrees}
                            onChange={(e) => updateDoctorInList(doc.id, { degrees: e.target.value })}
                            placeholder="Degrees (MBBS, FCPS, DMU)"
                            className="h-8 rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                          />
                          <input
                            type="text"
                            value={doc.designation}
                            onChange={(e) => updateDoctorInList(doc.id, { designation: e.target.value })}
                            placeholder="Designation"
                            className="h-8 rounded-md border border-slate-300 px-2.5 text-xs text-slate-900"
                          />
                          <input
                            type="text"
                            value={doc.bmdcReg}
                            onChange={(e) => updateDoctorInList(doc.id, { bmdcReg: e.target.value })}
                            placeholder="BMDC Reg No."
                            className="h-8 rounded-md border border-slate-300 px-2.5 text-xs font-mono-tabular text-slate-900"
                          />
                        </div>
                        <div className="flex items-center gap-3">
                          <label className="inline-flex h-7 items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                            <Upload className="h-3 w-3" />
                            Signature Image
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  readImageAsDataUrl(file, (url) =>
                                    updateDoctorInList(doc.id, { signatureDataUrl: url })
                                  );
                                }
                              }}
                            />
                          </label>
                          {doc.signatureDataUrl && (
                            <img
                              src={doc.signatureDataUrl}
                              alt={`${doc.name} signature`}
                              referrerPolicy="no-referrer"
                              className="h-7 rounded border border-slate-200 px-1.5 object-contain"
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'print' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                  Paper &amp; Letterhead Mode
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Print Mode">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={settings.print.mode === 'blank_a4'}
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        print: { ...settings.print, mode: 'blank_a4' },
                      })
                    }
                    className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                      settings.print.mode === 'blank_a4'
                        ? 'border-teal-700 bg-teal-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">Blank A4 Mode</div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Prints your customizable Clinic/Chamber Header, Logo, and Doctor Footer on plain A4 paper.
                    </p>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={settings.print.mode === 'preprinted_pad'}
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        print: { ...settings.print, mode: 'preprinted_pad' },
                      })
                    }
                    className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                      settings.print.mode === 'preprinted_pad'
                        ? 'border-teal-700 bg-teal-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">Pre-Printed Pad Mode</div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Hides digital header and reserves exact Top &amp; Bottom margins for physical clinic letterheads.
                    </p>
                  </button>
                </div>
              </div>

              {settings.print.mode === 'preprinted_pad' && (
                <div className="rounded-lg border border-slate-200 p-4 space-y-4">
                  <h4 className="font-display text-sm font-bold text-slate-900">
                    Pre-Printed Pad Calibration
                  </h4>
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <label htmlFor="pad-top-slider" className="font-medium text-slate-700">
                        Top Margin (Letterhead Height)
                      </label>
                      <span className="font-mono-tabular font-bold text-teal-800">
                        {settings.print.padTopMarginMm} mm
                      </span>
                    </div>
                    <input
                      id="pad-top-slider"
                      type="range"
                      min={0}
                      max={100}
                      value={settings.print.padTopMarginMm}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          print: { ...settings.print, padTopMarginMm: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-teal-700"
                    />
                    <div className="flex justify-between text-[11px] text-slate-400 font-mono-tabular">
                      <span>0 mm</span>
                      <span>50 mm</span>
                      <span>100 mm</span>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <label htmlFor="pad-bottom-slider" className="font-medium text-slate-700">
                        Bottom Margin (Pre-Printed Footer Height)
                      </label>
                      <span className="font-mono-tabular font-bold text-teal-800">
                        {settings.print.padBottomMarginMm} mm
                      </span>
                    </div>
                    <input
                      id="pad-bottom-slider"
                      type="range"
                      min={0}
                      max={60}
                      value={settings.print.padBottomMarginMm}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          print: { ...settings.print, padBottomMarginMm: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-teal-700"
                    />
                    <div className="flex justify-between text-[11px] text-slate-400 font-mono-tabular">
                      <span>0 mm</span>
                      <span>30 mm</span>
                      <span>60 mm</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-slate-200 p-4 space-y-3">
                <h4 className="font-display text-sm font-bold text-slate-900">
                  1-Page A4 Scaling &amp; Footer Options
                </h4>
                <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                  <span>Auto-Compact Mode (automatically scales 10.5pt down to 8.5pt to prevent 2nd page spill)</span>
                  <input
                    type="checkbox"
                    checked={settings.print.autoCompact}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        print: { ...settings.print, autoCompact: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                  <span>Show Doctor Signature Block in Report Footer</span>
                  <input
                    type="checkbox"
                    checked={settings.print.showSignature}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        print: { ...settings.print, showSignature: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                  <span>Show Phone Field in Form &amp; Header</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.showPhoneField)}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        showPhoneField: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                  <span>Show Individual Parameter GA / Dating next to BPD, HC, AC, FL, CRL in Pregnancy Report</span>
                  <input
                    type="checkbox"
                    data-testid="toggle-per-parameter-edd"
                    checked={Boolean(settings.showPerParameterEdd)}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        showPerParameterEdd: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>
              </div>
            </div>
          )}

          {tab === 'presets' && (
            <div className="space-y-5">
              <div>
                <h4 className="font-display text-sm font-bold text-slate-900 mb-2">
                  My Saved Abnormal Presets ({customPresets.length})
                </h4>
                {customPresets.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No custom presets saved yet. Type a custom finding under any abnormal organ and click &quot;Save to My Presets&quot;.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {customPresets.map((cp) => (
                      <div key={cp.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900">{cp.label}</div>
                          <div className="text-slate-600 truncate">{cp.findingText}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              kind: 'preset',
                              id: cp.id,
                              label: cp.label,
                            })
                          }
                          className="text-red-600 hover:underline shrink-0 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-display text-sm font-bold text-slate-900 mb-2">
                  My Custom Scan Templates ({customTemplates.length})
                </h4>
                {customTemplates.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No custom templates created yet. Click &quot;+ Create Custom Template&quot; in the main workspace to build one.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {customTemplates.map((tpl) => (
                      <div key={tpl.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900">{tpl.name}</div>
                          <div className="text-slate-500">{tpl.organs.length} organs · {tpl.category}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              kind: 'template',
                              id: tpl.id,
                              label: tpl.name,
                            })
                          }
                          className="text-red-600 hover:underline shrink-0 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'backup' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 p-4 space-y-3">
                <h4 className="font-display text-sm font-bold text-slate-900">
                  Full Local Data Backup &amp; Restore
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Export all archived reports, drafts, doctor/clinic profiles, signatures, custom templates, and saved presets as a single portable JSON file. Restore it anytime on another PC or browser.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onExportBackup}
                    className="inline-flex h-9 items-center gap-2 rounded-md bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export JSON Backup
                  </button>

                  <button
                    type="button"
                    onClick={() => backupFileRef.current?.click()}
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import JSON Backup
                  </button>
                  <input
                    ref={backupFileRef}
                    type="file"
                    accept="application/json,.json"
                    className="sr-only"
                    onChange={handleImportFile}
                  />
                </div>

                {importStatus && (
                  <p
                    className={`text-xs font-medium ${
                      importStatus.ok ? 'text-teal-700' : 'text-red-700'
                    }`}
                  >
                    {importStatus.message}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === 'template'
            ? 'Delete Custom Template?'
            : 'Delete Custom Preset?'
        }
        message={`Are you sure you want to delete "${pendingDelete?.label || ''}"? This action cannot be undone.`}
        confirmLabel="Yes, Delete"
        cancelLabel="No, Keep"
        tone="danger"
        onConfirm={() => {
          if (pendingDelete) {
            if (pendingDelete.kind === 'preset') {
              onDeleteCustomPreset(pendingDelete.id);
            } else {
              onDeleteCustomTemplate(pendingDelete.id);
            }
            setPendingDelete(null);
          }
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
