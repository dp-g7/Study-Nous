import { describe, expect, it } from 'vitest';
import { allowedMaterialTypes, extractText, maximumUploadBytes } from './uploads';

describe('private material upload constraints', () => {
  it('accepts only supported learning-material MIME types and caps uploads', () => {
    expect(allowedMaterialTypes.has('application/pdf')).toBe(true);
    expect(allowedMaterialTypes.has('application/x-msdownload')).toBe(false);
    expect(maximumUploadBytes).toBe(15 * 1024 * 1024);
  });

  it('extracts text and strips NUL bytes without calling a local AI substitute', async () => {
    const text = await extractText(new TextEncoder().encode('cell\u0000 membrane'), 'text/plain');
    expect(text).toBe('cell membrane');
  });
});
