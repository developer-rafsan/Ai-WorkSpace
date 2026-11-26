import { describe, expect, it } from 'vitest';
import { createFallbackResearchQueries, parseResearchQueries } from './research-search';

describe('web research planning', () => {
  it('creates several distinct search angles without a search API key', () => {
    expect(createFallbackResearchQueries('latest research')).toEqual([
      'latest research',
      'latest research primary sources',
      'latest research evidence analysis',
    ]);
  });

  it('reads the connected model query plan and recovers to fallback queries', () => {
    const fallback = ['original request', 'original request primary sources'];
    expect(parseResearchQueries('{"queries":["official research","independent evidence"]}', fallback)).toEqual([
      'official research',
      'independent evidence',
    ]);
    expect(parseResearchQueries('', fallback)).toEqual(fallback);
  });
});
