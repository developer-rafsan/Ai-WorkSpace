import type { Agent } from '@nano/shared';

export type RoutableAgent = Pick<Agent, 'id' | 'name' | 'role' | 'enabled' | 'capabilities'>;

export function requiredCapability(message: string) {
  if (/design|wireframe|settings page/i.test(message)) return 'design';
  if (/study|exam|question|answer/i.test(message)) return 'study-plan';
  if (/open|screenshot|preview|launch/i.test(message)) return 'desktop-action';
  // A request to collect public contact or directory information is research
  // work even if the owner does not explicitly say “research”.
  if (/(?:\b(?:give me|provide me|find me|get me|look up|collect|gather|list|share with me|can you find|can you provide|can you get|need a list of|dao|den|khuj(?:e)?|ber kore|jogaro kore|lagbe)\b|দাও|দিন|খুঁজে|বের করে|জোগাড়|লাগবে)/i.test(message)
    && /(?:\b(?:email(?:s)?|contact(?:s)?|phone numbers?|addresses|doctors?|hospitals?|clinics?|companies|people|sources|prices|opening hours|options|examples|restaurants|hotels|products|services)\b|ইমেইল|ডাক্তার|হাসপাতাল|ফোন নম্বর)/i.test(message)) return 'research';
  if (/^(?:what|who|which|where|how many)\b.{0,160}\b(?:email(?:s)?|contact(?:s)?|phone numbers?|addresses|doctors?|hospitals?|clinics?|companies|people|sources|prices|opening hours|restaurants|hotels)\b/i.test(message)) return 'research';
  if (/research|analy[sz]e|investigate|\b(?:search|find)\b.*\b(?:file|document|pdf|word|image|web|source)\b/i.test(message)) return 'research';
  return 'code';
}

export function routeToAvailableAgent(
  message: string,
  agents: RoutableAgent[],
  pendingTasksByAgent: ReadonlyMap<string, number>,
  capabilityOverride?: string,
) {
  const capability = capabilityOverride || requiredCapability(message);
  let candidates = agents.filter((agent) => agent.enabled && agent.capabilities.includes(capability));
  if (capability === 'design' && /then implement|and implement/i.test(message)) {
    candidates = candidates.filter((agent) => agent.role === 'designer');
  }
  const agent = candidates
    .map((candidate, index) => ({ candidate, index, pending: pendingTasksByAgent.get(candidate.id) ?? 0 }))
    .sort((left, right) => left.pending - right.pending || left.index - right.index)[0];
  if (!agent) return null;

  const queueNote = agent.pending === 0
    ? 'free and available now'
    : `has the shortest queue (${agent.pending} active or queued task${agent.pending === 1 ? '' : 's'}); this task will wait`;
  return {
    agent: agent.candidate,
    capability,
    pendingCount: agent.pending,
    reason: `Manager assigned ${agent.candidate.name}: capability "${capability}"; ${queueNote}.`,
  };
}
