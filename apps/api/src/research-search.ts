import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export type WebSearchResult = {
  title: string;
  url: string;
  description: string;
  content: string;
  pageRead: boolean;
};

const MAX_SEARCH_QUERIES = 4;
const MAX_SEARCH_RESULTS = 5;
const MAX_RESEARCH_SOURCES = 7;
const MAX_PAGE_BYTES = 1_000_000;
const MAX_PAGE_TEXT = 6_000;
const REQUEST_TIMEOUT_MS = 8_000;
const USER_AGENT = 'NanoPiCodeResearch/1.0 (public web pages; no API key)';

type SearchResult = Omit<WebSearchResult, 'content' | 'pageRead'>;
type SearchParser = (html: string) => SearchResult[];

const searchEngines: { url: (query: string) => URL; parse: SearchParser }[] = [
  {
    url: (query) => new URL(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`),
    parse: parseDuckDuckGo,
  },
  {
    url: (query) => new URL(`https://www.bing.com/search?q=${encodeURIComponent(query)}`),
    parse: parseBing,
  },
];

/** Search public search-engine pages, then read a small set of result pages.
 * This uses ordinary HTML pages; it does not need a search API key or cache. */
export async function searchWeb(queries: string[], signal?: AbortSignal): Promise<WebSearchResult[]> {
  const normalizedQueries = [...new Set(queries.map(normalizeQuery).filter(Boolean))].slice(0, MAX_SEARCH_QUERIES);
  if (!normalizedQueries.length) return [];

  const batches = await Promise.all(normalizedQueries.map((query) => searchQuery(query, signal)));
  const results = deduplicateResults(batches.flat()).slice(0, MAX_RESEARCH_SOURCES);
  if (signal?.aborted) throw new Error('Research was canceled.');

  return Promise.all(results.map(async (result) => {
    try {
      const html = await fetchPublicHtml(new URL(result.url), signal);
      const page = extractPage(html, result.title);
      return { ...result, title: page.title || result.title, content: page.content || result.description, pageRead: Boolean(page.content) };
    } catch {
      if (signal?.aborted) throw new Error('Research was canceled.');
      return { ...result, content: result.description, pageRead: false };
    }
  }));
}

export function parseResearchQueries(value: string, fallback: string[]): string[] {
  const parsed = parseJsonQueryList(value);
  const candidates = parsed === null ? value.split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-*]|\d+[.)])\s*/, '')) : parsed;
  const queries = [...new Set(candidates.map(normalizeQuery).filter(Boolean))].slice(0, MAX_SEARCH_QUERIES);
  if (queries.length || parsed !== null) return queries;
  return fallback.map(normalizeQuery).filter(Boolean).slice(0, MAX_SEARCH_QUERIES);
}

export function createFallbackResearchQueries(request: string): string[] {
  const topic = normalizeQuery(request);
  if (!topic) return [];
  return [topic, `${topic} primary sources`, `${topic} evidence analysis`].slice(0, MAX_SEARCH_QUERIES);
}

function parseJsonQueryList(value: string): string[] | null {
  const cleaned = value.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === 'string');
    if (Array.isArray(parsed?.queries)) return parsed.queries.filter((item: unknown): item is string => typeof item === 'string');
  } catch {
    const objectText = cleaned.match(/\{[\s\S]*\}/)?.[0];
    if (objectText) {
      try {
        const parsed = JSON.parse(objectText);
        if (Array.isArray(parsed?.queries)) return parsed.queries.filter((item: unknown): item is string => typeof item === 'string');
      } catch { /* Use plain query lines as a recovery path. */ }
    }
  }
  return null;
}

async function searchQuery(query: string, signal?: AbortSignal): Promise<SearchResult[]> {
  for (const engine of searchEngines) {
    if (signal?.aborted) throw new Error('Research was canceled.');
    try {
      const html = await fetchPublicHtml(engine.url(query), signal);
      const results = engine.parse(html).slice(0, MAX_SEARCH_RESULTS);
      if (results.length) return results;
    } catch {
      if (signal?.aborted) throw new Error('Research was canceled.');
    }
  }
  return [];
}

async function fetchPublicHtml(initialUrl: URL, signal?: AbortSignal): Promise<string> {
  let url = initialUrl;
  for (let redirect = 0; redirect <= 3; redirect += 1) {
    if (!(await isPublicWebUrl(url))) throw new Error('Blocked a non-public web address.');
    const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const response = await fetch(url, {
      headers: { accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1', 'user-agent': USER_AGENT },
      redirect: 'manual',
      signal: requestSignal,
    });

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location || redirect === 3) throw new Error('Too many web redirects.');
      url = new URL(location, url);
      continue;
    }
    if (!response.ok) throw new Error(`Web page returned HTTP ${response.status}.`);
    const contentType = response.headers.get('content-type') || '';
    if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) throw new Error('Web result is not an HTML page.');
    return readLimitedBody(response, MAX_PAGE_BYTES);
  }
  throw new Error('Could not load the web page.');
}

async function readLimitedBody(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (size < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, maxBytes - size);
      chunks.push(chunk);
      size += chunk.byteLength;
      if (chunk.byteLength < value.byteLength) break;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}

