import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
  });
});

interface QuickFillBody {
  notes?: string;
  templateName?: string;
  patientSex?: string;
  organs?: Array<{ id: string; label: string; normalSummary: string }>;
}

app.post('/api/ai/quick-fill', async (req, res) => {
  try {
    const body = req.body as QuickFillBody;
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const templateName = typeof body.templateName === 'string' ? body.templateName.trim() : 'Ultrasound Study';
    const patientSex = typeof body.patientSex === 'string' ? body.patientSex : 'Female';
    const organs = Array.isArray(body.organs) ? body.organs : [];

    if (!notes) {
      res.status(400).json({ error: 'Please enter clinical notes to analyze.' });
      return;
    }

    const ai = getGeminiClient();

    const organCatalog = organs
      .map((o) => `- id: "${o.id}", label: "${o.label}", defaultNormal: "${o.normalSummary}"`)
      .join('\n');

    const prompt = `Scan Template: ${templateName}
Patient Sex: ${patientSex}

Available Organs in this template:
${organCatalog}

Doctor's Rough Clinical Notes:
"${notes}"

Instructions:
1. Map any mentioned findings or measurements accurately to the matching organ id from the Available Organs list.
2. Only include organs that are explicitly mentioned as abnormal, measured, or modified in the notes (organs not mentioned remain Normal).
3. For each abnormal organ, set status="abnormal", write a concise standard international radiology finding in customFinding, and write a crisp diagnostic line for the impression in impressionLine.
4. If an organ is mentioned as normal with a specific size measurement, set status="normal" and put the measurement (e.g. "13.5 cm") in measurement.
5. Also suggest concise clinical advice lines if appropriate (or empty array if none needed).
6. Do NOT invent abnormalities that are not in the doctor's notes.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an expert consultant radiologist and sonologist assistant formatting ultrasound findings into concise, accurate clinical English standard in Bangladesh and international RSNA radiology reporting.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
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

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);
    res.json(parsed);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown server error';
    if (message === 'GEMINI_API_KEY_MISSING') {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Configure GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    res.status(500).json({ error: `AI Quick Fill failed: ${message}` });
  }
});

interface PolishBody {
  text?: string;
  organLabel?: string;
  mode?: 'finding' | 'impression';
}

app.post('/api/ai/polish', async (req, res) => {
  try {
    const body = req.body as PolishBody;
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const organLabel = typeof body.organLabel === 'string' ? body.organLabel.trim() : 'Ultrasound Finding';
    const mode = body.mode === 'impression' ? 'impression' : 'finding';

    if (!text) {
      res.status(400).json({ error: 'Please provide text to polish.' });
      return;
    }

    const ai = getGeminiClient();

    const prompt =
      mode === 'impression'
        ? `Rewrite the following ultrasound impression into concise, unambiguous international radiology terminology without adding unstated diagnoses. Preserve all measurements and numbering:\n\n"${text}"`
        : `Rewrite the following ultrasound finding for "${organLabel}" into crisp, professional international radiology reporting language (1–2 concise sentences). Preserve exact measurements and clinical facts without adding unstated findings:\n\n"${text}"`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a senior consultant radiologist. Return ONLY the polished clinical text with no markdown formatting, quotes, or conversational preamble.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const polished = (response.text ?? '').trim().replace(/^["']|["']$/g, '');
    res.json({ polished });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown server error';
    if (message === 'GEMINI_API_KEY_MISSING') {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Configure GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    res.status(500).json({ error: `AI Polish failed: ${message}` });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SonoDesk BD server running on http://localhost:${PORT}`);
  });
}

startServer();
