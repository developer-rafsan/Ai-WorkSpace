export type TelegramTaskResult = {
  taskId?: string;
  agentName: string;
  teamName?: string;
  request: string;
  result: string;
};

export function splitTelegramMessage(message: string, limit = 3900): string[] {
  const text = message.trim();
  if (!text) return [];
  if (limit < 1) throw new Error('Telegram message limit must be positive.');

  const chunks: string[] = [];
  let current = '';

  const appendPart = (part: string) => {
    if (Array.from(part).length <= limit) {
      current = current ? `${current}\n${part}` : part;
      return;
    }

    const characters = Array.from(part);
    for (let index = 0; index < characters.length; index += limit) {
      const fragment = characters.slice(index, index + limit).join('');
      if (current) chunks.push(current);
      current = fragment;
      if (index + limit < characters.length) {
        chunks.push(current);
        current = '';
      }
    }
  };

  for (const line of text.split('\n')) {
    const candidate = current ? `${current}\n${line}` : line;
    if (Array.from(candidate).length <= limit) {
      current = candidate;
      continue;
    }
    if (current) chunks.push(current);
    current = '';
    appendPart(line);
  }

  if (current) chunks.push(current);
  return chunks;
}

export function formatTelegramTaskResult(task: TelegramTaskResult): string {
  const team = task.teamName ? `\nTeam: ${task.teamName}` : '';
  return [
    `Task ready for review${team}\nAgent: ${task.agentName}${task.taskId ? `\nTask ID: ${task.taskId}` : ''}`,
    `Request: ${task.request.trim()}`,
    task.result.trim(),
  ].filter(Boolean).join('\n\n');
}
