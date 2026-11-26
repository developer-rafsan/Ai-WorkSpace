const cancelableStatuses = new Set(['queued', 'running', 'waiting_for_approval']);

export function canCancelTask(status: string): boolean {
  return cancelableStatuses.has(status);
}

export function canCompleteTask(status: string, hasResult: boolean): boolean {
  return status === 'ready_for_review' && hasResult;
}

export function interruptedTaskStatus(status: string): boolean {
  return status === 'running' || status === 'waiting_for_approval';
}
