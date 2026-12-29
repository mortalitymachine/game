import { create } from 'zustand';
import type { DecisionOption, GameState, RunSummary, Settings, IntelDocument } from '../types/game';
import { applyDecision, createInitialGameState, inspectDocument } from '../engine/gameEngine';
import { evaluateEnding } from '../data/endings';
import { dbClear, dbGet, dbSet } from '../storage/indexedDB';
import { migrateGameState, migrateRunSummaries } from '../storage/migrations';

const DEFAULT_SETTINGS: Settings = {
  musicEnabled: false,
  soundEnabled: true,
  musicVolume: 0.35,
  soundVolume: 0.55,
  reducedMotion: false,
  textScale: 'normal',
  highContrast: false,
};

interface GameStore {
  game: GameState | null;
  runs: RunSummary[];
  unlockedEndingIds: string[];
  settings: Settings;
  hydrated: boolean;
  initialize: () => Promise<void>;
  newGame: () => void;
  makeDecision: (sceneId: string, option: DecisionOption) => void;
  inspectIntel: (document: IntelDocument) => void;
  askCharacter: (characterId: string, sceneId: string) => void;
  updateSettings: (settings: Partial<Settings>) => void;
  restartCurrent: () => void;
  resetAll: () => Promise<void>;
  importBackup: (payload: unknown) => boolean;
  exportBackup: () => object;
}

const save = async (key: string, value: unknown) => dbSet(key, value);

export const useGameStore = create<GameStore>((set, get) => ({
  game: null,
  runs: [],
  unlockedEndingIds: [],
  settings: DEFAULT_SETTINGS,
  hydrated: false,

  initialize: async () => {
    const [game, runs, unlockedEndingIds, storedSettings] = await Promise.all([
      dbGet<GameState>('current'),
      dbGet<RunSummary[]>('runs'),
      dbGet<string[]>('endings'),
      dbGet<Settings>('settings'),
    ]);
    const safeGame = migrateGameState(game);
    const safeRuns = migrateRunSummaries(runs);
    set({ game: safeGame, runs: safeRuns, unlockedEndingIds: unlockedEndingIds ?? [], settings: { ...DEFAULT_SETTINGS, ...(storedSettings ?? {}) }, hydrated: true });
  },

  newGame: () => {
    const { runs, game } = get();
    const comparisons = runs.length;
    const next = createInitialGameState(comparisons);
    set({ game: next });
    void save('current', next);
  },

  makeDecision: (sceneId, option) => {
    const current = get().game;
    if (!current || current.completed) return;
    let next = applyDecision(current, sceneId, option);
    if (next.progress >= 21) {
      const ending = evaluateEnding(next);
      next = { ...next, completed: true, currentEndingId: ending.id };
      const summary: RunSummary = {
        id: next.runId,
        completedAt: new Date().toISOString(),
        endingId: ending.id,
        endingTitle: ending.title,
        decisions: next.decisions.length,
        dominantPattern: dominantPatternLabel(next),
        profileSnapshot: next.profile,
        flags: next.flags,
      };
      const runs = [summary, ...get().runs].slice(0, 30);
      const unlockedEndingIds = [...new Set([...get().unlockedEndingIds, ending.id])];
      set({ game: next, runs, unlockedEndingIds });
      void Promise.all([save('current', next), save('runs', runs), save('endings', unlockedEndingIds)]);
      return;
    }
    set({ game: next });
    void save('current', next);
  },

  inspectIntel: (document) => {
    const current = get().game;
    if (!current || current.completed) return;
    const next = inspectDocument(current, document);
    set({ game: next });
    void save('current', next);
  },

  askCharacter: (characterId, sceneId) => {
    const current = get().game;
    if (!current || current.completed) return;
    const memoryKey = `questioned:${sceneId}`;
    if ((current.characterMemories[characterId] ?? []).includes(memoryKey)) return;
    const next = {
      ...current,
      profile: { ...current.profile, curiosity: Math.min(100, current.profile.curiosity + 1) },
      characterMemories: { ...current.characterMemories, [characterId]: [...(current.characterMemories[characterId] ?? []), memoryKey].slice(-30) },
      characterKnowledge: { ...current.characterKnowledge, [characterId]: [...(current.characterKnowledge[characterId] ?? []), sceneId].slice(-30) },
    };
    set({ game: next });
    void save('current', next);
  },

  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    localStorage.setItem('mm:settings', JSON.stringify(settings));
    void save('settings', settings);
  },

  restartCurrent: () => {
    const current = get().game;
    const next = createInitialGameState(current?.runComparisons ?? get().runs.length);
    set({ game: next });
    void save('current', next);
  },

  resetAll: async () => {
    await dbClear();
    localStorage.removeItem('mm:settings');
    set({ game: null, runs: [], unlockedEndingIds: [], settings: DEFAULT_SETTINGS, hydrated: true });
  },

  importBackup: (payload) => {
    try {
      const record = payload as { game?: unknown; runs?: unknown; unlockedEndingIds?: unknown };
      const importedGame = migrateGameState(record?.game);
      if (!importedGame) return false;
      const importedRuns = migrateRunSummaries(record.runs);
      const importedEndings = Array.isArray(record.unlockedEndingIds) ? record.unlockedEndingIds.filter((item): item is string => typeof item === 'string') : get().unlockedEndingIds;
      set({ game: importedGame, runs: importedRuns, unlockedEndingIds: importedEndings });
      void Promise.all([save('current', importedGame), save('runs', importedRuns), save('endings', importedEndings)]);
      return true;
    } catch {
      return false;
    }
  },

  exportBackup: () => ({
    exportedAt: new Date().toISOString(),
    app: 'THE MORALITY MACHINE',
    schemaVersion: 1,
    game: get().game,
    runs: get().runs,
    unlockedEndingIds: get().unlockedEndingIds,
  }),
}));

function dominantPatternLabel(game: GameState): string {
  const values = game.profile;
  if (values.empathy + values.sacrifice > 130) return 'The Protector';
  if (values.authoritarianism + (100 - values.riskTolerance) > 125) return 'The Guardian';
  if (values.individualism + values.curiosity > 130) return 'The Dissenter';
  if (values.selfInterest + values.utilitarianism > 130) return 'The Pragmatist';
  return 'The Architect';
}
