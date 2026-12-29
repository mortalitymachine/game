export type Trait =
  | 'empathy' | 'selfInterest' | 'riskTolerance' | 'authoritarianism'
  | 'consistency' | 'trust' | 'sacrifice' | 'utilitarianism'
  | 'individualism' | 'curiosity';

export type WorldMetric = 'publicTrust' | 'stability' | 'resources' | 'freedom' | 'security' | 'truth' | 'autonomy';

export type PartialTraits = Partial<Record<Trait, number>>;
export type PartialWorld = Partial<Record<WorldMetric, number>>;

export interface DelayedEventDefinition {
  id: string;
  delay: number;
  title: string;
  body: string;
  source?: string;
  effect?: { profile?: PartialTraits; world?: PartialWorld; relationships?: Record<string, number>; flags?: string[] };
}

export interface OptionEffect {
  profile?: PartialTraits;
  world?: PartialWorld;
  relationships?: Record<string, number>;
  flags?: string[];
  schedules?: DelayedEventDefinition[];
}

export interface DecisionOption {
  id: string;
  label: string;
  detail: string;
  consequenceHint?: string;
  effect: OptionEffect;
}

export interface IntelDocument {
  id: string;
  title: string;
  classification: string;
  excerpt: string;
  fullText: string;
  effect?: { flags?: string[]; profile?: PartialTraits; world?: PartialWorld };
}

export interface Scene {
  id: string;
  title: string;
  location: string;
  narrative: string[];
  prompt: string;
  question?: string;
  speaker: string;
  dialogue: string;
  options: DecisionOption[];
  intel: IntelDocument[];
}

export interface Chapter {
  id: number;
  title: string;
  subtitle: string;
  briefing: string;
  scenes: Scene[];
}

export interface Character {
  id: string;
  name: string;
  role: string;
  initials: string;
  tone: string;
  bio: string;
  colorClass: string;
}

export interface DecisionRecord {
  sceneId: string;
  optionId: string;
  optionLabel: string;
  step: number;
  at: string;
}

export interface ScheduledEvent extends DelayedEventDefinition {
  dueAt: number;
  delivered: boolean;
}

export interface RevealedEvent {
  id: string;
  title: string;
  body: string;
  source?: string;
  revealedAt: number;
}

export interface RunSummary {
  id: string;
  completedAt: string;
  endingId: string;
  endingTitle: string;
  decisions: number;
  dominantPattern: string;
  profileSnapshot: Record<Trait, number>;
  flags: string[];
}

export interface GameState {
  schemaVersion: number;
  runId: string;
  seed: number;
  startedAt: string;
  completed: boolean;
  currentEndingId?: string;
  progress: number;
  profile: Record<Trait, number>;
  world: Record<WorldMetric, number>;
  relationships: Record<string, number>;
  characterMemories: Record<string, string[]>;
  characterKnowledge: Record<string, string[]>;
  decisions: DecisionRecord[];
  flags: string[];
  scheduledEvents: ScheduledEvent[];
  revealedEvents: RevealedEvent[];
  documents: string[];
  inspectedIntel: string[];
  runComparisons: number;
  lastChoiceId?: string;
}

export interface Ending {
  id: string;
  title: string;
  classification: string;
  tagline: string;
  narrative: string[];
  moralisLine: string;
}

export interface Settings {
  musicEnabled: boolean;
  soundEnabled: boolean;
  musicVolume: number;
  soundVolume: number;
  reducedMotion: boolean;
  textScale: 'normal' | 'large';
  highContrast: boolean;
}
