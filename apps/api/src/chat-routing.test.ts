import { describe, expect, it } from 'vitest';
import { isDirectManagerMessage } from './chat-routing';

describe('Manager chat routing', () => {
  it.each([
    'hi',
    'Hello!',
    'Thanks for your help',
    'I have a question',
    'How do I fix a footer?',
    'Can you write about me?',
    'Write a short bio about me',
    'Tell me a joke',
  ])(
    'keeps normal conversation out of Tasks: %s',
    (message) => expect(isDirectManagerMessage(message)).toBe(true),
  );

  it.each([
    'How many tasks are currently tracked?',
    'Which teams and agents are available?',
    'List our skills',
    'Which providers are connected?',
    'What are the execution limits in Settings?',
    'How many conversations are saved?',
    'What owner email is configured?',
    'team koyta ache?',
  ])(
    'answers workspace status questions directly: %s',
    (message) => expect(isDirectManagerMessage(message)).toBe(true),
  );

  it.each([
    'Fix the footer',
    'Design a settings page',
    'Create a study plan',
    'Please implement the design',
    'Can you write code for my app?',
    'Make a website for my project',
    'Fix the footer in Project A',
    'Create a new team',
  ])(
    'routes requested work through Tasks: %s',
    (message) => expect(isDirectManagerMessage(message)).toBe(false),
  );
});
