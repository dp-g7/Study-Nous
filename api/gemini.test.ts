import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createGeminiService, GeminiConfigurationError, GeminiResponseError } from './gemini';

describe('server-side Gemini service', () => {
  it('does not provide a local answer when the API key is missing', async () => {
    const service = createGeminiService();
    expect(service.isConfigured).toBe(false);
    await expect(service.text({ prompt: 'Explain spaced repetition.' })).rejects.toBeInstanceOf(GeminiConfigurationError);
  });

  it('validates generated structured data before returning it', async () => {
    const service = createGeminiService({ apiKey: 'test-only', generate: async () => '{"count":3}' });
    await expect(service.json({ prompt: 'Generate a count.' }, z.object({ count: z.number().int() }))).resolves.toEqual({ count: 3 });
  });

  it('rejects malformed or schema-invalid model output', async () => {
    const malformed = createGeminiService({ apiKey: 'test-only', generate: async () => 'not JSON' });
    const wrongShape = createGeminiService({ apiKey: 'test-only', generate: async () => '{"count":"many"}' });
    const schema = z.object({ count: z.number().int() });
    await expect(malformed.json({ prompt: 'x' }, schema)).rejects.toBeInstanceOf(GeminiResponseError);
    await expect(wrongShape.json({ prompt: 'x' }, schema)).rejects.toBeInstanceOf(GeminiResponseError);
  });
});
