import React, { useMemo, useState } from 'react';
import { X, Search, Edit2, Copy, Printer, Trash2, FileText, UserPlus } from 'lucide-react';
import type { PatientSex, SavedReportRecord, ScanTemplate } from '../types/usg';
import { formatDisplayDate } from '../utils/biometry';
import { ConfirmDialog } from './ConfirmDialog';

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  reports: SavedReportRecord[];
  templates?: ScanTemplate[];
  onAddQueuePatient?: (params: {
    name: string;
    age: string;
    sex: PatientSex;
    templateId: string;
    referredBy: string;
  }) => void;
  onLoadReport: (record: SavedReportRecord, mode: 'edit' | 'duplicate' | 'print') => void;
  onDeleteReport: (id: string) => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  isOpen,
  onClose,
  reports,
  templates = [],
  onAddQueuePatient,
  onLoadReport,
  onDeleteReport,
}) => {
  const [activeTab, setActiveTab] = useState<'completed' | 'draft'>('completed');
  const [query, setQuery] = useState('');
  const [pendingDeleteRecord, setPendingDeleteRecord] = useState<SavedReportRecord | null>(null);
  const [qName, setQName] = useState('');
  const [qAge, setQAge] = useState('');
  const [qSex, setQSex] = useState<PatientSex>('Female');
  const [qTemplateId, setQTemplateId] = useState('whole_abdomen');
  const [qRefBy, setQRefBy] = useState('');

  const completedCount = useMemo(
    () => reports.filter((r) => r.status === 'completed').length,
    [reports]
  );
  const draftsCount = useMemo(
    () => reports.filter((r) => r.status === 'draft').length,
    [reports]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports
      .filter((r) => r.status === activeTab)
      .filter((r) => {
        if (!q) return true;
        return (
          r.patient.name.toLowerCase().includes(q) ||
          r.patient.phone.toLowerCase().includes(q) ||
          r.patient.date.toLowerCase().includes(q) ||
          r.patient.patientId.toLowerCase().includes(q) ||
          r.templateName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [reports, activeTab, query]);

  if (!isOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-modal-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 id="history-modal-title" className="font-display text-base font-bold text-slate-900">
              Patient Archive &amp; Drafts
            </h2>
            <p className="text-xs text-slate-500">Stored locally on this device for offline access</p>
          </div>
          <button
            type="button"
            aria-label="Close archive"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="inline-flex rounded-lg bg-slate-200/75 p-0.5" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'completed'}
              onClick={() => setActiveTab('completed')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'completed'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Completed Reports ({completedCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'draft'}
              onClick={() => setActiveTab('draft')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'draft'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Waiting Queue &amp; Drafts ({draftsCount})
            </button>
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              aria-label="Search reports by patient name, phone, or date"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, phone, or date..."
              className="h-8 w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Receptionist / Assistant Quick Waiting Queue Entry Bar */}
        {activeTab === 'draft' && onAddQueuePatient && templates.length > 0 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!qName.trim()) return;
              onAddQueuePatient({
                name: qName.trim(),
                age: qAge.trim(),
                sex: qSex,
                templateId: qTemplateId,
                referredBy: qRefBy.trim(),
              });
              setQName('');
              setQAge('');
            }}
            className="border-b border-teal-100 bg-teal-50/50 px-5 py-2.5 space-y-2"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-teal-900">
              <span>Quick Add Patient to Today&apos;s Waiting Queue (Assistant / Reception)</span>
              <span className="text-slate-500 font-normal">Press Enter to add next patient</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={qName}
                onChange={(e) => setQName(e.target.value)}
                placeholder="Patient Name *"
                className="col-span-2 sm:col-span-3 h-8 rounded border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              <input
                type="text"
                inputMode="numeric"
                value={qAge}
                onChange={(e) => setQAge(e.target.value)}
                placeholder="Age"
                className="col-span-1 sm:col-span-1 h-8 rounded border border-slate-300 bg-white px-2 text-xs font-mono-tabular text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              <select
                aria-label="Queue Patient Sex"
                value={qSex}
                onChange={(e) => setQSex(e.target.value as PatientSex)}
                className="col-span-1 sm:col-span-2 h-8 rounded border border-slate-300 bg-white px-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
              <select
                aria-label="Queue Scan Template"
                value={qTemplateId}
                onChange={(e) => setQTemplateId(e.target.value)}
                className="col-span-2 sm:col-span-3 h-8 rounded border border-slate-300 bg-white px-1.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.shortTitle}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={qRefBy}
                onChange={(e) => setQRefBy(e.target.value)}
                placeholder="Ref. By"
                className="col-span-1 sm:col-span-2 h-8 rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!qName.trim()}
                className="col-span-1 sm:col-span-1 inline-flex h-8 items-center justify-center gap-1 rounded bg-teal-700 px-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-45 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span className="sm:hidden">Add</span>
              </button>
            </div>
          </form>
        )}

        {/* List Body */}
        <div className="clinical-scroll flex-1 overflow-y-auto divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
              <FileText className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                {query.trim()
                  ? 'No matching records found'
                  : activeTab === 'completed'
                    ? 'No completed reports archived yet'
                    : 'No saved drafts yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {activeTab === 'completed'
                  ? 'Use "Save & New" or Print to archive completed reports.'
                  : 'Use "Save Draft" to store work-in-progress studies.'}
              </p>
            </div>
          ) : (
            filtered.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold text-slate-900">
                      {rec.patient.name.trim() || 'Unnamed Patient'}
                    </span>
                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-xs text-slate-600 tabular-nums">
                      {rec.patient.age ? `${rec.patient.age} ${rec.patient.ageUnit}` : 'Age —'} / {rec.patient.sex}
                    </span>
                    {rec.patient.phone && (
                      <>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="font-mono-tabular text-xs text-slate-500">
                          {rec.patient.phone}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-teal-800">{rec.templateName}</span>
                    <span>·</span>
                    <span className="font-mono-tabular">{formatDisplayDate(rec.patient.date)}</span>
                    <span>·</span>
                    <span className="font-mono-tabular">{rec.patient.patientId}</span>
                  </div>
                  {rec.impressionPreview && (
                    <p className="mt-1 text-xs text-slate-600 line-clamp-1">
                      {rec.impressionPreview}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onLoadReport(rec, 'edit');
                      onClose();
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 cursor-pointer"
                  >
                    <Edit2 className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onLoadReport(rec, 'duplicate');
                      onClose();
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onLoadReport(rec, 'print');
                      onClose();
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded bg-teal-700 px-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                  >
                    <Printer className="h-3 w-3" />
                    Re-print
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete report for ${rec.patient.name || 'Unnamed Patient'}`}
                    onClick={() => setPendingDeleteRecord(rec)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteRecord)}
        title="Delete Saved Report?"
        message={`Are you sure you want to permanently remove the ${pendingDeleteRecord?.templateName || 'report'} for ${pendingDeleteRecord?.patient.name.trim() || 'Unnamed Patient'}?`}
        confirmLabel="Yes, Delete"
        cancelLabel="No, Keep"
        tone="danger"
        onConfirm={() => {
          if (pendingDeleteRecord) {
            onDeleteReport(pendingDeleteRecord.id);
            setPendingDeleteRecord(null);
          }
        }}
        onCancel={() => setPendingDeleteRecord(null)}
      />
    </div>
  );
};
