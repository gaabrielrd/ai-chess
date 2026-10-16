import { GoogleGenAI } from '@google/genai';
export const GAME_MODEL = 'gemini-3.5-flash-lite';

export function geminiGenerate(apiKey, { prompt, schema }) {
  const client = new GoogleGenAI({ apiKey });
  return client.models
    .generateContent({
      model: GAME_MODEL,
      contents: prompt,
      config: {
        httpOptions: { timeout: 60000, retryOptions: { attempts: 1 } },
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
        responseJsonSchema: schema,
      },
    })
    .then((response) => response.text);
}
