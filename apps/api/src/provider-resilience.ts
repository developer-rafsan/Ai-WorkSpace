export type RetryableProviderResponse = Pick<Response, 'status' | 'headers' | 'body' | 'clone'>;

export type RateLimitRetryOptions = {
  signal?: AbortSignal;
  maxRetries?: number;
  fallbackDelaysMs?: number[];
  maxAutomaticWaitMs?: number;
};

export function parseRetryAfterMs(value: string | null, now = Date.now()): number | null {
  if (!value?.trim()) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

export async function retryRateLimitedRequest<T extends RetryableProviderResponse>(
  request: () => Promise<T>,
  options: RateLimitRetryOptions = {},
): Promise<{ response: T; attempts: number }> {
  const { signal, maxRetries = 2, fallbackDelaysMs = [1000, 3000], maxAutomaticWaitMs = 30_000 } = options;
  let retries = 0;

  while (true) {
    if (signal?.aborted) throw new Error('The provider request was canceled or timed out.');
    const response = await request();
    const attempts = retries + 1;
    if (response.status !== 429 || retries >= maxRetries || await isDailyFreeModelQuota(response)) return { response, attempts };

    const retryAfter = parseRetryAfterMs(response.headers.get('retry-after'));
    const delay = retryAfter ?? fallbackDelaysMs[Math.min(retries, fallbackDelaysMs.length - 1)] ?? 0;
    if (delay > maxAutomaticWaitMs) return { response, attempts };

    await response.body?.cancel().catch(() => undefined);
    await waitForRetry(delay, signal);
    retries += 1;
  }
}

async function isDailyFreeModelQuota(response: RetryableProviderResponse): Promise<boolean> {
  try {
    const body = await response.clone().text();
    return /free-models-per-day/i.test(body);
  } catch {
    return false;
  }
}

async function waitForRetry(delayMs: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) throw new Error('The provider request was canceled or timed out.');
  if (delayMs <= 0) return;

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(done, delayMs);
    function done() {
      signal?.removeEventListener('abort', abort);
      resolve();
    }
    function abort() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      reject(new Error('The provider request was canceled or timed out.'));
    }
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
  });
}

export function providerFailureMessage(provider: string, response: Response, attempts: number): Promise<string> {
  return response.text().catch(() => '').then((body) => {
    let detail = '';
    try {
      const parsed = JSON.parse(body);
      detail = String(parsed?.error?.message || parsed?.message || '').replace(/\s+/g, ' ').slice(0, 240);
    } catch { /* Provider error bodies are optional and may not be JSON. */ }

    if (response.status === 429) {
      const reason = detail ? `: ${detail}` : '';
      if (/free-models-per-day/i.test(body)) {
        return `${provider} daily free-model request quota is exhausted (HTTP 429)${reason}. OpenRouter counts failed attempts toward this quota. Wait for the daily reset, use a paid model, or follow OpenRouter's add-credits option to raise the free-model limit.`;
      }
      const requestedWait = parseRetryAfterMs(response.headers.get('retry-after'));
      const wait = requestedWait !== null && requestedWait > 30_000
        ? ` The provider asked the workspace to wait about ${Math.ceil(requestedWait / 1000)} seconds.`
        : '';
      return `${provider} rate-limited this model (HTTP 429)${reason}. The request was tried ${attempts} time${attempts === 1 ? '' : 's'}.${wait} Wait briefly and retry, or choose another model/provider if it continues.`;
    }
    return `${provider} returned HTTP ${response.status}${detail ? `: ${detail}` : '.'}`;
  });
}
