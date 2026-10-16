import { GoogleGenAI } from '@google/genai';
import { configuration } from './models.mjs';

export function geminiGenerate(
  apiKey,
  { prompt, schema, model, thinking },
  client = new GoogleGenAI({ apiKey }),
) {
  const config = configuration(model, thinking);
  return client.models
    .generateContent({
      model: config.model,
      contents: prompt,
      config: {
        httpOptions: { timeout: 60000, retryOptions: { attempts: 1 } },
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
        responseJsonSchema: schema,
        thinkingConfig: {
          includeThoughts: false,
          ...(config.thinking !== 'default'
            ? { thinkingLevel: config.thinking.toUpperCase() }
            : {}),
        },
      },
    })
    .then((response) => response.text);
}
