import type { SavedReportRecord, ScanTemplate } from '../types/usg';
import type { QuickMacro } from '../data/quickMacros';

const TEMPLATE_ALIASES: Record<string, string[]> = {
  whole_abdomen: ['whole abdomen', 'wa', 'abdomen', 'abdominal', 'upper abdomen', 'usg whole abdomen'],
  kub_pvr: ['kub', 'pvr', 'kub with pvr', 'kub pvr', 'urinary tract', 'kidneys bladder prostate'],
  lower_abdomen: ['lower abdomen', 'pelvis', 'pelvic', 'la', 'gynae', 'gynecology'],
  early_pregnancy: ['early pregnancy', '1st trimester', 'first trimester', 'dating', 'dating scan', 'obs', 'pregnancy'],
  pregnancy_profile: ['pregnancy profile', 'pregnancy', 'obs', 'obstetric', '2nd trimester', '3rd trimester', 'twin', 'anomaly', 'fetal'],
  whole_abdomen_pregnancy: ['whole abdomen with pregnancy', 'whole abdomen pregnancy', 'abdomen pregnancy', 'pregnant abdomen', 'wa pregnancy'],
  postpartum: ['postpartum', 'puerperium', 'post lscs', 'post nvd', 'after delivery'],
  thyroid: ['thyroid', 'neck', 'thyroid and neck', 'tirads', 'goiter'],
  breast: ['breast', 'axilla', 'breast and axilla', 'birads'],
  scrotum: ['scrotum', 'testis', 'testes', 'scrotal', 'testicular'],
  soft_tissue: ['soft tissue', 'superficial', 'swelling', 'lump', 'high frequency'],
};

export function searchTemplatesLocally(
  rawQuery: string,
  templates: ScanTemplate[]
): ScanTemplate[] {
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 2) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ tpl: ScanTemplate; score: number }> = [];

  for (const tpl of templates) {
    const shortLower = tpl.shortTitle.toLowerCase();
    const nameLower = tpl.name.toLowerCase();
    const catLower = tpl.category.toLowerCase();
    const aliases = TEMPLATE_ALIASES[tpl.id] ?? [];

    let score = 0;
    if (shortLower === q || nameLower === q || aliases.includes(q)) {
      score = 100;
    } else if (shortLower.startsWith(q) || aliases.some((a) => a.startsWith(q))) {
      score = 85;
    } else if (nameLower.includes(q) || shortLower.includes(q)) {
      score = 72;
    } else if (aliases.some((a) => a.includes(q))) {
      score = 62;
    } else if (catLower.includes(q)) {
      score = 50;
    } else if (tokens.length > 1) {
      const haystack = `${nameLower} ${shortLower} ${catLower} ${aliases.join(' ')}`;
      if (tokens.every((t) => haystack.includes(t))) {
        score = 58;
      }
    }

    if (score > 0) {
      scored.push({ tpl, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((s) => s.tpl);
}

export function searchHistoryReportsLocally(
  rawQuery: string,
  reports: SavedReportRecord[]
): SavedReportRecord[] {
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 2) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ rec: SavedReportRecord; score: number }> = [];

  for (const rec of reports) {
    const name = (rec.patient.name || '').toLowerCase();
    const pid = (rec.patient.patientId || '').toLowerCase();
    const phone = (rec.patient.phone || '').toLowerCase();
    const ref = (rec.patient.referredBy || '').toLowerCase();

    if (!name && !pid) continue;

    let score = 0;
    if (name === q || pid === q) {
      score = 100;
    } else if (name.startsWith(q) || pid.startsWith(q)) {
      score = 88;
    } else if (name.includes(q) || pid.includes(q)) {
      score = 76;
    } else if ((phone && phone.includes(q)) || (ref && ref.includes(q))) {
      score = 60;
    } else if (tokens.length > 1) {
      const hay = `${name} ${pid} ${ref}`;
      if (tokens.every((t) => hay.includes(t))) {
        score = 68;
      }
    }

    if (score > 0) {
      scored.push({ rec, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || b.rec.updatedAt.localeCompare(a.rec.updatedAt))
    .slice(0, 5)
    .map((s) => s.rec);
}

export function searchMacrosLocally(rawQuery: string, macros: QuickMacro[]): QuickMacro[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return macros;
  return macros.filter((m) => {
    const hay = `${m.label} ${m.description}`.toLowerCase();
    return hay.includes(q);
  });
}

/**
 * Only auto-invoke Cloud AI on Enter for multi-sentence / substantial free-text clinical notes,
 * never for short patient names, template searches, or typos.
 */
export function isSubstantialFreeTextClinicalNote(rawQuery: string): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return false;
  const words = trimmed.split(/\s+/).filter(Boolean);
  const hasMultipleSentences = /[.!?\n;]\s*\S+/.test(trimmed);
  if (hasMultipleSentences && words.length >= 4) return true;
  if (words.length >= 6) return true;
  return false;
}