async function isPublicWebUrl(url: URL): Promise<boolean> {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  if (url.username || url.password) return false;
  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')) return false;
  if (isIP(hostname)) return isPublicIp(hostname);
  try {
    const addresses = await lookup(hostname, { all: true, verbatim: true });
    return addresses.length > 0 && addresses.every(({ address }) => isPublicIp(address));
  } catch {
    return false;
  }
}

function isPublicIp(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b] = address.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 0 || b === 168)) || (a === 198 && (b === 18 || b === 19 || b === 51)) || (a === 203 && b === 0));
  }
  if (isIP(address) !== 6) return false;
  const normalized = address.toLowerCase();
  return normalized.startsWith('2') || normalized.startsWith('3') ? !normalized.startsWith('2001:db8:') : false;
}

function parseDuckDuckGo(html: string): SearchResult[] {
  const anchors = [...html.matchAll(/<a\b([^>]*\bclass=["'][^"']*\bresult__a\b[^"']*["'][^>]*)>([\s\S]*?)<\/a>/gi)];
  const descriptions = [...html.matchAll(/<a\b[^>]*\bclass=["'][^"']*\bresult__snippet\b[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)];
  return anchors.flatMap((match, index) => {
    const href = getAttribute(match[1], 'href');
    const title = htmlToText(match[2]);
    const url = unwrapDuckDuckGoUrl(href);
    if (!title || !url) return [];
    return [{ title: title.slice(0, 240), url, description: htmlToText(descriptions[index]?.[1] || '').slice(0, 1800) }];
  });
}

function parseBing(html: string): SearchResult[] {
  const blocks = [...html.matchAll(/<li\b[^>]*class=["'][^"']*\bb_algo\b[^"']*["'][^>]*>([\s\S]*?)<\/li>/gi)];
  return blocks.flatMap((match) => {
    const anchor = match[1].match(/<h2\b[^>]*>\s*<a\b([^>]*)>([\s\S]*?)<\/a>/i);
    if (!anchor) return [];
    const title = htmlToText(anchor[2]);
    const url = unwrapBingUrl(getAttribute(anchor[1], 'href'));
    if (!title || !url) return [];
    const snippet = match[1].match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1] || '';
    return [{ title: title.slice(0, 240), url, description: htmlToText(snippet).slice(0, 1800) }];
  });
}

function extractPage(html: string, fallbackTitle: string): { title: string; content: string } {
  const title = htmlToText(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '') || fallbackTitle;
  const main = html.match(/<(article|main)\b[^>]*>([\s\S]*?)<\/\1>/i)?.[2]
    || html.match(/<([a-z][\w:-]*)\b[^>]*\brole=["']main["'][^>]*>([\s\S]*?)<\/\1>/i)?.[2]
    || html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1]
    || html;
  const content = htmlToText(main).replace(/\s+/g, ' ').trim().slice(0, MAX_PAGE_TEXT);
  return { title: title.slice(0, 240), content };
}

function htmlToText(value: string): string {
  return decodeHtml(value
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|nav|footer|header|form|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(?:p|li|h[1-6]|article|div|section|br|tr)>/gi, '\n')
    .replace(/<[^>]*>/g, ' '))
    .replace(/[\t\r\f ]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function decodeHtml(value: string): string {
  const named: Record<string, string> = { amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: ' ' };
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
    if (name[0] === '#') {
      const code = name[1]?.toLowerCase() === 'x' ? Number.parseInt(name.slice(2), 16) : Number.parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
    }
    return named[name.toLowerCase()] || entity;
  });
}

function getAttribute(attributes: string, name: string): string {
  const match = attributes.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return decodeHtml(match?.[1] || match?.[2] || match?.[3] || '').trim();
}

function unwrapDuckDuckGoUrl(href: string): string {
  try {
    const url = new URL(href, 'https://duckduckgo.com');
    const destination = url.searchParams.get('uddg');
    return normalizeResultUrl(destination || url.toString());
  } catch {
    return '';
  }
}

function unwrapBingUrl(href: string): string {
  try {
    const url = new URL(href);
    const encoded = url.searchParams.get('u');
    if (encoded?.startsWith('a1')) {
      const decoded = Buffer.from(encoded.slice(2), 'base64url').toString('utf8');
      return normalizeResultUrl(decoded);
    }
    return normalizeResultUrl(url.toString());
  } catch {
    return '';
  }
}

function normalizeResultUrl(value: string): string {
  try {
    const url = new URL(value);
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return '';
    if (url.hostname.endsWith('duckduckgo.com') || url.hostname.endsWith('bing.com')) return '';
    url.hash = '';
    return url.toString();
  } catch {
    return '';
  }
}

function deduplicateResults(results: SearchResult[]): SearchResult[] {
  const unique = new Map<string, SearchResult>();
  for (const result of results) {
    const key = result.url.replace(/\/$/, '').toLowerCase();
    if (!unique.has(key)) unique.set(key, result);
  }
  return [...unique.values()];
}

function normalizeQuery(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 500);
}
