import { describe, expect, it, vi } from 'vitest';
import { parseRetryAfterMs, providerFailureMessage, retryRateLimitedRequest } from './provider-resilience';

describe('provider rate-limit handling', () => {
  it('parses seconds and HTTP date retry hints', () => {
    expect(parseRetryAfterMs('2.5')).toBe(2500);
    expect(parseRetryAfterMs('Thu, 01 Jan 1970 00:00:03 GMT', 0)).toBe(3000);
    expect(parseRetryAfterMs(null)).toBeNull();
  });

  it('retries 429 responses and returns the successful response', async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response('busy', { status: 429, headers: { 'retry-after': '0' } }))
      .mockResolvedValueOnce(new Response('ok', { status: 200 }));

    const result = await retryRateLimitedRequest(request, { fallbackDelaysMs: [0] });

    expect(result.response.status).toBe(200);
    expect(result.attempts).toBe(2);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('does not wait longer than the configured automatic retry window', async () => {
    const request = vi.fn().mockResolvedValue(new Response('busy', { status: 429, headers: { 'retry-after': '120' } }));
    const result = await retryRateLimitedRequest(request, { maxAutomaticWaitMs: 1000 });

    expect(result.response.status).toBe(429);
    expect(result.attempts).toBe(1);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('does not retry an exhausted daily free-model quota', async () => {
    const response = new Response(JSON.stringify({ error: { message: 'Rate limit exceeded: free-models-per-day' } }), { status: 429 });
    const request = vi.fn().mockResolvedValue(response);
    const result = await retryRateLimitedRequest(request);

    expect(result.response.status).toBe(429);
    expect(result.attempts).toBe(1);
    expect(request).toHaveBeenCalledTimes(1);
    await expect(providerFailureMessage('OpenRouter', response, result.attempts)).resolves.toContain('counts failed attempts');
  });

  it('returns a useful, actionable 429 explanation', async () => {
    const response = new Response(JSON.stringify({ error: { message: 'free model rate limit reached' } }), { status: 429 });
    const message = await providerFailureMessage('OpenRouter', response, 3);

    expect(message).toContain('free model rate limit reached');
    expect(message).toContain('tried 3 times');
    expect(message).toContain('choose another model/provider');
  });
});
