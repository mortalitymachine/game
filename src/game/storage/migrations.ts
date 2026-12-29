import { createInitialGameState, SCHEMA_VERSION } from '../engine/gameEngine';
import type { GameState, RunSummary } from '../types/game';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function migrateGameState(input: unknown): GameState | null {
  if (!isRecord(input)) return null;
  const version = Number(input.schemaVersion ?? 0);
  if (!Number.isFinite(version) || version > SCHEMA_VERSION || version < 0) return null;
  const base = createInitialGameState();
  const rawProfile = isRecord(input.profile) ? input.profile : {};
  const rawWorld = isRecord(input.world) ? input.world : {};
  const rawRelationships = isRecord(input.relationships) ? input.relationships : {};
  const rawMemories = isRecord(input.characterMemories) ? input.characterMemories : {};
  const rawKnowledge = isRecord(input.characterKnowledge) ? input.characterKnowledge : {};
  const decisions = Array.isArray(input.decisions) ? input.decisions : [];
  const profile = { ...base.profile, ...rawProfile } as GameState['profile'];
  const world = { ...base.world, ...rawWorld } as GameState['world'];
  const relationships = { ...base.relationships, ...rawRelationships } as GameState['relationships'];
  const characterMemories = { ...base.characterMemories, ...rawMemories } as GameState['characterMemories'];
  const characterKnowledge = { ...base.characterKnowledge, ...rawKnowledge } as GameState['characterKnowledge'];

  return {
    ...base,
    ...input,
    schemaVersion: SCHEMA_VERSION,
    profile,
    world,
    relationships,
    characterMemories,
    characterKnowledge,
    decisions: decisions as GameState['decisions'],
    progress: Math.max(0, Math.min(21, Number(input.progress ?? decisions.length))),
    flags: Array.isArray(input.flags) ? input.flags.filter((item): item is string => typeof item === 'string') : [],
    scheduledEvents: Array.isArray(input.scheduledEvents) ? input.scheduledEvents as GameState['scheduledEvents'] : [],
    revealedEvents: Array.isArray(input.revealedEvents) ? input.revealedEvents as GameState['revealedEvents'] : [],
    documents: Array.isArray(input.documents) ? input.documents.filter((item): item is string => typeof item === 'string') : [],
    inspectedIntel: Array.isArray(input.inspectedIntel) ? input.inspectedIntel.filter((item): item is string => typeof item === 'string') : [],
    runComparisons: Number(input.runComparisons ?? 0),
    completed: Boolean(input.completed),
  };
}

export function migrateRunSummaries(input: unknown): RunSummary[] {
  if (!Array.isArray(input)) return [];
  return input.filter((item): item is RunSummary => isRecord(item) && typeof item.id === 'string' && typeof item.endingId === 'string' && typeof item.endingTitle === 'string');
}
