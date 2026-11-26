import { describe, expect, it } from 'vitest';
import { routeToAvailableAgent, type RoutableAgent } from './task-routing';

const codeAgent = (id: string, name: string): RoutableAgent => ({
  id, name, role: 'specialist', enabled: true, capabilities: ['code'],
});

describe('Manager agent routing', () => {
  it('chooses an available capable agent over a busy one', () => {
    const route = routeToAvailableAgent('Fix the footer', [codeAgent('busy', 'Busy Agent'), codeAgent('free', 'Free Agent')], new Map([['busy', 2]]));
    expect(route?.agent.id).toBe('free');
    expect(route?.reason).toContain('free and available now');
  });

  it('queues with the capable agent that has the shortest workload when nobody is free', () => {
    const route = routeToAvailableAgent('Fix the footer', [codeAgent('first', 'First Agent'), codeAgent('second', 'Second Agent')], new Map([['first', 3], ['second', 1]]));
    expect(route?.agent.id).toBe('second');
    expect(route?.pendingCount).toBe(1);
    expect(route?.reason).toContain('this task will wait');
  });

  it('does not assign work to a named teammate just because their name is in the request', () => {
    const route = routeToAvailableAgent('Ask Busy Agent to fix the footer', [codeAgent('busy', 'Busy Agent'), codeAgent('free', 'Free Agent')], new Map([['busy', 1]]));
    expect(route?.agent.id).toBe('free');
  });

  it('routes design requests to an available Designer', () => {
    const designer: RoutableAgent = { id: 'design', name: 'Designer', role: 'designer', enabled: true, capabilities: ['design'] };
    const route = routeToAvailableAgent('Design a settings page', [codeAgent('coder', 'Code Agent'), designer], new Map());
    expect(route?.agent.id).toBe('design');
  });

  it('routes a research request to a research-capable specialist', () => {
    const researcher: RoutableAgent = { id: 'research', name: 'Research Specialist', role: 'specialist', enabled: true, capabilities: ['research'] };
    const route = routeToAvailableAgent('Research this topic', [codeAgent('coder', 'Code Agent'), researcher], new Map());
    expect(route?.agent.id).toBe('research');
    expect(route?.capability).toBe('research');
  });

});
