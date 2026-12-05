import React, { useState } from 'react';
import { Calendar, Pencil, UserRound } from 'lucide-react';
import type { AgeUnit, AppSettings, PatientInfo, PatientSex } from '../types/usg';

interface PatientInfoFormProps {
  patient: PatientInfo;
  onChangePatient: (updates: Partial<PatientInfo>) => void;
  settings: AppSettings;
  femaleOnly?: boolean;
  referringDoctors?: string[];
}

export const PatientInfoForm: React.FC<PatientInfoFormProps> = ({
  patient,
  onChangePatient,
  settings,
  femaleOnly = false,
  referringDoctors = [],
}) => {
  const showPhone = Boolean(settings.showPhoneField);
  const [showMetaInputs, setShowMetaInputs] = useState(false);

  const sexOptions: PatientSex[] = femaleOnly ? ['Female'] : ['Male', 'Female', 'Other'];

  return (
    <section
      aria-label="Patient Information"
      className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200/80"
    >
      <div className="px-3 py-2.5 space-y-2">
        {/* Compact Header Strip with Inline Date / ID Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-teal-50 text-teal-700 ring-1 ring-teal-200/80">
              <UserRound className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
            Patient
          </div>

          <button
            type="button"
            onClick={() => setShowMetaInputs((v) => !v)}
            title="Edit Scan Date or Ref / ID"
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-100/80 px-2 py-0.5 text-[11px] font-mono-tabular font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <Calendar className="h-3 w-3 text-slate-400" aria-hidden="true" />
            <span>{patient.date || 'Today'}</span>
            <span className="text-slate-300">·</span>
            <span>{patient.patientId || 'Auto ID'}</span>
            <Pencil className="h-2.5 w-2.5 text-slate-400" aria-hidden="true" />
          </button>
        </div>

        {/* Row 1: Single Compact Row for Name + Age + Sex + Referred By */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <div className="sm:col-span-4">
            <label htmlFor="patient-name" className="sr-only">
              Patient Name
            </label>
            <input
              id="patient-name"
              type="text"
              value={patient.name}
              onChange={(e) => onChangePatient({ name: e.target.value })}
              placeholder="Patient Name (e.g. Md. Rafiqul Islam)"
              className="h-8.5 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/15 transition-colors"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="patient-age" className="sr-only">
              Age
            </label>
            <div className="flex">
              <input
                id="patient-age"
                type="text"
                inputMode="numeric"
                value={patient.age}
                onChange={(e) => onChangePatient({ age: e.target.value })}
                placeholder="Age"
                className="h-8.5 w-full min-w-0 rounded-l-lg border border-r-0 border-slate-200 bg-slate-50/50 px-2 text-sm font-mono-tabular font-medium text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/15 transition-colors"
              />
              <select
                aria-label="Age Unit"
                value={patient.ageUnit}
                onChange={(e) => onChangePatient({ ageUnit: e.target.value as AgeUnit })}
                className="h-8.5 rounded-r-lg border border-slate-200 bg-slate-100/80 px-1 text-[11px] font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
              >
                <option value="Yrs">Yrs</option>
                <option value="Mos">Mos</option>
                <option value="Days">Days</option>
              </select>
            </div>
          </div>

          <div className="sm:col-span-3">
            <div
              className={`grid ${femaleOnly ? 'grid-cols-1' : 'grid-cols-3'} gap-0.5 rounded-lg bg-slate-100/90 p-0.5 h-8.5 ring-1 ring-slate-200/70`}
              role="radiogroup"
              aria-label="Patient Sex"
            >
              {sexOptions.map((sexOption, idx, arr) => {
                const active = femaleOnly ? true : patient.sex === sexOption;
                return (
                  <button
                    key={sexOption}
                    id={active ? 'patient-sex-active' : undefined}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => onChangePatient({ sex: sexOption })}
                    onKeyDown={(e) => {
                      if (!femaleOnly && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) {
                        e.preventDefault();
                        const nextSex = arr[(idx + 1) % arr.length];
                        onChangePatient({ sex: nextSex });
                        window.requestAnimationFrame(() => {
                          document.getElementById('patient-sex-active')?.focus();
                        });
                      } else if (!femaleOnly && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) {
                        e.preventDefault();
                        const prevSex = arr[(idx - 1 + arr.length) % arr.length];
                        onChangePatient({ sex: prevSex });
                        window.requestAnimationFrame(() => {
                          document.getElementById('patient-sex-active')?.focus();
                        });
                      }
                    }}
                    className={`rounded-md text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-teal-700 text-white shadow-2xs'
                        : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                    }`}
                  >
                    {sexOption}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="patient-ref" className="sr-only">
              Referred By
            </label>
            <input
              id="patient-ref"
              type="text"
              list="referring-doctors-datalist"
              value={patient.referredBy}
              onChange={(e) => onChangePatient({ referredBy: e.target.value })}
              placeholder="Ref. By (Dr. / Self)"
              className="h-8.5 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/15 transition-colors"
            />
            {referringDoctors.length > 0 && (
              <datalist id="referring-doctors-datalist">
                {referringDoctors.map((doc) => (
                  <option key={doc} value={doc} />
                ))}
              </datalist>
            )}
          </div>
        </div>

        {/* Collapsible Row 2: Scan Date, Ref / ID & Optional Phone */}
        {(showMetaInputs || showPhone) && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 border-t border-slate-100 pt-2">
            {showPhone && (
              <div className="sm:col-span-4">
                <label htmlFor="patient-phone" className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                  Phone
                </label>
                <input
                  id="patient-phone"
                  type="tel"
                  value={patient.phone}
                  onChange={(e) => onChangePatient({ phone: e.target.value })}
                  placeholder="017XX-XXXXXX"
                  className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 text-xs font-mono-tabular text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/15 transition-colors"
                />
              </div>
            )}

            {showMetaInputs && (
              <>
                <div className={showPhone ? 'sm:col-span-4' : 'sm:col-span-6'}>
                  <label htmlFor="scan-date" className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                    Scan Date
                  </label>
                  <input
                    id="scan-date"
                    type="date"
                    value={patient.date}
                    onChange={(e) => onChangePatient({ date: e.target.value })}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/15 transition-colors"
                  />
                </div>

                <div className={showPhone ? 'sm:col-span-4' : 'sm:col-span-6'}>
                  <label htmlFor="patient-id" className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                    Ref / ID
                  </label>
                  <input
                    id="patient-id"
                    type="text"
                    value={patient.patientId}
                    onChange={(e) => onChangePatient({ patientId: e.target.value })}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/15 transition-colors"
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
