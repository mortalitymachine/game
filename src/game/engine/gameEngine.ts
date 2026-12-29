import type { DecisionOption, GameState, IntelDocument, RevealedEvent, ScheduledEvent, Trait, WorldMetric } from '../types/game';
import { characters } from '../data/characters';
import { chapters, allScenes } from '../data/chapters';

export const SCHEMA_VERSION = 1;

export function createInitialGameState(runComparisons = 0): GameState {
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    runId: `EXP-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`,
    seed: Math.floor(Math.random() * 2_147_000_000),
    startedAt: now,
    completed: false,
    progress: 0,
    profile: {
      empathy: 50, selfInterest: 50, riskTolerance: 50, authoritarianism: 50,
      consistency: 58, trust: 50, sacrifice: 50, utilitarianism: 50,
      individualism: 50, curiosity: 50,
    },
    world: { publicTrust: 55, stability: 60, resources: 55, freedom: 55, security: 50, truth: 45, autonomy: 55 },
    relationships: Object.fromEntries(characters.map((character) => [character.id, 50])),
    characterMemories: Object.fromEntries(characters.map((character) => [character.id, []])),
    characterKnowledge: Object.fromEntries(characters.map((character) => [character.id, []])),
    decisions: [],
    flags: [],
    scheduledEvents: [],
    revealedEvents: [],
    documents: [],
    inspectedIntel: [],
    runComparisons,
  };
}

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

function applyEffect(state: GameState, effect?: {
  profile?: Partial<Record<Trait, number>>;
  world?: Partial<Record<WorldMetric, number>>;
  relationships?: Record<string, number>;
  flags?: string[];
}): GameState {
  if (!effect) return state;
  const profile = { ...state.profile };
  const world = { ...state.world };
  const relationships = { ...state.relationships };
  Object.entries(effect.profile ?? {}).forEach(([key, value]) => {
    const trait = key as Trait;
    profile[trait] = clamp(profile[trait] + (value ?? 0));
  });
  Object.entries(effect.world ?? {}).forEach(([key, value]) => {
    const metric = key as WorldMetric;
    world[metric] = clamp(world[metric] + (value ?? 0));
  });
  Object.entries(effect.relationships ?? {}).forEach(([key, value]) => {
    relationships[key] = clamp((relationships[key] ?? 50) + value);
  });
  const flags = [...new Set([...state.flags, ...(effect.flags ?? [])])];
  return { ...state, profile, world, relationships, flags };
}

export function processDueConsequences(state: GameState): GameState {
  let next = { ...state, scheduledEvents: [...state.scheduledEvents], revealedEvents: [...state.revealedEvents] };
  const due = next.scheduledEvents.filter((event) => !event.delivered && event.dueAt <= next.progress);
  if (!due.length) return next;
  const ids = new Set(due.map((event) => event.id));
  next.scheduledEvents = next.scheduledEvents.map((event) => ids.has(event.id) ? { ...event, delivered: true } : event);
  due.sort((a, b) => a.dueAt - b.dueAt);
  due.forEach((event) => {
    next = applyEffect(next, event.effect);
    const revealed: RevealedEvent = {
      id: `${event.id}-${next.progress}`,
      title: event.title,
      body: event.body,
      source: event.source,
      revealedAt: next.progress,
    };
    next.revealedEvents = [...next.revealedEvents, revealed];
  });
  return next;
}

export function applyDecision(state: GameState, sceneId: string, option: DecisionOption): GameState {
  if (state.completed) return state;
  if (state.decisions.some((decision) => decision.sceneId === sceneId)) return state;
  const sceneExists = allScenes.some((scene) => scene.id === sceneId);
  if (!sceneExists) return state;

  let next = applyEffect(state, option.effect);
  const step = state.progress;
  const scene = allScenes.find((item) => item.id === sceneId);
  const speakerId = scene?.speaker;
  const memoryTargets = new Set([...(Object.keys(option.effect.relationships ?? {})), ...(speakerId ? [speakerId] : [])]);
  const characterMemories = { ...next.characterMemories };
  const characterKnowledge = { ...next.characterKnowledge };
  memoryTargets.forEach((characterId) => {
    characterMemories[characterId] = [...(characterMemories[characterId] ?? []), `${sceneId}:${option.id}`].slice(-30);
  });
  if (speakerId) characterKnowledge[speakerId] = [...(characterKnowledge[speakerId] ?? []), sceneId].slice(-30);
  const contradictionPairs: Array<[string, string]> = [
    ['prefers_prevention', 'prefers_due_process'],
    ['mass_surveillance', 'public_warning'],
    ['reveal_full_truth', 'maintained_illusion'],
    ['human_authorization', 'kept_automation'],
    ['full_final_disclosure', 'withheld_final_disclosure'],
  ];
  const addedFlags = option.effect.flags ?? [];
  const contradictionCount = contradictionPairs.filter(([left, right]) => (addedFlags.includes(left) && state.flags.includes(right)) || (addedFlags.includes(right) && state.flags.includes(left))).length;
  if (contradictionCount > 0) next = { ...next, profile: { ...next.profile, consistency: clamp(next.profile.consistency - contradictionCount * 7) } };
  next = { ...next, characterMemories, characterKnowledge };
  const scheduled: ScheduledEvent[] = (option.effect.schedules ?? []).map((event) => ({
    ...event,
    dueAt: step + Math.max(1, event.delay),
    delivered: false,
  }));
  next = {
    ...next,
    progress: state.progress + 1,
    decisions: [...state.decisions, { sceneId, optionId: option.id, optionLabel: option.label, step, at: new Date().toISOString() }],
    scheduledEvents: [...state.scheduledEvents, ...scheduled],
    lastChoiceId: option.id,
  };
  return processDueConsequences(next);
}

export function inspectDocument(state: GameState, document: IntelDocument): GameState {
  if (state.inspectedIntel.includes(document.id)) return state;
  const withEffect = applyEffect(state, document.effect);
  return {
    ...withEffect,
    documents: [...new Set([...withEffect.documents, document.id])],
    inspectedIntel: [...state.inspectedIntel, document.id],
  };
}

export function currentScene(state: GameState) {
  return allScenes[state.progress] ?? null;
}

export function currentChapter(state: GameState) {
  return chapters[Math.min(chapters.length - 1, Math.floor(state.progress / 3))];
}

export function chapterProgress(state: GameState) {
  return Math.min(100, Math.round((state.progress / allScenes.length) * 100));
}

export function dominantPattern(state: GameState): string {
  const p = state.profile;
  const patterns = [
    { label: 'The Protector', score: p.empathy + p.sacrifice + p.individualism * 0.3 },
    { label: 'The Architect', score: p.utilitarianism + p.consistency + p.curiosity * 0.25 },
    { label: 'The Guardian', score: p.authoritarianism + p.trust * 0.4 + (100 - p.riskTolerance) * 0.4 },
    { label: 'The Dissenter', score: p.individualism + p.riskTolerance + p.curiosity * 0.35 },
    { label: 'The Pragmatist', score: p.selfInterest + p.utilitarianism * 0.6 + (100 - p.empathy) * 0.35 },
  ];
  return patterns.sort((a, b) => b.score - a.score)[0].label;
}
