import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

export class GeminiConfigurationError extends Error {
  constructor() {
    super('Gemini is not configured. Add GEMINI_API_KEY to the Neon Function environment.');
    this.name = 'GeminiConfigurationError';
  }
}

export class GeminiResponseError extends Error {
  constructor(message = 'Gemini returned a response that did not match the expected format.') {
    super(message);
    this.name = 'GeminiResponseError';
  }
}

export type GeminiAttachment = { mimeType: string; bytes: Uint8Array };
export type GeminiRequest = { prompt: string; attachment?: GeminiAttachment; systemInstruction?: string; json?: boolean; googleSearch?: boolean };
export type GroundingSource = { title: string; uri: string };
export type GeminiRawResult = string | { text: string; sources?: GroundingSource[] };
export type GeminiGenerator = (request: GeminiRequest) => Promise<GeminiRawResult>;

function parseModelJson<T>(text: string, schema: z.ZodType<T>): T {
  const normalized = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return schema.parse(JSON.parse(normalized));
  } catch {
    throw new GeminiResponseError();
  }
}

function makeGeminiGenerator(apiKey: string | undefined, model: string): GeminiGenerator {
  let client: GoogleGenAI | undefined;
  return async ({ prompt, attachment, systemInstruction, json, googleSearch }) => {
    if (!apiKey) throw new GeminiConfigurationError();
    client ??= new GoogleGenAI({ apiKey });
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [{ text: prompt }];
    if (attachment) parts.push({ inlineData: { mimeType: attachment.mimeType, data: Buffer.from(attachment.bytes).toString('base64') } });
    const response = await client.models.generateContent({
      model,
      contents: [{ role: 'user', parts }],
      config: {
        ...(json ? { responseMimeType: 'application/json' } : {}),
        ...(systemInstruction ? { systemInstruction } : {}),
        ...(googleSearch ? { tools: [{ googleSearch: {} }] } : {}),
      },
    });
    if (!response.text) throw new GeminiResponseError('Gemini returned an empty response.');
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources = chunks.flatMap((chunk) => chunk.web?.uri
      ? [{ title: chunk.web.title ?? new URL(chunk.web.uri).hostname, uri: chunk.web.uri }]
      : []).filter((source, index, all) => all.findIndex((candidate) => candidate.uri === source.uri) === index).slice(0, 8);
    return { text: response.text, sources };
  };
}

function outputText(output: GeminiRawResult) {
  return typeof output === 'string' ? output : output.text;
}

export function createGeminiService(options: {
  apiKey?: string;
  model?: string;
  generate?: GeminiGenerator;
} = {}) {
  const generate = options.generate ?? makeGeminiGenerator(options.apiKey, options.model ?? 'gemini-3.8-flash');
  return {
    async json<T>(request: GeminiRequest, schema: z.ZodType<T>): Promise<T> {
      return parseModelJson(outputText(await generate({ ...request, json: true })), schema);
    },
    async text(request: GeminiRequest): Promise<string> {
      const text = outputText(await generate(request));
      if (!text.trim()) throw new GeminiResponseError('Gemini returned an empty response.');
      return text.trim();
    },
    async textWithSources(request: GeminiRequest): Promise<{ text: string; sources: GroundingSource[] }> {
      const output = await generate({ ...request, googleSearch: true });
      const result = typeof output === 'string' ? { text: output, sources: [] } : { text: output.text, sources: output.sources ?? [] };
      if (!result.text.trim()) throw new GeminiResponseError('Gemini returned an empty response.');
      return { ...result, text: result.text.trim() };
    },
    isConfigured: Boolean(options.generate || options.apiKey),
  };
}

export const materialAnalysisSchema = z.object({
  title: z.string().min(1).max(180),
  summary: z.string().min(1).max(4_000),
  extractedText: z.string().min(1).max(80_000),
  topics: z.array(z.object({ title: z.string().min(1).max(180), summary: z.string().max(2_000) })).min(1).max(30),
});

export const flashcardSetSchema = z.object({
  title: z.string().min(1).max(180),
  cards: z.array(z.object({ front: z.string().min(1).max(600), back: z.string().min(1).max(1_200), topic: z.string().min(1).max(180) })).min(3).max(40),
});

export const quizSetSchema = z.object({
  title: z.string().min(1).max(180),
  questions: z.array(z.object({
    prompt: z.string().min(1).max(1_000),
    options: z.array(z.string().min(1).max(300)).length(4),
    correctIndex: z.number().int().min(0).max(3),
    hint: z.string().max(600),
    explanation: z.string().max(1_200),
    topic: z.string().min(1).max(180),
  })).min(3).max(20),
});

export const planTopicsSchema = z.object({
  topics: z.array(z.object({ title: z.string().min(1).max(180), summary: z.string().max(2_000) })).min(3).max(20),
});
