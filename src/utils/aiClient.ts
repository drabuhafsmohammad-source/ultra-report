import { GoogleGenAI, Type } from '@google/genai';

export interface AiQuickFillUpdate {
  organId: string;
  status: 'normal' | 'abnormal';
  measurement: string;
  customFinding: string;
  impressionLine: string;
}

const PERSONAL_KEY_STORAGE = 'ultra_report_personal_gemini_key_v1';

export function loadPersonalGeminiKey(): string {
  try {
    return localStorage.getItem(PERSONAL_KEY_STORAGE)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function savePersonalGeminiKey(key: string): void {
  try {
    const cleaned = key.trim();
    if (cleaned) {
      localStorage.setItem(PERSONAL_KEY_STORAGE, cleaned);
    } else {
      localStorage.removeItem(PERSONAL_KEY_STORAGE);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

export interface QuickFillOrganInput {
  id: string;
  label: string;
  normalSummary: string;
}

export interface QuickFillResult {
  organUpdates: AiQuickFillUpdate[];
  suggestedAdvice: string[];
  modelUsed: string;
}

const BYOK_MODELS = ['gemini-2.5-flash', 'gemini-3-flash-preview'] as const;

export async function testPersonalGeminiKey(
  apiKey: string
): Promise<{ ok: boolean; message: string }> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    return { ok: false, message: 'Please paste your Gemini API Key first.' };
  }
  try {
    const ai = new GoogleGenAI({ apiKey: cleaned });
    const response = await ai.models.generateContent({
      model: BYOK_MODELS[0],
      contents: 'Reply with OK.',
    });
    if (response.text?.trim()) {
      return { ok: true, message: 'Verified! Your personal Gemini API Key works cleanly.' };
    }
    return { ok: true, message: 'Connected to Gemini API cleanly.' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/400|api[_\s]?key|invalid/i.test(msg)) {
      return { ok: false, message: 'Invalid API Key. Please re-copy carefully from Google AI Studio.' };
    }
    if (/429|quota|rate/i.test(msg)) {
      return { ok: false, message: 'Key is valid, but your free Google quota is temporarily busy. Retry shortly.' };
    }
    return { ok: false, message: `Connection check failed: ${msg}` };
  }
}

/**
 * Executes AI Quick Fill using strictly the user's own personal Gemini API key (100% BYOK).
 * Never uses any shared/Super Admin API key.
 */
export async function runByokQuickFill(params: {
  notes: string;
  templateName: string;
  patientSex: string;
  organs: QuickFillOrganInput[];
}): Promise<QuickFillResult> {
  const apiKey = loadPersonalGeminiKey();
  if (!apiKey) {
    throw new Error('BYOK_KEY_MISSING');
  }

  const ai = new GoogleGenAI({ apiKey });
  const organCatalog = params.organs
    .map((o) => `- id: "${o.id}", label: "${o.label}", defaultNormal: "${o.normalSummary}"`)
    .join('\n');

  const prompt = `Scan Template: ${params.templateName}
Patient Sex: ${params.patientSex}

Available Organs in this template:
${organCatalog}

Doctor's Rough Clinical Notes:
"${params.notes}"

Instructions:
1. Map any mentioned findings or measurements accurately to the matching organ id from the Available Organs list.
2. Only include organs that are explicitly mentioned as abnormal, measured, or modified in the notes (organs not mentioned remain Normal).
3. For each abnormal organ, set status="abnormal", write a concise standard international radiology finding in customFinding, and write a crisp diagnostic line for the impression in impressionLine.
4. If an organ is mentioned as normal with a specific size measurement, set status="normal" and put the measurement (e.g. "13.5 cm") in measurement.
5. Also suggest concise clinical advice lines if appropriate (or empty array if none needed).
6. Do NOT invent abnormalities that are not in the doctor's notes.`;

  let lastError: unknown = null;
  for (const model of BYOK_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction:
            'You are an expert consultant radiologist and sonologist assistant formatting ultrasound findings into concise, accurate clinical English standard in Bangladesh and international RSNA radiology reporting.',
          responseMimeType: 'application/json',
          responseJsonSchema: {
            type: Type.OBJECT,
            properties: {
              organUpdates: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    organId: { type: Type.STRING, description: 'Exact organ id from the template list' },
                    status: { type: Type.STRING, description: 'Either "normal" or "abnormal"' },
                    measurement: { type: Type.STRING, description: 'Optional size measurement if normal, else empty string' },
                    customFinding: { type: Type.STRING, description: 'Polished clinical description of the abnormal finding' },
                    impressionLine: { type: Type.STRING, description: 'Short diagnostic impression phrase for this finding' },
                  },
                  required: ['organId', 'status', 'measurement', 'customFinding', 'impressionLine'],
                },
              },
              suggestedAdvice: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['organUpdates', 'suggestedAdvice'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}') as {
        organUpdates?: AiQuickFillUpdate[];
        suggestedAdvice?: string[];
      };

      return {
        organUpdates: Array.isArray(parsed.organUpdates) ? parsed.organUpdates : [],
        suggestedAdvice: Array.isArray(parsed.suggestedAdvice) ? parsed.suggestedAdvice : [],
        modelUsed: model,
      };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (/400|api[_\s]?key|invalid/i.test(msg)) {
        throw new Error('Invalid Personal Gemini API Key. Update it in Settings -> AI Key.');
      }
    }
  }

  const fallbackMsg = lastError instanceof Error ? lastError.message : 'Unable to reach Gemini API.';
  throw new Error(fallbackMsg);
}

/**
 * Polishes free-text finding or impression into concise standard radiology phrasing
 * using strictly the user's personal Gemini API key (100% BYOK).
 */
export async function runByokPolishText(params: {
  text: string;
  organLabel: string;
  mode: 'finding' | 'impression';
}): Promise<string> {
  const apiKey = loadPersonalGeminiKey();
  if (!apiKey) {
    throw new Error('BYOK_KEY_MISSING');
  }

  const ai = new GoogleGenAI({ apiKey });
  const prompt =
    params.mode === 'impression'
      ? `Rewrite the following ultrasound diagnostic impression into crisp, numbered (if multiple lines) standard clinical radiology English used in Bangladesh and RSNA reporting. Preserve every clinical fact and measurement; do not invent findings. Return ONLY the polished text.\n\nDraft Impression:\n${params.text}`
      : `Rewrite the following ultrasound finding for "${params.organLabel}" into concise, accurate clinical radiology English. Preserve all measurements and sides; do not invent findings. Return ONLY the polished finding sentence(s).\n\nDraft Finding:\n${params.text}`;

  let lastError: unknown = null;
  for (const model of BYOK_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
      });
      const out = response.text?.trim();
      if (out) return out;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (/400|api[_\s]?key|invalid/i.test(msg)) {
        throw new Error('Invalid Personal Gemini API Key. Update it in Settings -> AI Key.');
      }
    }
  }
  throw new Error(lastError instanceof Error ? lastError.message : 'Unable to reach Gemini API.');
}
