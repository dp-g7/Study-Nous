import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createGeminiService, GeminiConfigurationError, GeminiResponseError, planTopicsSchema, type GeminiRequest } from './gemini';

describe('server-side Gemini service', () => {
  it('accepts one to twenty meaningful learning units before the server selects one to eight steps', () => {
    const topic = { title: 'Core idea', summary: 'A concise explanation.', difficulty: 'intermediate' as const };

    expect(planTopicsSchema.safeParse({ topics: [topic, topic] }).success).toBe(true);
    expect(planTopicsSchema.safeParse({ topics: [topic] }).success).toBe(true);
    expect(planTopicsSchema.safeParse({ topics: Array.from({ length: 21 }, (_, index) => ({ ...topic, title: `Concept ${index}` })) }).success).toBe(false);
  });

  it('keeps plan topics concise enough to display and act on', () => {
    expect(planTopicsSchema.safeParse({ topics: [{ title: 'Cell membrane', summary: 'Controls what enters and leaves a cell.', difficulty: 'introductory' }] }).success).toBe(true);
    expect(planTopicsSchema.safeParse({ topics: [{ title: 'A'.repeat(81), summary: '', difficulty: 'introductory' }] }).success).toBe(false);
    expect(planTopicsSchema.safeParse({ topics: [{ title: 'Cell membrane', summary: 'A'.repeat(501), difficulty: 'introductory' }] }).success).toBe(false);
  });

  it('does not provide a local answer when the API key is missing', async () => {
    const service = createGeminiService();
    expect(service.isConfigured).toBe(false);
    await expect(service.text({ prompt: 'Explain spaced repetition.' })).rejects.toBeInstanceOf(GeminiConfigurationError);
  });

  it('validates generated structured data before returning it', async () => {
    const service = createGeminiService({ apiKey: 'test-only', generate: async () => '{"count":3}' });
    await expect(service.json({ prompt: 'Generate a count.' }, z.object({ count: z.number().int() }))).resolves.toEqual({ count: 3 });
  });

  it('sends required JSON fields to Gemini as a constrained response schema', async () => {
    let requestShape: GeminiRequest | undefined;
    const service = createGeminiService({
      apiKey: 'test-only',
      generate: async (request) => {
        requestShape = request;
        return '{"title":"Photosynthesis","summary":"A plant process.","extractedText":"Light drives the process.","topics":[{"title":"Light reactions","summary":"Capture energy."}]}';
      },
    });
    const schema = z.object({
      title: z.string().min(1).max(40),
      summary: z.string(),
      extractedText: z.string(),
      topics: z.array(z.object({ title: z.string(), summary: z.string() })).min(1).max(2),
    });

    await service.json({ prompt: 'Analyze this note.' }, schema);

    expect(requestShape?.responseJsonSchema).toMatchObject({
      type: 'object',
      properties: { title: { type: 'string' }, topics: { type: 'array' } },
      required: ['title', 'summary', 'extractedText', 'topics'],
    });
    expect(requestShape?.responseJsonSchema).not.toHaveProperty('$schema');
    expect(requestShape?.responseJsonSchema).not.toHaveProperty('properties.title.minLength');
    expect(requestShape?.responseJsonSchema).not.toHaveProperty('properties.topics.maxItems');

    const overLimit = createGeminiService({
      apiKey: 'test-only',
      generate: async () => JSON.stringify({
        title: 'Photosynthesis', summary: 'A plant process.', extractedText: 'Light drives the process.',
        topics: Array.from({ length: 3 }, (_, index) => ({ title: `Topic ${index}`, summary: 'Grounded detail.' })),
      }),
    });
    await expect(overLimit.json({ prompt: 'Analyze this note.' }, schema)).rejects.toBeInstanceOf(GeminiResponseError);
  });

  it('rejects malformed or schema-invalid model output', async () => {
    const malformed = createGeminiService({ apiKey: 'test-only', generate: async () => 'not JSON' });
    const wrongShape = createGeminiService({ apiKey: 'test-only', generate: async () => '{"count":"many"}' });
    const schema = z.object({ count: z.number().int() });
    await expect(malformed.json({ prompt: 'x' }, schema)).rejects.toBeInstanceOf(GeminiResponseError);
    await expect(wrongShape.json({ prompt: 'x' }, schema)).rejects.toBeInstanceOf(GeminiResponseError);
  });
});
