import type {
  AbnormalPreset,
  CustomPresetRecord,
  OrganDefinition,
  SavedReportRecord,
  ScanTemplate,
} from '../types/usg';
import type { QuickMacro } from '../data/quickMacros';

export interface DiseaseSearchSuggestion {
  id: string;
  templateId: string;
  templateShortTitle: string;
  isCurrentTemplate: boolean;
  organId: string;
  organLabel: string;
  preset: AbnormalPreset;
  score: number;
}

const TEMPLATE_ALIASES: Record<string, string[]> = {
  whole_abdomen: ['whole abdomen', 'wa', 'abdomen', 'abdominal', 'upper abdomen', 'usg whole abdomen'],
  hbs: ['hbs', 'hepatobiliary', 'liver gallbladder', 'upper abdomen', 'usg of hbs', 'biliary'],
  kub_pvr: ['kub', 'pvr', 'kub with pvr', 'kub pvr', 'urinary tract', 'kidneys bladder prostate'],
  lower_abdomen: ['lower abdomen', 'pelvis', 'pelvic', 'la', 'gynae', 'gynecology'],
  follicular_monitoring: ['follicular', 'folliculometry', 'ovulation', 'tvs follicular', 'infertility', 'et follicle'],
  tvs_pelvis: ['tvs', 'transvaginal', 'tvs pelvis', 'endovaginal', 'afc', 'gynae tvs', 'pelvic tvs'],
  early_pregnancy: ['early pregnancy', '1st trimester', 'first trimester', 'dating', 'dating scan', 'obs', 'pregnancy'],
  abortion_loss: ['abortion', 'miscarriage', 'rpoc', 'pregnancy loss', 'blighted ovum', 'missed abortion'],
  pregnancy_profile: ['pregnancy profile', 'pregnancy', 'obs', 'obstetric', '2nd trimester', '3rd trimester', 'twin', 'anomaly', 'fetal'],
  obs_doppler_bpp: ['doppler', 'bpp', 'biophysical profile', 'umbilical artery', 'mca', 'fetal doppler', 'color doppler', 'manning'],
  whole_abdomen_early_pregnancy: ['whole abdomen with early pregnancy', 'whole abdomen early pregnancy', 'abdomen early pregnancy', 'wa early', 'wa 1st trimester', 'early pregnancy abdomen'],
  whole_abdomen_pregnancy: ['whole abdomen with pregnancy', 'whole abdomen pregnancy', 'abdomen pregnancy', 'pregnant abdomen', 'wa pregnancy'],
  postpartum: ['postpartum', 'puerperium', 'post lscs', 'post nvd', 'after delivery'],
  thyroid: ['thyroid', 'neck', 'thyroid and neck', 'tirads', 'goiter'],
  breast: ['breast', 'axilla', 'breast and axilla', 'birads'],
  scrotum: ['scrotum', 'testis', 'testes', 'scrotal', 'testicular'],
  chest_pleura: ['chest', 'pleura', 'pleural effusion', 'thorax', 'hemithorax', 'lung base'],
  soft_tissue: ['soft tissue', 'superficial', 'swelling', 'lump', 'high frequency'],
};

/**
 * Instant 0ms fuzzy/prefix pathology search triggered as soon as the user types 2+ characters.
 * Prioritizes visible organs in the current template, then surfaces cross-template pathologies.
 */
export function searchDiseasesLocally(params: {
  rawQuery: string;
  activeTemplate: ScanTemplate;
  visibleOrgans: OrganDefinition[];
  allTemplates: ScanTemplate[];
  customPresets?: CustomPresetRecord[];
}): DiseaseSearchSuggestion[] {
  const q = params.rawQuery.trim().toLowerCase();
  if (q.length < 2) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const results: DiseaseSearchSuggestion[] = [];
  const customList = params.customPresets ?? [];

  const scorePreset = (
    preset: AbnormalPreset,
    organ: OrganDefinition,
    isCurrent: boolean
  ): number => {
    const labelLower = preset.label.toLowerCase();
    const organLower = organ.label.toLowerCase();
    const kwList = (preset.keywords ?? []).map((k) => k.toLowerCase());
    const words = `${labelLower} ${kwList.join(' ')} ${organLower}`
      .split(/[\s/(),-]+/)
      .filter(Boolean);
    const fullHaystack = `${labelLower} ${kwList.join(' ')} ${organLower} ${preset.impressionTemplate.toLowerCase()}`;

    let baseScore = 0;
    if (labelLower === q || kwList.includes(q)) {
      baseScore = 105;
    } else if (labelLower.startsWith(q)) {
      baseScore = 100;
    } else if (kwList.some((k) => k.startsWith(q)) || words.some((w) => w.startsWith(q))) {
      baseScore = 93;
    } else if (tokens.length > 1 && tokens.every((t) => fullHaystack.includes(t))) {
      baseScore = 89;
    } else if (labelLower.includes(q) || kwList.some((k) => k.includes(q))) {
      baseScore = 78;
    } else if (fullHaystack.includes(q)) {
      baseScore = 66;
    }

    if (baseScore === 0) return 0;
    if (preset.tier === 'quick') baseScore += 2;
    return isCurrent ? baseScore + 25 : baseScore;
  };

  // 1. Score all presets in active template's visible organs
  for (const organ of params.visibleOrgans) {
    const userPresets: AbnormalPreset[] = customList
      .filter((cp) => cp.templateId === params.activeTemplate.id && cp.organId === organ.id)
      .map((cp) => ({
        id: cp.id,
        label: cp.label,
        findingTemplate: cp.findingText,
        impressionTemplate: cp.impressionText || cp.label,
        isCustom: true,
      }));
    for (const preset of [...organ.presets, ...userPresets]) {
      const s = scorePreset(preset, organ, true);
      if (s > 0) {
        results.push({
          id: `${params.activeTemplate.id}:${organ.id}:${preset.id}`,
          templateId: params.activeTemplate.id,
          templateShortTitle: params.activeTemplate.shortTitle,
          isCurrentTemplate: true,
          organId: organ.id,
          organLabel: organ.label,
          preset,
          score: s,
        });
      }
    }
  }

  // 2. Also surface strong cross-template disease matches when helpful
  if (results.length < 8) {
    const seenCrossLabels = new Set(results.map((r) => r.preset.label.toLowerCase()));
    for (const tpl of params.allTemplates) {
      if (tpl.id === params.activeTemplate.id) continue;
      for (const organ of tpl.organs) {
        for (const preset of organ.presets) {
          const normLabel = preset.label.toLowerCase();
          if (seenCrossLabels.has(normLabel)) continue;
          const s = scorePreset(preset, organ, false);
          if (s >= 78) {
            seenCrossLabels.add(normLabel);
            results.push({
              id: `${tpl.id}:${organ.id}:${preset.id}`,
              templateId: tpl.id,
              templateShortTitle: tpl.shortTitle,
              isCurrentTemplate: false,
              organId: organ.id,
              organLabel: organ.label,
              preset,
              score: s,
            });
          }
        }
      }
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 10);
}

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
