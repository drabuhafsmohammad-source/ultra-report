import React, { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import type { OrganDefinition, ScanTemplate } from '../types/usg';
import { generateId } from '../utils/storage';

interface CreateTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateTemplate: (template: ScanTemplate) => void;
}

interface DraftOrganRow {
  id: string;
  label: string;
  normalText: string;
  sizePlaceholder: string;
  sexFilter: '' | 'Male' | 'Female';
}

export const CreateTemplateModal: React.FC<CreateTemplateModalProps> = ({
  isOpen,
  onClose,
  onCreateTemplate,
}) => {
  const [name, setName] = useState('');
  const [shortTitle, setShortTitle] = useState('');
  const [category, setCategory] = useState('Small Parts / Specialty');
  const [normalImpression, setNormalImpression] = useState('');
  const [organs, setOrgans] = useState<DraftOrganRow[]>([
    {
      id: generateId('org'),
      label: 'Right Side / Region',
      normalText: '{{sizeClause}} with normal sonographic echotexture. No focal mass or fluid collection.',
      sizePlaceholder: 'e.g. 2.5 cm',
      sexFilter: '',
    },
    {
      id: generateId('org'),
      label: 'Left Side / Region',
      normalText: '{{sizeClause}} with normal sonographic echotexture. No focal mass or fluid collection.',
      sizePlaceholder: 'e.g. 2.5 cm',
      sexFilter: '',
    },
  ]);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const addOrganRow = () => {
    setOrgans((prev) => [
      ...prev,
      {
        id: generateId('org'),
        label: '',
        normalText: '{{sizeClause}} with normal echotexture. No focal lesion seen.',
        sizePlaceholder: '',
        sexFilter: '',
      },
    ]);
  };

  const removeOrganRow = (id: string) => {
    setOrgans((prev) => (prev.length > 1 ? prev.filter((o) => o.id !== id) : prev));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a scan template name (e.g., USG of Both Breasts).');
      return;
    }
    const validOrgans = organs.filter((o) => o.label.trim());
    if (validOrgans.length === 0) {
      setError('Please include at least one organ/structure.');
      return;
    }

    const builtOrgans: OrganDefinition[] = validOrgans.map((o) => ({
      id: o.id,
      label: o.label.trim(),
      sexFilter: o.sexFilter || undefined,
      sizePlaceholder: o.sizePlaceholder.trim() || undefined,
      normalClassic: o.normalText.trim() || 'Normal sonographic appearance.',
      normalCompact: o.normalText.trim() || 'Normal appearance.',
      rsnaPoints: [
        {
          label: 'Appearance',
          normalText: o.normalText.replace('{{sizeClause}}', 'Normal in size').trim() || 'Normal',
          isSizePoint: true,
        },
      ],
      presets: [],
    }));

    const cleanShort = shortTitle.trim() || trimmedName.replace(/^USG of\s+/i, '');
    const tpl: ScanTemplate = {
      id: generateId('tpl'),
      name: trimmedName,
      shortTitle: cleanShort,
      category: category.trim() || 'Custom',
      kind: 'general',
      normalImpression:
        normalImpression.trim() || `Normal sonographic study of ${cleanShort}.`,
      organs: builtOrgans,
      isCustom: true,
    };

    onCreateTemplate(tpl);
    setName('');
    setShortTitle('');
    setNormalImpression('');
    setError('');
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-template-title"
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 id="create-template-title" className="font-display text-base font-bold text-slate-900">
              Create Custom Ultrasound Template
            </h2>
            <p className="text-xs text-slate-500">
              Add specialized scans (e.g. Breast, Scrotum, Carotid Doppler, MSK) to your local library
            </p>
          </div>
          <button
            type="button"
            aria-label="Close create template modal"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="clinical-scroll flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tpl-name" className="block text-xs font-medium text-slate-700 mb-1">
                Full Report Title *
              </label>
              <input
                id="tpl-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. USG of Both Breasts & Axillae"
                className="h-9 w-full rounded-md border border-slate-300 px-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tpl-short" className="block text-xs font-medium text-slate-700 mb-1">
                Short Button Label
              </label>
              <input
                id="tpl-short"
                type="text"
                value={shortTitle}
                onChange={(e) => setShortTitle(e.target.value)}
                placeholder="e.g. Breast USG"
                className="h-9 w-full rounded-md border border-slate-300 px-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tpl-category" className="block text-xs font-medium text-slate-700 mb-1">
                Category
              </label>
              <input
                id="tpl-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tpl-normal-imp" className="block text-xs font-medium text-slate-700 mb-1">
                Default Normal Impression
              </label>
              <input
                id="tpl-normal-imp"
                type="text"
                value={normalImpression}
                onChange={(e) => setNormalImpression(e.target.value)}
                placeholder="e.g. Normal sonographic study of both breasts."
                className="h-8 w-full rounded-md border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-bold uppercase tracking-wide text-slate-600">
                Organs / Structures ({organs.length})
              </h3>
              <button
                type="button"
                onClick={addOrganRow}
                className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Organ
              </button>
            </div>

            {organs.map((org, idx) => (
              <div key={org.id} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label={`Organ ${idx + 1} name`}
                    value={org.label}
                    onChange={(e) =>
                      setOrgans((prev) =>
                        prev.map((row) => (row.id === org.id ? { ...row, label: e.target.value } : row))
                      )
                    }
                    placeholder="Organ / Structure Name"
                    className="h-8 flex-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900"
                  />
                  <input
                    type="text"
                    aria-label={`Organ ${idx + 1} measurement placeholder`}
                    value={org.sizePlaceholder}
                    onChange={(e) =>
                      setOrgans((prev) =>
                        prev.map((row) =>
                          row.id === org.id ? { ...row, sizePlaceholder: e.target.value } : row
                        )
                      )
                    }
                    placeholder="Size hint (optional)"
                    className="h-8 w-32 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900"
                  />
                  <select
                    aria-label={`Organ ${idx + 1} sex filter`}
                    value={org.sexFilter}
                    onChange={(e) =>
                      setOrgans((prev) =>
                        prev.map((row) =>
                          row.id === org.id
                            ? { ...row, sexFilter: e.target.value as '' | 'Male' | 'Female' }
                            : row
                        )
                      )
                    }
                    className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-700"
                  >
                    <option value="">All Sex</option>
                    <option value="Male">Male Only</option>
                    <option value="Female">Female Only</option>
                  </select>
                  {organs.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove organ ${idx + 1}`}
                      onClick={() => removeOrganRow(org.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  aria-label={`Organ ${idx + 1} default normal text`}
                  value={org.normalText}
                  onChange={(e) =>
                    setOrgans((prev) =>
                      prev.map((row) => (row.id === org.id ? { ...row, normalText: e.target.value } : row))
                    )
                  }
                  placeholder="Default normal finding text (use {{sizeClause}} to auto-insert size)..."
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
          >
            Save Template
          </button>
        </div>
      </form>
    </div>
  );
};
