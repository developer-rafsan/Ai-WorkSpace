import { describe, expect, it } from 'vitest';
import { BUILTIN_SKILLS, TaskInput } from './index';

describe('workspace contracts', () => {
  it('keeps direct agent assignment behind the Manager', () => {
    expect(TaskInput.safeParse({ message: 'Fix the footer', agentId: 'developer-1' }).success).toBe(false);
  });

  it('exposes Research as the only built-in workspace skill', () => {
    expect(BUILTIN_SKILLS.map((skill) => skill.id)).toEqual(['research-specialist']);
  });
});
