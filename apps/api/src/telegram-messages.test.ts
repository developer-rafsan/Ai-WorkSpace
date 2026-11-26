import { describe, expect, it } from 'vitest';
import { formatTelegramTaskResult, splitTelegramMessage } from './telegram-messages';

describe('Telegram task result messages', () => {
  it('includes the task team, agent, request, and result', () => {
    expect(formatTelegramTaskResult({
      taskId: 'task-123',
      agentName: 'Research Analyst',
      teamName: 'Research Team',
      request: 'Compare two sources',
      result: 'The sources agree.',
    })).toBe('Task ready for review\nTeam: Research Team\nAgent: Research Analyst\nTask ID: task-123\n\nRequest: Compare two sources\n\nThe sources agree.');
  });

  it('splits long text under the limit without breaking Unicode characters', () => {
    const chunks = splitTelegramMessage(`${'বাংলা🙂'.repeat(10)}\n${'x'.repeat(20)}`, 12);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => Array.from(chunk).length <= 12)).toBe(true);
    expect(chunks.join('').replaceAll('\n', '')).toContain('বাংলা🙂'.repeat(10));
  });

  it('returns no chunks for empty content', () => {
    expect(splitTelegramMessage('  ')).toEqual([]);
  });
});
