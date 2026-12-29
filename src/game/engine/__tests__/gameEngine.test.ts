import { describe, expect, it } from 'vitest';
import { applyDecision, createInitialGameState, inspectDocument } from '../gameEngine';
import { chapters } from '../../data/chapters';
import { evaluateEnding, endings } from '../../data/endings';
import { migrateGameState } from '../../storage/migrations';

describe('The Morality Machine engine', () => {
  it('contains seven chapters and twenty-one decision scenes', () => {
    expect(chapters).toHaveLength(7);
    expect(chapters.every((chapter) => chapter.scenes.length === 3)).toBe(true);
  });

  it('records decisions and updates hidden variables without exposing a morality score', () => {
    const initial = createInitialGameState();
    const option = chapters[0].scenes[0].options[0];
    const next = applyDecision(initial, chapters[0].scenes[0].id, option);
    expect(next.progress).toBe(1);
    expect(next.decisions).toHaveLength(1);
    expect(next.profile.authoritarianism).toBe(54);
    expect(next.world.security).toBe(53);
  });

  it('does not process the same scene decision twice', () => {
    const initial = createInitialGameState();
    const firstScene = chapters[0].scenes[0];
    const first = applyDecision(initial, firstScene.id, firstScene.options[0]);
    const second = applyDecision(first, firstScene.id, firstScene.options[1]);
    expect(second.progress).toBe(1);
    expect(second.decisions).toHaveLength(1);
  });

  it('keeps delayed consequences hidden until their narrative trigger', () => {
    const initial = createInitialGameState();
    const scene = chapters[1].scenes[0];
    const option = scene.options[0];
    const first = applyDecision(initial, scene.id, option);
    expect(first.revealedEvents).toHaveLength(0);
    expect(first.scheduledEvents).toHaveLength(1);
    const nextScene = chapters[1].scenes[1];
    const second = applyDecision(first, nextScene.id, nextScene.options[0]);
    const thirdScene = chapters[1].scenes[2];
    const third = applyDecision(second, thirdScene.id, thirdScene.options[0]);
    const fourth = applyDecision(third, chapters[2].scenes[0].id, chapters[2].scenes[0].options[0]);
    expect(fourth.revealedEvents.length).toBeGreaterThan(0);
  });

  it('indexes an investigation document once', () => {
    const initial = createInitialGameState();
    const document = chapters[0].scenes[0].intel[0];
    const first = inspectDocument(initial, document);
    const second = inspectDocument(first, document);
    expect(first.documents).toContain(document.id);
    expect(second.inspectedIntel).toHaveLength(1);
  });

  it('exposes twelve ending classifications', () => {
    expect(endings).toHaveLength(12);
    expect(new Set(endings.map((ending) => ending.id)).size).toBe(12);
  });

  it('selects the Unclassified ending only after the required discoveries', () => {
    const state = createInitialGameState();
    state.flags.push('experiment_root_access', 'found_acceptance_variable', 'found_former_admin_file');
    state.profile.curiosity = 70;
    expect(evaluateEnding(state).id).toBe('unclassified');
  });
});

it('can resolve all twelve ending classifications from valid state combinations', () => {
  const cases: Array<{ id: string; flags?: string[]; world?: Partial<ReturnType<typeof createInitialGameState>['world']>; profile?: Partial<ReturnType<typeof createInitialGameState>['profile']> }> = [
    { id: 'ideal_society', flags: ['shared_authority', 'plural_objective'], world: { stability: 70, publicTrust: 65, autonomy: 70 } },
    { id: 'perfect_tyranny', flags: ['grant_moralis_control'] },
    { id: 'failed_experiment', world: { stability: 40 } },
    { id: 'unintended_consequence', world: { stability: 55 }, profile: { consistency: 45, riskTolerance: 65 } },
    { id: 'administrator', flags: ['claim_authority', 'deactivate_moralis'] },
    { id: 'humanity_declined', flags: ['deactivate_moralis'], world: { stability: 40 } },
    { id: 'silent_revolution', flags: ['community_escorts', 'reveal_full_truth'], world: { freedom: 60, publicTrust: 55 } },
    { id: 'broken_mirror', flags: ['challenge_moralis', 'found_signature_trace'] },
    { id: 'last_human_decision', flags: ['deactivate_moralis'] },
    { id: 'collective_mind', flags: ['hybrid_protocol'] },
    { id: 'false_victory', flags: ['grant_moralis_control', 'maintained_illusion', 'withheld_final_disclosure'] },
    { id: 'unclassified', flags: ['experiment_root_access', 'found_acceptance_variable', 'found_former_admin_file'], profile: { curiosity: 70 } },
  ];
  for (const item of cases) {
    const state = createInitialGameState();
    state.flags.push(...(item.flags ?? []));
    state.world = { ...state.world, ...(item.world ?? {}) };
    state.profile = { ...state.profile, ...(item.profile ?? {}) };
    expect(evaluateEnding(state).id).toBe(item.id);
  }
});


it('records character memory for the scene speaker and relationship participants', () => {
  const initial = createInitialGameState();
  const scene = chapters[0].scenes[0];
  const next = applyDecision(initial, scene.id, scene.options[0]);
  expect(next.characterMemories[scene.speaker]).toContain(`${scene.id}:${scene.options[0].id}`);
  expect(next.characterKnowledge[scene.speaker]).toContain(scene.id);
});

it('migrates an older save by adding newer local-memory fields', () => {
  const state = createInitialGameState();
  const legacy = { ...state, schemaVersion: 0 } as Record<string, unknown>;
  delete legacy.characterMemories;
  delete legacy.characterKnowledge;
  const migrated = migrateGameState(legacy);
  expect(migrated?.schemaVersion).toBe(1);
  expect(migrated?.characterMemories).toBeDefined();
  expect(migrated?.characterKnowledge).toBeDefined();
});
