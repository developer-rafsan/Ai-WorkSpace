import { describe, expect, it } from 'vitest';
import { canCancelTask, canCompleteTask, interruptedTaskStatus } from './task-lifecycle';

describe('task lifecycle guards', () => {
  it('allows cancellation only before a task has finished', () => {
    expect(canCancelTask('queued')).toBe(true);
    expect(canCancelTask('running')).toBe(true);
    expect(canCancelTask('ready_for_review')).toBe(false);
    expect(canCancelTask('completed')).toBe(false);
  });

  it('requires a finished result before completion', () => {
    expect(canCompleteTask('ready_for_review', true)).toBe(true);
    expect(canCompleteTask('ready_for_review', false)).toBe(false);
    expect(canCompleteTask('running', true)).toBe(false);
  });

  it('identifies work that must be marked interrupted after restart', () => {
    expect(interruptedTaskStatus('running')).toBe(true);
    expect(interruptedTaskStatus('waiting_for_approval')).toBe(true);
    expect(interruptedTaskStatus('queued')).toBe(false);
    expect(interruptedTaskStatus('completed')).toBe(false);
  });
});
