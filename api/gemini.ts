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

export class GeminiProviderError extends Error {
  constructor(readonly providerStatus?: number) {
    super('Gemini rejected or could not complete the request.');
    this.name = 'GeminiProviderError';
  }
}

export type GeminiAttachment = { mimeType: string; bytes: Uint8Array };
export type GeminiRequest = { prompt: string; attachment?: GeminiAttachment; systemInstruction?: string; json?: boolean; responseJsonSchema?: unknown; googleSearch?: boolean };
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

const supportedGeminiSchemaKeys = new Set([
  '$id', '$defs', '$ref', '$anchor', 'type', 'format', 'title', 'description', 'enum',
  'items', 'prefixItems', 'minItems', 'minimum', 'maximum', 'anyOf',
  'oneOf', 'properties', 'additionalProperties', 'required', 'propertyOrdering',
]);

function toGeminiJsonSchema(schema: z.ZodType): unknown {
  const jsonSchema = z.toJSONSchema(schema);
  const filterSupported = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(filterSupported);
    if (!value || typeof value !== 'object') return value;
    const entries = Object.entries(value).flatMap(([key, nested]) => {
      if (key === 'properties' || key === '$defs') {
        if (!nested || typeof nested !== 'object' || Array.isArray(nested)) return [];
        return [[key, Object.fromEntries(Object.entries(nested).map(([name, definition]) => [name, filterSupported(definition)]))]];
      }
      return supportedGeminiSchemaKeys.has(key) ? [[key, filterSupported(nested)]] : [];
    });
    return Object.fromEntries(entries);
  };
  return filterSupported(jsonSchema);
}

function makeGeminiGenerator(apiKey: string | undefined, model: string): GeminiGenerator {
  let client: GoogleGenAI | undefined;
  return async ({ prompt, attachment, systemInstruction, json, responseJsonSchema, googleSearch }) => {
    if (!apiKey) throw new GeminiConfigurationError();
    client ??= new GoogleGenAI({ apiKey });
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [{ text: prompt }];
    if (attachment) parts.push({ inlineData: { mimeType: attachment.mimeType, data: Buffer.from(attachment.bytes).toString('base64') } });
    let response;
    try {
      response = await client.models.generateContent({
        model,
        contents: [{ role: 'user', parts }],
        config: {
          ...(json ? { responseMimeType: 'application/json', ...(responseJsonSchema ? { responseJsonSchema } : {}) } : {}),
          ...(systemInstruction ? { systemInstruction } : {}),
          ...(googleSearch ? { tools: [{ googleSearch: {} }] } : {}),
        },
      });
    } catch (error) {
      const status = error && typeof error === 'object' && 'status' in error && typeof error.status === 'number'
        ? error.status
        : undefined;
      console.error('StudyNous Gemini provider request failed:', { status: status ?? null });
      throw new GeminiProviderError(status);
    }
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
  const generate = options.generate ?? makeGeminiGenerator(options.apiKey, options.model ?? 'gemini-3.7-flash');
  return {
    async json<T>(request: GeminiRequest, schema: z.ZodType<T>): Promise<T> {
      const responseJsonSchema = toGeminiJsonSchema(schema);
      return parseModelJson(outputText(await generate({ ...request, json: true, responseJsonSchema })), schema);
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
  extractedText: z.string().max(80_000),
  documentType: z.enum(['notes','theory','exercises','worksheet','mixed','unknown']),
  language: z.string().max(80),
  topics: z.array(z.object({ title: z.string().min(1).max(180), summary: z.string().max(2_000), confidence: z.number().min(0).max(1) })).max(30),
  sections: z.array(z.object({ title: z.string(), summary: z.string(), pageStart: z.number(), pageEnd: z.number(), confidence: z.number().min(0).max(1) })).max(50),
  concepts: z.array(z.object({ name: z.string(), explanation: z.string(), topic: z.string(), difficulty: z.enum(['basic','intermediate','advanced','unknown']), confidence: z.number().min(0).max(1) })).max(100),
  exercises: z.array(z.object({ question: z.string(), topic: z.string(), type: z.string(), difficulty: z.enum(['basic','intermediate','advanced','unknown']), hasSolution: z.boolean(), confidence: z.number().min(0).max(1) })).max(100),
  uncertainties: z.array(z.object({ location: z.string(), issue: z.string(), confidence: z.number().min(0).max(1) })).max(50),
  overallConfidence: z.number().min(0).max(1),
});

export const flashcardSetSchema = z.object({
  title: z.string().min(1).max(180),
  status: z.enum(['ready','topic_not_found','insufficient_material']).optional(),
  message: z.string().max(500).optional(),
  cards: z.array(z.object({ front: z.string().min(1).max(600), back: z.string().min(1).max(1_200), topic: z.string().min(1).max(180), type: z.enum(['definition','concept','process','comparison','cause_effect','formula','application','recall']).optional(), difficulty: z.enum(['basic','intermediate','advanced']).optional(), hint: z.string().max(500).optional() })).max(40),
});

export const quizSetSchema = z.object({
  title: z.string().min(1).max(180),
  status: z.enum(['ready','topic_not_found','insufficient_material']).optional(),
  message: z.string().max(500).optional(),
  questions: z.array(z.object({
    prompt: z.string().min(1).max(1_000),
    options: z.array(z.string().min(1).max(300)).length(4),
    correctIndex: z.number().int().min(0).max(3),
    hint: z.string().max(600),
    explanation: z.string().max(1_200),
    optionExplanations: z.array(z.string().min(1).max(500)).length(4),
    topic: z.string().min(1).max(180),
    difficulty: z.enum(['basic','intermediate','advanced']).optional(),
  })).max(20),
});

export const planTopicsSchema = z.object({
  topics: z.array(z.object({
    title: z.string().trim().min(1).max(80).describe('Use 2–6 everyday words naming a real concept found in the material; preserve essential technical terms, never use generic study-strategy labels.'),
    summary: z.string().trim().max(500).describe('One short plain-language sentence explaining the concept, not generic advice or motivation.'),
    difficulty: z.enum(['introductory', 'intermediate', 'advanced']),
  })).min(1).max(20),
});

export const planStepExecutionSchema = z.object({
  objective: z.string().trim().min(1).max(500),
  instructions: z.array(z.string().trim().min(1).max(300)).min(4).max(8),
  completionCondition: z.string().trim().min(1).max(500),
});

export const socraticReplySchema = z.object({
  intent: z.enum(['conversation', 'tutoring']),
  coachMessage: z.string().min(1).max(1200),
  guidingQuestion: z.string().max(500),
  hint: z.string().max(500),
  thinkingMove: z.enum(['retrieve', 'compare', 'predict', 'explain', 'apply', 'challenge_assumption', 'find_error', 'connect', 'counterexample', 'generalize', 'reverse', 'reflect']),
  nextAction: z.string().max(500),
  directAnswerGiven: z.boolean(),
});
