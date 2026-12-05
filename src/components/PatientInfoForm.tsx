import React from 'react';
import { UserRound } from 'lucide-react';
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

  const getActiveSexClass = (sexOption: PatientSex) => {
    if (sexOption === 'Male') {
      return 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-xs';
    }
    if (sexOption === 'Female') {
      return 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-xs';
    }
    return 'bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-xs';
  };

  const sexOptions: PatientSex[] = femaleOnly ? ['Female'] : ['Male', 'Female', 'Other'];

  return (
    <section
      aria-label="Patient Information"
      className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-900/5"
    >
      {/* Slim Colourful Top Accent Strip */}
      <div className="h-[3px] w-full bg-gradient-to-r from-sky-500 via-cyan-500 to-indigo-500" />

      <div className="p-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          {/* Row 1: Patient Name (with soft-tinted icon badge) + Age + Colour-Coded Sex Pills */}
          <div className="sm:col-span-5">
            <label
              htmlFor="patient-name"
              className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 mb-1"
            >
              <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-sky-100 text-sky-600 ring-1 ring-sky-200/80">
                <UserRound className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
              Patient Name
            </label>
            <input
              id="patient-name"
              type="text"
              value={patient.name}
              onChange={(e) => onChangePatient({ name: e.target.value })}
              placeholder="e.g. Md. Rafiqul Islam"
              className="h-8.5 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-colors"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="patient-age" className="block text-[11px] font-semibold text-slate-600 mb-1 leading-4">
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
                className="h-8.5 w-full rounded-l-lg border border-r-0 border-slate-200 bg-slate-50/50 px-2.5 text-sm font-mono-tabular font-medium text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-colors"
              />
              <select
                aria-label="Age Unit"
                value={patient.ageUnit}
                onChange={(e) => onChangePatient({ ageUnit: e.target.value as AgeUnit })}
                className="h-8.5 rounded-r-lg border border-slate-200 bg-slate-100/80 px-1.5 text-xs font-semibold text-slate-700 focus:border-cyan-600 focus:outline-none"
              >
                <option value="Yrs">Yrs</option>
                <option value="Mos">Mos</option>
                <option value="Days">Days</option>
              </select>
            </div>
          </div>

          <div className="sm:col-span-4">
            <span className="block text-[11px] font-semibold text-slate-600 mb-1 leading-4">Sex</span>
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
                        ? getActiveSexClass(sexOption)
                        : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                    }`}
                  >
                    {sexOption}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Referred By + Optional Phone + Scan Date + Ref / ID */}
          <div className={showPhone ? 'sm:col-span-4' : 'sm:col-span-5'}>
            <label htmlFor="patient-ref" className="block text-[11px] font-semibold text-slate-500 mb-0.5">
              Referred By
            </label>
            <input
              id="patient-ref"
              type="text"
              list="referring-doctors-datalist"
              value={patient.referredBy}
              onChange={(e) => onChangePatient({ referredBy: e.target.value })}
              placeholder="Dr. / Self"
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-colors"
            />
            {referringDoctors.length > 0 && (
              <datalist id="referring-doctors-datalist">
                {referringDoctors.map((doc) => (
                  <option key={doc} value={doc} />
                ))}
              </datalist>
            )}
          </div>

          {showPhone && (
            <div className="sm:col-span-3">
              <label htmlFor="patient-phone" className="block text-[11px] font-semibold text-slate-500 mb-0.5">
                Phone
              </label>
              <input
                id="patient-phone"
                type="tel"
                value={patient.phone}
                onChange={(e) => onChangePatient({ phone: e.target.value })}
                placeholder="017XX-XXXXXX"
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 text-xs font-mono-tabular text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-colors"
              />
            </div>
          )}

          <div className={showPhone ? 'sm:col-span-3' : 'sm:col-span-4'}>
            <label htmlFor="scan-date" className="block text-[11px] font-semibold text-slate-500 mb-0.5">
              Scan Date
            </label>
            <input
              id="scan-date"
              type="date"
              value={patient.date}
              onChange={(e) => onChangePatient({ date: e.target.value })}
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2 text-xs font-mono-tabular text-slate-900 focus:border-cyan-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-colors"
            />
          </div>

          <div className={showPhone ? 'sm:col-span-2' : 'sm:col-span-3'}>
            <label htmlFor="patient-id" className="block text-[11px] font-semibold text-slate-500 mb-0.5">
              Ref / ID
            </label>
            <input
              id="patient-id"
              type="text"
              value={patient.patientId}
              onChange={(e) => onChangePatient({ patientId: e.target.value })}
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2 text-xs font-mono-tabular text-slate-900 focus:border-cyan-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-colors"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
