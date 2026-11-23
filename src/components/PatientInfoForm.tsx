import React from 'react';
import { Plus, Building2, Stethoscope } from 'lucide-react';
import type {
  AgeUnit,
  AppSettings,
  PatientInfo,
  PatientSex,
  ScanTemplate,
} from '../types/usg';

interface PatientInfoFormProps {
  templates: ScanTemplate[];
  activeTemplateId: string;
  onSelectTemplate: (templateId: string) => void;
  onOpenCreateTemplate: () => void;
  patient: PatientInfo;
  onChangePatient: (updates: Partial<PatientInfo>) => void;
  settings: AppSettings;
  activeDoctorId: string;
  activeChamberId: string;
  onChangeDoctorId: (id: string) => void;
  onChangeChamberId: (id: string) => void;
}

export const PatientInfoForm: React.FC<PatientInfoFormProps> = ({
  templates,
  activeTemplateId,
  onSelectTemplate,
  onOpenCreateTemplate,
  patient,
  onChangePatient,
  settings,
  activeDoctorId,
  activeChamberId,
  onChangeDoctorId,
  onChangeChamberId,
}) => {
  return (
    <section className="space-y-4">
      {/* Scan Template Selector + Active Profile Switcher */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-sm font-bold text-slate-900">Scan Template</h2>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500 tabular-nums">{templates.length} templates</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Profile Context Selector: Doctor dropdown in Diagnostic Center Mode, Chamber dropdown in Individual Doctor Mode */}
            {settings.profileMode === 'diagnostic_center' ? (
              <div className="flex items-center gap-1.5">
                <Stethoscope className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                <select
                  aria-label="Reporting Sonologist"
                  value={activeDoctorId}
                  onChange={(e) => onChangeDoctorId(e.target.value)}
                  className="h-7 max-w-[200px] truncate rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
                >
                  {settings.doctors.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                <select
                  aria-label="Active Chamber Header"
                  value={activeChamberId}
                  onChange={(e) => onChangeChamberId(e.target.value)}
                  className="h-7 max-w-[210px] truncate rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
                >
                  {settings.chambers.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenCreateTemplate}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Custom Template
            </button>
          </div>
        </div>

        {/* 1-Click Template Buttons Grouped by Clinical Category */}
        <div className="mt-3 space-y-2" role="radiogroup" aria-label="Select ultrasound scan template">
          {(() => {
            const groups: Array<{ label: string; items: ScanTemplate[] }> = [];
            const findOrAdd = (label: string) => {
              let g = groups.find((x) => x.label === label);
              if (!g) {
                g = { label, items: [] };
                groups.push(g);
              }
              return g;
            };
            for (const tpl of templates) {
              const cat =
                tpl.category === 'Obstetrics'
                  ? 'Obstetrics'
                  : tpl.category === 'Small Parts & Superficial' || tpl.category === 'Small Parts'
                    ? 'Small Parts & Superficial'
                    : tpl.isCustom
                      ? 'Custom'
                      : 'Abdomen & Pelvis';
              findOrAdd(cat).items.push(tpl);
            }
            return groups.map((group) => (
              <div key={group.label} className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mr-1 min-w-[116px]">
                  {group.label}
                </span>
                {group.items.map((tpl) => {
                  const isActive = tpl.id === activeTemplateId;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => onSelectTemplate(tpl.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-teal-700 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-900'
                      }`}
                    >
                      {tpl.shortTitle}
                    </button>
                  );
                })}
              </div>
            ));
          })()}
        </div>
      </div>

      {/* Patient Demographics Grid */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="font-display text-sm font-bold text-slate-900">Patient Information</h2>
          <span className="font-mono-tabular text-xs text-slate-500">ID: {patient.patientId || '—'}</span>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-3">
          {/* Patient Name */}
          <div className="sm:col-span-5">
            <label htmlFor="patient-name" className="block text-xs font-medium text-slate-600 mb-1">
              Patient Name
            </label>
            <input
              id="patient-name"
              type="text"
              value={patient.name}
              onChange={(e) => onChangePatient({ name: e.target.value })}
              placeholder="e.g. Md. Rafiqul Islam"
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          {/* Age + Unit */}
          <div className="sm:col-span-3">
            <label htmlFor="patient-age" className="block text-xs font-medium text-slate-600 mb-1">
              Age
            </label>
            <div className="flex">
              <input
                id="patient-age"
                type="text"
                inputMode="numeric"
                value={patient.age}
                onChange={(e) => onChangePatient({ age: e.target.value })}
                placeholder="45"
                className="h-9 w-full rounded-l-md border border-r-0 border-slate-300 bg-white px-2.5 text-sm font-mono-tabular text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <select
                aria-label="Age Unit"
                value={patient.ageUnit}
                onChange={(e) => onChangePatient({ ageUnit: e.target.value as AgeUnit })}
                className="h-9 rounded-r-md border border-slate-300 bg-slate-50 px-1.5 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
              >
                <option value="Yrs">Yrs</option>
                <option value="Mos">Mos</option>
                <option value="Days">Days</option>
              </select>
            </div>
          </div>

          {/* Sex Segmented Control */}
          <div className="sm:col-span-4">
            <span className="block text-xs font-medium text-slate-600 mb-1">Sex</span>
            <div className="grid grid-cols-3 rounded-md bg-slate-100 p-0.5 h-9" role="radiogroup" aria-label="Patient Sex">
              {(['Male', 'Female', 'Other'] as PatientSex[]).map((sexOption) => {
                const active = patient.sex === sexOption;
                return (
                  <button
                    key={sexOption}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onChangePatient({ sex: sexOption })}
                    className={`rounded text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sexOption}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Referred By */}
          <div className="sm:col-span-4">
            <label htmlFor="patient-ref" className="block text-xs font-medium text-slate-600 mb-1">
              Referred By
            </label>
            <input
              id="patient-ref"
              type="text"
              value={patient.referredBy}
              onChange={(e) => onChangePatient({ referredBy: e.target.value })}
              placeholder="Dr. / Self"
              className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          {/* Phone */}
          <div className="sm:col-span-3">
            <label htmlFor="patient-phone" className="block text-xs font-medium text-slate-600 mb-1">
              Phone
            </label>
            <input
              id="patient-phone"
              type="tel"
              value={patient.phone}
              onChange={(e) => onChangePatient({ phone: e.target.value })}
              placeholder="017XX-XXXXXX"
              className="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs font-mono-tabular text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          {/* Scan Date */}
          <div className="sm:col-span-3">
            <label htmlFor="scan-date" className="block text-xs font-medium text-slate-600 mb-1">
              Scan Date
            </label>
            <input
              id="scan-date"
              type="date"
              value={patient.date}
              onChange={(e) => onChangePatient({ date: e.target.value })}
              className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          {/* Patient ID */}
          <div className="sm:col-span-2">
            <label htmlFor="patient-id" className="block text-xs font-medium text-slate-600 mb-1">
              Ref / ID
            </label>
            <input
              id="patient-id"
              type="text"
              value={patient.patientId}
              onChange={(e) => onChangePatient({ patientId: e.target.value })}
              className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
