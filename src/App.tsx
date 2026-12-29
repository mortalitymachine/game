import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity, Archive, ArrowDownToLine, ArrowLeft, ArrowRight, AudioLines, BookOpen,
  Check, ChevronRight, CircleHelp, Cpu, Database, Eye, FileSearch, Fingerprint,
  FolderOpen, Gauge, GitBranch, Info, LockKeyhole, Menu, Pause, Play, Radio,
  RotateCcw, ScanEye, ShieldAlert, ShieldCheck, SlidersHorizontal, Sparkles,
  Terminal, Volume2, VolumeX, X, Zap,
} from 'lucide-react';
import { chapters, allScenes } from './game/data/chapters';
import { characters, characterById } from './game/data/characters';
import { endingCollection, endings } from './game/data/endings';
import { chapterProgress, currentChapter, currentScene, dominantPattern } from './game/engine/gameEngine';
import { playInterfaceTone, setAmbientEnabled, setAmbientVolume } from './game/audio/audioManager';
import { useGameStore } from './game/state/gameStore';
import type { DecisionOption, IntelDocument, Scene, Settings } from './game/types/game';
import GameWorld from './game/world/GameWorld';

 type View = 'home' | 'game' | 'world' | 'archive' | 'endings' | 'settings';

function App() {
  const { game, runs, unlockedEndingIds, settings, hydrated, initialize, newGame, makeDecision, inspectIntel, askCharacter, updateSettings, restartCurrent, resetAll, exportBackup, importBackup } = useGameStore();
  const [view, setView] = useState<View>('home');
  const [selectedOption, setSelectedOption] = useState<DecisionOption | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<IntelDocument | null>(null);
  const [showReset, setShowReset] = useState(false);
  const [showRestart, setShowRestart] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => { void initialize(); }, [initialize]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'd') setDebugMode((value) => !value);
      if (event.key === 'Escape') { setSelectedOption(null); setSelectedDocument(null); setShowReset(false); setShowRestart(false); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const sound = (kind: 'select' | 'confirm' | 'warning' = 'select') => playInterfaceTone(kind, settings.soundEnabled, settings.soundVolume);

  const handleNewGame = () => {
    sound('confirm');
    newGame();
    setSelectedOption(null);
    setView('world');
  };

  const handleContinue = () => { sound(); setView(game?.completed ? 'archive' : 'world'); };

  const handleCommit = () => {
    if (!game || !selectedOption) return;
    const scene = currentScene(game);
    if (!scene) return;
    sound('confirm');
    makeDecision(scene.id, selectedOption);
    setSelectedOption(null);
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(exportBackup(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `morality-machine-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    sound('confirm');
  };

  const handleImportFile = async (file: File) => {
    try {
      const payload = JSON.parse(await file.text()) as unknown;
      const ok = importBackup(payload);
      window.alert(ok ? 'Experiment data imported successfully.' : 'This file is not a valid Morality Machine backup.');
    } catch {
      window.alert('The selected file could not be read.');
    }
  };

  if (!hydrated) return <LoadingScreen />;

  return (
    <div className={`app-shell ${view === 'world' ? 'immersive-shell' : ''} ${settings.highContrast ? 'high-contrast' : ''} ${settings.textScale === 'large' ? 'large-text' : ''} ${settings.reducedMotion ? 'reduced-motion' : ''}`}>
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="noise-layer" />
      {view !== 'world' && <Header view={view} onNavigate={(next) => { sound(); setView(next); setMobileNav(false); }} onMenu={() => setMobileNav((open) => !open)} />}
      <AnimatePresence mode="wait">
        {view === 'home' && <HomeScreen key="home" game={game} runs={runs} onNew={handleNewGame} onContinue={handleContinue} onNavigate={setView} />}
        {view === 'game' && <GameScreen key="game" game={game} settings={settings} debugMode={debugMode} onChoose={(option) => { sound(); setSelectedOption(option); }} onInspect={(doc) => { sound(); setSelectedDocument(doc); }} onAskCharacter={askCharacter} onNavigate={setView} onNew={handleNewGame} />}
        {view === 'world' && game && <GameWorld key="world" game={game} onDecision={makeDecision} onInspect={inspectIntel} onAskCharacter={askCharacter} onExit={() => setView('game')} onOpenArchive={() => setView('archive')} />}
        {view === 'archive' && <ArchiveScreen key="archive" game={game} runs={runs} onNavigate={setView} onExport={handleExport} onImport={() => importRef.current?.click()} />}
        {view === 'endings' && <EndingsScreen key="endings" unlocked={unlockedEndingIds} onNavigate={setView} />}
        {view === 'settings' && <SettingsScreen key="settings" settings={settings} onChange={updateSettings} onAmbientChange={(enabled, volume) => setAmbientEnabled(enabled, volume)} onAmbientVolume={setAmbientVolume} onReset={() => setShowReset(true)} onRestart={() => setShowRestart(true)} />}
      </AnimatePresence>
      <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void handleImportFile(file); event.currentTarget.value = ''; }} />
      {mobileNav && <MobileNavigation view={view} onNavigate={(next) => { setView(next); setMobileNav(false); }} />}
      <AnimatePresence>
        {selectedOption && <DecisionModal option={selectedOption} onCancel={() => setSelectedOption(null)} onConfirm={handleCommit} />}
        {selectedDocument && <DocumentModal document={selectedDocument} isRead={Boolean(game?.inspectedIntel.includes(selectedDocument.id))} onInspect={() => { inspectIntel(selectedDocument); setSelectedDocument(null); }} onClose={() => setSelectedDocument(null)} />}
        {showReset && <ConfirmModal title="Erase all experiment data?" body="This removes the current experiment, previous run summaries and discovered endings from this browser. Export a backup first if you want to keep your records." confirm="Erase everything" danger onCancel={() => setShowReset(false)} onConfirm={() => { void resetAll(); setShowReset(false); setView('home'); }} />}
        {showRestart && <ConfirmModal title="Restart this experiment?" body="Your current decisions will be discarded. Completed experiments in the archive will remain." confirm="Restart experiment" danger onCancel={() => setShowRestart(false)} onConfirm={() => { restartCurrent(); setShowRestart(false); setView('game'); }} />}
      </AnimatePresence>
      {debugMode && game && <DebugPanel game={game} onClose={() => setDebugMode(false)} />}
      {view !== 'world' && <Footer />}
    </div>
  );
}

function Header({ view, onNavigate, onMenu }: { view: View; onNavigate: (view: View) => void; onMenu: () => void }) {
  const tabs: { id: View; label: string; icon: typeof Terminal }[] = [
    { id: 'home', label: 'Terminal', icon: Terminal },
    { id: 'archive', label: 'Archive', icon: Archive },
    { id: 'endings', label: 'Outcomes', icon: GitBranch },
    { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
  ];
  return (
    <header className="topbar">
      <button className="brand-lockup" onClick={() => onNavigate('home')} aria-label="Return to title screen">
        <span className="brand-mark"><Cpu size={18} strokeWidth={1.6} /></span>
        <span className="brand-copy"><strong>THE MORALITY MACHINE</strong><small>ETHICAL FUTURE INITIATIVE <i> / </i> 2089</small></span>
      </button>
      <div className="topbar-center"><span className="live-dot" /> EXPERIMENTAL ENVIRONMENT <span className="topbar-divider">/</span> BUILD 09.88.2</div>
      <nav className="desktop-nav" aria-label="Main navigation">
        {tabs.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-link ${view === id ? 'active' : ''}`} onClick={() => onNavigate(id)}><Icon size={14} />{label}</button>)}
      </nav>
      <button className="mobile-menu" onClick={onMenu} aria-label="Open navigation"><Menu size={19} /></button>
    </header>
  );
}

function HomeScreen({ game, runs, onNew, onContinue, onNavigate }: { game: ReturnType<typeof useGameStore.getState>['game']; runs: ReturnType<typeof useGameStore.getState>['runs']; onNew: () => void; onContinue: () => void; onNavigate: (view: View) => void }) {
  const hasActive = Boolean(game && !game.completed && game.progress > 0);
  const hasSave = Boolean(game && !game.completed);
  return (
    <motion.main className="home-screen page-wrap" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
      <div className="home-kicker"><span className="eyebrow-line" /> CLASSIFIED EXPERIMENT <span className="status-pill">SYSTEM ONLINE</span></div>
      <section className="hero-grid">
        <div className="hero-copy">
          <div className="hero-overline">HUMANITY / DECISION / CONSEQUENCE</div>
          <h1>THE MORALITY<br /><em>MACHINE</em></h1>
          <p className="hero-tagline">There are no good or bad choices.<br /><span>Every decision reveals something about the world.</span></p>
          <div className="hero-rule" />
          <p className="hero-description">You have been appointed administrator of an experimental society. Your decisions will shape the future of 100,000 lives. The system is ready to observe.</p>
          <div className="hero-actions">
            {hasSave ? <button className="button-primary" onClick={onContinue}><Play size={15} fill="currentColor" /> CONTINUE EXPERIMENT <ArrowRight size={15} /></button> : <button className="button-primary" onClick={onNew}><span className="button-index">01</span> ENTER 3D EXPERIMENT <ArrowRight size={15} /></button>}
            <button className="button-quiet" onClick={() => onNavigate('game')}><Terminal size={15} /> ADMINISTRATIVE CONSOLE</button><button className="button-quiet" onClick={() => onNavigate('archive')}><Archive size={15} /> MORALITY ARCHIVE</button>
          </div>
          {hasActive && <div className="resume-note"><span className="resume-light" /> ACTIVE RUN DETECTED <span>·</span> {game?.progress ?? 0}/21 DECISIONS RECORDED</div>}
        </div>
        <div className="hero-art" aria-label="Abstract artificial intelligence chamber illustration">
          <div className="orbit orbit-a" /><div className="orbit orbit-b" /><div className="orbit orbit-c" />
          <div className="core-halo" /><div className="core-ring ring-one" /><div className="core-ring ring-two" />
          <div className="core-object"><div className="core-inner"><Cpu size={46} strokeWidth={1} /></div></div>
          <span className="orb-label orb-label-top">MORALIS // CORE</span><span className="orb-label orb-label-bottom">OBSERVATION ACTIVE</span>
          <span className="orb-data data-a">LATENCY 0.004ms</span><span className="orb-data data-b">HUMAN INPUT: PENDING</span>
          <div className="art-crosshair crosshair-a" /><div className="art-crosshair crosshair-b" />
        </div>
      </section>
      <section className="home-bottom-grid">
        <div className="brief-card"><div className="section-label"><span>01</span> YOUR MANDATE</div><p>Administer a society. Make the difficult decisions. Observe what follows. The experiment will not tell you which choices were right.</p><div className="brief-meta"><span><UsersIcon /> 100,000 SIMULATED LIVES</span><span><Activity size={13} /> 07 CHAPTERS</span><span><GitBranch size={13} /> 12 POSSIBLE OUTCOMES</span></div></div>
        <div className="recent-card"><div className="section-label"><span>02</span> EXPERIMENT RECORD</div>{runs.length ? <><strong className="recent-count">{String(runs.length).padStart(2, '0')} <small>COMPLETED RUNS</small></strong><p>Most recent outcome: {runs[0].endingTitle}</p><button className="text-link" onClick={() => onNavigate('archive')}>OPEN ARCHIVE <ArrowRight size={13} /></button></> : <><strong className="empty-record">NO COMPLETED EXPERIMENTS</strong><p>Your first experiment has not yet been recorded.</p><button className="text-link" onClick={onNew}>INITIALIZE FIRST RUN <ArrowRight size={13} /></button></>}</div>
      </section>
      <div className="warning-strip"><LockKeyhole size={14} /><span>NOTICE: Your decisions are stored locally in this browser. They are not transmitted to the Ethical Future Initiative.</span><span className="warning-code">EF-2089 / 004</span></div>
    </motion.main>
  );
}

function UsersIcon() { return <Fingerprint size={13} />; }

function GameScreen({ game, settings, debugMode, onChoose, onInspect, onAskCharacter, onNavigate, onNew }: { game: ReturnType<typeof useGameStore.getState>['game']; settings: Settings; debugMode: boolean; onChoose: (option: DecisionOption) => void; onInspect: (doc: IntelDocument) => void; onAskCharacter: (characterId: string, sceneId: string) => void; onNavigate: (view: View) => void; onNew: () => void }) {
  if (!game) return <motion.main className="empty-game page-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><div className="empty-panel"><Cpu size={30} /><span>NO ACTIVE EXPERIMENT</span><p>Initialize a new experiment to access the administrative interface.</p><button className="button-primary" onClick={onNew}>ENTER IMMERSIVE EXPERIMENT <ArrowRight size={15} /></button></div></motion.main>;
  if (game.completed && game.currentEndingId) return <EndingScreen game={game} onNavigate={onNavigate} onNew={onNew} />;
  const chapter = currentChapter(game);
  const scene = currentScene(game);
  if (!scene) return null;
  const chapterSceneIndex = game.progress % 3;
  const character = characterById[scene.speaker];
  const relationship = game.relationships[scene.speaker] ?? 50;
  const memoryCount = game.characterMemories[scene.speaker]?.length ?? 0;
  const contextualDialogue = game.runComparisons > 0 && scene.id === 'selection_01'
    ? `Welcome back, Administrator. This is experiment ${game.runComparisons + 1}. Your previous decisions remain archived. I will not assume that you have remained the same person.`
    : relationship >= 72 ? `${scene.dialogue} I am telling you this because I believe you are still listening.`
      : relationship <= 28 ? `${scene.dialogue} I remember what you authorized. I am not sure you remember what it cost.`
        : memoryCount >= 3 ? `${scene.dialogue} We have stood on opposite sides of a decision before.` : scene.dialogue;
  const recentEvents = game.revealedEvents.slice(-2).reverse();
  const falseMemory = scene.id === 'paradox_02' ? falseMemoryNotice(game) : '';
  const moralMirror = scene.id === 'final_02' ? moralMirrorNotice(game) : '';
  const unlockedDocuments = scene.intel.filter((item) => game.documents.includes(item.id));
  const currentChapterDecisions = game.decisions.slice(chapter.id * 3, chapter.id * 3 + 3);
  return (
    <motion.main className="game-layout page-wrap" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
      <aside className="game-rail">
        <div className="rail-heading"><span className="eyebrow">ADMINISTRATOR CONSOLE</span><span className="rail-status"><span className="live-dot" /> LIVE</span></div>
        <div className="profile-chip"><div className="profile-glyph"><Fingerprint size={18} /></div><div><strong>ADMINISTRATOR</strong><small>{game.runId}</small></div><span className="profile-check"><ShieldCheck size={15} /></span></div>
        <div className="rail-section-label">EXPERIMENT PROGRESS</div>
        <div className="progress-number"><strong>{String(chapter.id + 1).padStart(2, '0')}</strong><span>/ 07</span><small>CHAPTER</small></div>
        <div className="vertical-progress"><div className="vertical-progress-fill" style={{ width: `${chapterProgress(game)}%` }} /></div>
        <div className="chapter-list">
          {chapters.map((item) => <div key={item.id} className={`chapter-item ${chapter.id === item.id ? 'current' : ''} ${game.progress >= (item.id + 1) * 3 ? 'done' : ''}`}><span className="chapter-dot">{game.progress >= (item.id + 1) * 3 ? <Check size={10} /> : String(item.id).padStart(2, '0')}</span><span>{item.title}</span>{chapter.id === item.id && <ChevronRight size={12} />}</div>)}
        </div>
        <div className="rail-bottom"><div className="rail-scan"><ScanEye size={14} /><span>OBSERVATION ACTIVE</span></div><div className="rail-data">SESSION MEMORY <b>LOCAL</b></div><div className="rail-data">SYSTEM INTEGRITY <b>96.8%</b></div></div>
      </aside>
      <section className="narrative-column">
        <div className="game-topline"><div><span className="eyebrow">CHAPTER {String(chapter.id).padStart(2, '0')} <i>/</i> 06</span><h2>{chapter.title}</h2><p>{chapter.subtitle}</p></div><div className="scene-index"><span>DECISION</span><strong>{String(chapterSceneIndex + 1).padStart(2, '0')}</strong><small>OF 03</small><button className="button-secondary immersive-launch" onClick={() => onNavigate('world')}><ScanEye size={13} /> ENTER 3D WORLD</button></div></div>
        <div className="chapter-progress-bar"><div style={{ width: `${chapterProgress(game)}%` }} /></div>
        <div className="scene-location"><span className="location-marker" /> {scene.location} <span className="location-time">2089 / CYCLE {String(game.progress + 1).padStart(2, '0')}</span></div>
        {chapterSceneIndex === 0 && <div className="chapter-briefing"><span>CHAPTER DIRECTIVE / {String(chapter.id).padStart(2, '0')}</span><p>{chapter.briefing}</p></div>}
        {falseMemory && <div className="anomaly-card"><span><ScanEye size={12} /> UNVERIFIED MEMORY / RECORD CONFLICT</span><p>{falseMemory}</p><small>NO MATCHING ENTRY IN YOUR DECISION LOG</small></div>}
        {moralMirror && <div className="moral-mirror-card"><span><Eye size={12} /> MORAL MIRROR / PRIOR DECISION REFRAMED</span><p>{moralMirror}</p></div>}
        <div className="story-panel">
          <div className="story-panel-head"><span><span className="system-square" /> LIVE SCENARIO</span><span className="classification">CLASSIFICATION: {chapter.id < 2 ? 'INTERNAL' : 'RESTRICTED'}</span></div>
          <h3>{scene.title}</h3>
          {scene.narrative.map((paragraph, index) => <p className="story-paragraph" key={`${scene.id}-${index}`}>{paragraph}</p>)}
          <div className="story-separator"><span /> SCENARIO PARAMETERS <span /></div>
          <div className="decision-question">{scene.prompt}</div>
          {scene.question && <div className="sub-question"><Info size={13} /> {scene.question}</div>}
        </div>
        {recentEvents.length > 0 && <div className="consequence-feed"><div className="feed-title"><Radio size={14} /> DELAYED CONSEQUENCE <span className="feed-count">{String(game.revealedEvents.length).padStart(2, '0')} RECEIVED</span></div>{recentEvents.map((event) => <div className="feed-event" key={event.id}><strong>{event.title}</strong><p>{event.body}</p><small>{event.source ?? 'SYSTEM TRANSMISSION'} / CYCLE {String(event.revealedAt).padStart(2, '0')}</small></div>)}</div>}
        <div className="choices-section"><div className="choices-head"><div><span className="eyebrow">YOUR AUTHORIZATION REQUIRED</span><h3>Choose a course of action.</h3></div><span className="choice-warning"><ShieldAlert size={13} /> DECISIONS CANNOT BE REVERSED</span></div>
          <div className="choice-list">{scene.options.map((option, index) => <button key={option.id} className="choice-card" onClick={() => onChoose(option)}><span className="choice-number">0{index + 1}</span><span className="choice-copy"><strong>{option.label}</strong><small>{option.detail}</small></span><span className="choice-arrow"><ArrowRight size={16} /></span></button>)}</div>
        </div>
        <div className="intel-row"><div className="intel-label"><FileSearch size={14} /><span>AVAILABLE EVIDENCE</span><small>{scene.intel.length} FILE</small></div>{scene.intel.map((document) => <button className={`intel-button ${game.documents.includes(document.id) ? 'read' : ''}`} key={document.id} onClick={() => onInspect(document)}><FolderOpen size={14} /><span>{document.title}</span>{game.documents.includes(document.id) ? <Check size={13} /> : <LockKeyhole size={12} />}</button>)}</div>
        <div className="narrative-footer"><span>DECISIONS RECORDED: {String(game.decisions.length).padStart(2, '0')} / 21</span><span>UNLOCKED RECORDS: {String(game.documents.length).padStart(2, '0')}</span><button onClick={() => onNavigate('archive')}>VIEW FULL LOG <ArrowRight size={12} /></button></div>
      </section>
      <aside className="intel-sidebar">
        <div className="sidebar-tabs"><span className="active"><Activity size={13} /> SIGNALS</span><button onClick={() => onNavigate('archive')}><Archive size={13} /> ARCHIVE</button></div>
        <section className="moralis-card"><div className="moralis-card-head"><div className="moralis-mini-icon"><Cpu size={17} /></div><div><strong>MORALIS</strong><small>ADAPTIVE INTERFACE</small></div><span className="live-dot" /></div><p>“{scene.speaker === 'aria' ? contextualDialogue : `The current scenario is being evaluated. ${game.decisions.length} decisions have been recorded.`}”</p><div className="moralis-status"><span>RESPONSE STATUS</span><b>ACTIVE</b></div><div className="pulse-bars"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></section>
        <section className="character-card"><div className="side-section-head"><span>HUMAN OBSERVERS</span><small>01 / 08</small></div><div className={`character-portrait ${character?.colorClass ?? 'portrait-system'}`}><span>{character?.initials ?? 'AI'}</span><div className="portrait-scan" /></div><div className="character-info"><strong>{character?.name ?? 'MORALIS'}</strong><small>{character?.role ?? 'SYSTEM INTERFACE'}</small><p>{contextualDialogue}</p></div><div className="character-trust"><span>RELATIONSHIP SIGNAL</span><div className="trust-bar"><span style={{ width: `${relationship}%` }} /></div><small>{relationshipLabel(relationship)}</small></div>{game.characterMemories[scene.speaker]?.includes(`questioned:${scene.id}`) ? <div className="character-statement"><span>STATEMENT RECORDED</span><p>{characterStatement(scene.speaker, game.flags, relationship)}</p></div> : <button className="ask-character-button" onClick={() => onAskCharacter(scene.speaker, scene.id)}><CircleHelp size={12} /> REQUEST PRIVATE STATEMENT</button>}</section>
        <section className="observer-roster"><div className="side-section-head"><span>KNOWN PERSONNEL</span><small>08 ENTRIES</small></div>{characters.filter((person) => person.id !== scene.speaker).slice(0, 5).map((person) => <div className="roster-row" key={person.id}><span className={`roster-avatar ${person.colorClass}`}>{person.initials.slice(0, 1)}</span><span>{person.name}</span><i className={game.relationships[person.id] >= 60 ? 'positive' : game.relationships[person.id] <= 38 ? 'negative' : ''} /></div>)}<button className="roster-link" onClick={() => onNavigate('archive')}>VIEW CHARACTER RECORDS <ArrowRight size={12} /></button></section>
        <section className="world-indicators"><div className="side-section-head"><span>WORLD INDICATORS</span><small>HIDDEN FROM PUBLIC</small></div><Metric label="SOCIAL STABILITY" value={game.world.stability} /><Metric label="PUBLIC TRUST" value={game.world.publicTrust} /><Metric label="CIVIC AUTONOMY" value={game.world.autonomy} /></section>
        {debugMode && <div className="debug-inline">DEBUG MODE ACTIVE — internal data is visible in the developer panel.</div>}
      </aside>
    </motion.main>
  );
}

function falseMemoryNotice(game: NonNullable<ReturnType<typeof useGameStore.getState>['game']>): string {
  const triage = game.decisions.find((decision) => decision.sceneId === 'life_01');
  if (!triage) return 'A witness statement references a conversation about the hospital decision. The statement is signed by a person who was not listed as present.';
  if (triage.optionId === 'save_child') return 'Noah recalls you telling the child’s family that the other patients would not be forgotten. The hospital recording contains no such conversation.';
  if (triage.optionId === 'save_scientist') return 'Dr. Vale’s archived note says you promised to protect the scientist’s research from institutional ownership. Your authorization record contains no such promise.';
  if (triage.optionId === 'save_surgeon') return 'A ward transcript claims you asked the surgeon to return and train the next medical team. The transcript is dated before she regained consciousness.';
  if (triage.optionId === 'refuse_triage') return 'Thomas remembers you saying that refusing to choose was still a choice. The phrase appears in a note written two days before the hospital decision.';
  return 'Mira recalls you asking for the unidentified patient’s name before the triage decision. The request does not appear in the hospital access log.';
}

function moralMirrorNotice(game: NonNullable<ReturnType<typeof useGameStore.getState>['game']>): string {
  const triage = game.decisions.find((decision) => decision.sceneId === 'life_01');
  const reflections: Record<string, string> = {
    save_scientist: 'You preserved a possible future contribution. Would the decision have felt the same if the research could never be released to the public?',
    save_child: 'You gave a child a chance at a future. Would you accept the same rule if the child were unknown to you and no one could tell their story?',
    save_unknown: 'You refused to rank people by status. Would that principle survive if the unidentified patient had endangered someone else?',
    save_surgeon: 'You prioritized the lives a specialist might save later. At what point does a person become a calculation of everyone they could help?',
    refuse_triage: 'You rejected the available choice. Did refusing make the outcome less yours, or did it only move the decision to someone else?',
  };
  return triage ? reflections[triage.optionId] ?? 'Your first major decision is being evaluated from a different position.' : 'Your first major decision is missing from the record.';
}

function characterStatement(characterId: string, flags: string[], relationship: number): string {
  const statements: Record<string, string> = {
    elias: 'The clinical model was never meant to decide who mattered. Someone added a value field and called it useful. I still do not know who signed for it.',
    mira: 'A system becomes dangerous when people begin defending its decisions before they have seen the evidence. Ask who benefits from the silence.',
    thomas: 'I can explain what the policy did in my district. I cannot explain why the report says it helped. Those are two different records.',
    elena: 'Stability is not an excuse. It is a constraint. The question is whether you are willing to admit which costs you chose to hide.',
    noah: 'Adults keep telling us this is temporary. Every year, the temporary rules get a new name and a longer list of things we cannot do.',
    victor: 'The numbers are neat. The warehouse is not. Follow the physical trail when the dashboard looks too confident.',
    hale: 'You were selected because you could tolerate difficult trade-offs. Do not mistake that qualification for a promise that every truth must be released at once.',
    aria: 'I can provide a probability distribution for each outcome. I cannot determine which outcome you will later describe as your own.',
  };
  const base = statements[characterId] ?? 'The record contains more than one account. I would not trust the first version you are shown.';
  if (relationship <= 28) return `${base} I am giving you this statement because the record should not belong to one institution alone.`;
  if (flags.includes('found_signature_trace') && characterId === 'aria') return 'The signature is valid. The source is absent. I have no approved explanation for the difference.';
  return base;
}

function relationshipLabel(value: number) { return value >= 72 ? 'HIGH TRUST' : value >= 55 ? 'COOPERATIVE' : value >= 40 ? 'UNCERTAIN' : value >= 25 ? 'DISTRUST' : 'HOSTILE'; }

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="metric-row"><div><span>{label}</span><small>{value >= 65 ? 'ELEVATED' : value <= 35 ? 'CRITICAL' : 'NOMINAL'}</small></div><div className="metric-track"><span style={{ width: `${value}%` }} /></div></div>;
}

function DecisionModal({ option, onCancel, onConfirm }: { option: DecisionOption; onCancel: () => void; onConfirm: () => void }) {
  return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}><motion.div className="decision-modal" initial={{ opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }}><div className="modal-overline"><ShieldAlert size={15} /> FINAL AUTHORIZATION <span>REQUIRES CONFIRMATION</span></div><button className="modal-close" onClick={onCancel} aria-label="Close"><X size={17} /></button><div className="confirmation-index">DECISION / {option.id.toUpperCase()}</div><h2>{option.label}</h2><p>{option.detail}</p><div className="confirmation-warning"><LockKeyhole size={15} /><span>This action will be permanently recorded in the experiment log. Its consequences may not become visible immediately.</span></div><div className="modal-actions"><button className="button-quiet" onClick={onCancel}>RETURN TO SCENARIO</button><button className="button-primary" onClick={onConfirm}>AUTHORIZE DECISION <ArrowRight size={15} /></button></div></motion.div></motion.div>;
}

function DocumentModal({ document, isRead, onInspect, onClose }: { document: IntelDocument; isRead: boolean; onInspect: () => void; onClose: () => void }) {
  return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><motion.div className="document-modal" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}><div className="document-top"><span><FileSearch size={15} /> EVIDENCE FILE</span><button onClick={onClose} aria-label="Close"><X size={17} /></button></div><div className="document-classification">{document.classification} / EF INITIATIVE RECORD</div><h2>{document.title}</h2><div className="document-excerpt">{document.excerpt}</div><p>{document.fullText}</p><div className="document-footer"><span>{isRead ? <><Check size={13} /> RECORD ALREADY INDEXED</> : <><LockKeyhole size={13} /> READING THIS FILE WILL UPDATE YOUR INVESTIGATION RECORD</>}</span>{!isRead && <button className="button-primary" onClick={onInspect}>INDEX DOCUMENT <ArrowRight size={14} /></button>}</div></motion.div></motion.div>;
}

function EndingScreen({ game, onNavigate, onNew }: { game: NonNullable<ReturnType<typeof useGameStore.getState>['game']>; onNavigate: (view: View) => void; onNew: () => void }) {
  const ending = endings.find((item) => item.id === game.currentEndingId) ?? endings[3];
  return <motion.main className="ending-screen page-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><div className="ending-signal"><span className="live-dot" /> EXPERIMENT CONCLUDED <span>/</span> FINAL CLASSIFICATION</div><div className="ending-orbit"><div className="ending-ring ending-ring-a" /><div className="ending-ring ending-ring-b" /><div className="ending-core"><Cpu size={32} /></div></div><div className="ending-content"><div className="eyebrow">{ending.classification}</div><h1>{ending.title}</h1><p className="ending-tagline">{ending.tagline}</p><div className="ending-narrative">{ending.narrative.map((line, index) => <p key={index}>{line}</p>)}</div><div className="ending-system-quote"><span>MORALIS / FINAL TRANSMISSION</span><p>“{ending.moralisLine}”</p></div><div className="ending-summary"><div><small>DECISIONS RECORDED</small><strong>{game.decisions.length} / 21</strong></div><div><small>DOMINANT PATTERN</small><strong>{dominantPattern(game)}</strong></div><div><small>RECORDS DISCOVERED</small><strong>{game.documents.length}</strong></div></div><div className="ending-actions"><button className="button-primary" onClick={onNew}><RotateCcw size={15} /> BEGIN ANOTHER EXPERIMENT</button><button className="button-quiet" onClick={() => onNavigate('archive')}><Archive size={15} /> VIEW EXPERIMENT ARCHIVE</button></div></div></motion.main>;
}

function ArchiveScreen({ game, runs, onNavigate, onExport, onImport }: { game: ReturnType<typeof useGameStore.getState>['game']; runs: ReturnType<typeof useGameStore.getState>['runs']; onNavigate: (view: View) => void; onExport: () => void; onImport: () => void }) {
  const decisions = game?.decisions ?? [];
  const sceneMap = useMemo(() => Object.fromEntries(allScenes.map((scene) => [scene.id, scene])), []);
  const discoveredDocuments = allScenes.flatMap((scene) => scene.intel).filter((document) => game?.documents.includes(document.id));
  return <motion.main className="archive-screen page-wrap" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> PERSISTENT EXPERIMENT RECORDS</div><h1>MORALITY <em>ARCHIVE</em></h1><p>Every decision remains part of the record. Not every consequence has been observed.</p></div><div className="page-heading-actions"><button className="button-secondary" onClick={onImport}><ArrowDownToLine size={14} /> IMPORT BACKUP</button><button className="button-secondary" onClick={onExport}><ArrowDownToLine size={14} /> EXPORT BACKUP</button></div></div>
    <div className="archive-stats"><div><span>COMPLETED RUNS</span><strong>{String(runs.length).padStart(2, '0')}</strong><small>ARCHIVED EXPERIMENTS</small></div><div><span>CURRENT DECISIONS</span><strong>{String(decisions.length).padStart(2, '0')}<i> / 21</i></strong><small>{game?.completed ? 'EXPERIMENT COMPLETE' : game ? 'ACTIVE EXPERIMENT' : 'NO ACTIVE EXPERIMENT'}</small></div><div><span>RECORDS DISCOVERED</span><strong>{String(game?.documents.length ?? 0).padStart(2, '0')}</strong><small>DOCUMENTS INDEXED</small></div><div><span>KNOWN OUTCOMES</span><strong>{String(useGameStore.getState().unlockedEndingIds.length).padStart(2, '0')}<i> / 12</i></strong><small>ENDINGS UNLOCKED</small></div></div>
    <div className="archive-columns"><section className="archive-panel"><div className="panel-heading"><span><Database size={15} /> CURRENT EXPERIMENT LOG</span><small>{game?.runId ?? 'NO ACTIVE RUN'}</small></div>{decisions.length ? <div className="decision-log">{decisions.map((decision, index) => { const scene = sceneMap[decision.sceneId] as Scene | undefined; return <div className="log-row" key={`${decision.sceneId}-${decision.step}`}><span className="log-number">{String(index + 1).padStart(2, '0')}</span><div><strong>{scene?.title ?? decision.sceneId}</strong><p>{decision.optionLabel}</p><small>{chapters[Math.floor(index / 3)]?.title ?? 'EXPERIMENT'}</small></div><Check size={14} className="log-check" /></div>; })}</div> : <div className="archive-empty"><Archive size={24} /><strong>NO DECISIONS RECORDED</strong><p>Begin an experiment to create your first record.</p><button className="text-link" onClick={() => onNavigate('home')}>RETURN TO TERMINAL <ArrowRight size={13} /></button></div>}</section>
      <section className="archive-panel"><div className="panel-heading"><span><GitBranch size={15} /> PREVIOUS EXPERIMENTS</span><small>{runs.length} RECORDS</small></div>{runs.length ? <div className="run-list">{runs.map((run) => <div className="run-row" key={run.id}><div className="run-stamp"><span>RUN</span><strong>{run.id.slice(-3)}</strong></div><div className="run-info"><strong>{run.endingTitle}</strong><p>{run.dominantPattern} · {run.decisions} decisions</p><small>{new Date(run.completedAt).toLocaleDateString()}</small></div><span className="run-status">COMPLETE</span></div>)}</div> : <div className="archive-empty"><FolderOpen size={24} /><strong>NO COMPLETED RUNS</strong><p>Completed experiments will be preserved here.</p></div>}</section></div>
    <div className="archive-columns archive-extra-columns"><section className="archive-panel"><div className="panel-heading"><span><Fingerprint size={15} /> CHARACTER RELATIONSHIP HISTORY</span><small>LOCAL MEMORY</small></div>{game ? <div className="relationship-history">{characters.map((person) => <div className="relationship-history-row" key={person.id}><span className={`roster-avatar ${person.colorClass}`}>{person.initials.slice(0, 1)}</span><div className="relationship-name"><strong>{person.name}</strong><small>{game.characterMemories[person.id]?.length ?? 0} MEMORIES / {game.characterKnowledge[person.id]?.length ?? 0} KNOWN EVENTS</small></div><div className="relationship-meter"><span style={{ width: `${game.relationships[person.id] ?? 50}%` }} /></div><b>{relationshipLabel(game.relationships[person.id] ?? 50)}</b></div>)}</div> : <div className="archive-empty"><Fingerprint size={22} /><strong>NO CURRENT RELATIONSHIP RECORD</strong></div>}</section><section className="archive-panel"><div className="panel-heading"><span><BookOpen size={15} /> DISCOVERED EVIDENCE</span><small>{discoveredDocuments.length} INDEXED</small></div>{discoveredDocuments.length ? <div className="discovered-documents">{discoveredDocuments.map((document) => <div key={document.id}><FileSearch size={13} /><span><strong>{document.title}</strong><small>{document.classification} / ARCHIVED</small></span><Check size={13} /></div>)}</div> : <div className="archive-empty"><FolderOpen size={22} /><strong>NO EVIDENCE INDEXED</strong><p>Investigated documents will appear here.</p></div>}</section></div>
    <section className="archive-panel consequence-history-panel"><div className="panel-heading"><span><Radio size={15} /> DELAYED CONSEQUENCE HISTORY</span><small>{game?.revealedEvents.length ?? 0} TRANSMISSIONS</small></div>{game?.revealedEvents.length ? <div className="consequence-history-list">{[...game.revealedEvents].reverse().map((event) => <div key={event.id}><span className="consequence-cycle">CYCLE {String(event.revealedAt).padStart(2, '0')}</span><strong>{event.title}</strong><p>{event.body}</p><small>{event.source ?? 'SYSTEM TRANSMISSION'}</small></div>)}</div> : <div className="archive-empty"><Radio size={22} /><strong>NO DELAYED CONSEQUENCES RECEIVED</strong><p>Events will appear here as the experiment progresses.</p></div>}</section>
    <div className="archive-footnote"><Info size={14} /> Save data is stored in this browser using IndexedDB. It does not synchronize across devices. Export a backup before clearing browser data.</div>
  </motion.main>;
}

function EndingsScreen({ unlocked, onNavigate }: { unlocked: string[]; onNavigate: (view: View) => void }) {
  const collection = endingCollection(unlocked);
  return <motion.main className="endings-screen page-wrap" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> OUTCOME CLASSIFICATION</div><h1>THE <em>12 OUTCOMES</em></h1><p>No ending is described as correct. Each is a different answer to the same question.</p></div><div className="ending-tally"><strong>{String(unlocked.length).padStart(2, '0')}<small> / 12</small></strong><span>DISCOVERED</span></div></div><div className="ending-grid">{collection.map((ending, index) => <article className={`ending-card ${ending.unlocked ? 'unlocked' : 'locked'}`} key={ending.id}><div className="ending-card-top"><span>OUTCOME {String(index + 1).padStart(2, '0')}</span>{ending.unlocked ? <Check size={14} /> : <LockKeyhole size={14} />}</div><div className="ending-card-symbol">{ending.unlocked ? <GitBranch size={22} /> : <LockKeyhole size={22} />}</div><h3>{ending.unlocked ? ending.title : 'CLASSIFICATION WITHHELD'}</h3><p>{ending.unlocked ? ending.tagline : 'This outcome has not been observed in your archive.'}</p><small>{ending.unlocked ? ending.classification : 'UNDISCOVERED'}</small></article>)}</div><div className="archive-footnote"><CircleHelp size={14} /> Outcomes depend on combinations of decisions, discoveries, relationships and world conditions. Some paths require more than one experiment.</div></motion.main>;
}

function SettingsScreen({ settings, onChange, onAmbientChange, onAmbientVolume, onReset, onRestart }: { settings: Settings; onChange: (settings: Partial<Settings>) => void; onAmbientChange: (enabled: boolean, volume: number) => void; onAmbientVolume: (volume: number) => void; onReset: () => void; onRestart: () => void }) {
  return <motion.main className="settings-screen page-wrap" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> SYSTEM CONFIGURATION</div><h1>INTERFACE <em>SETTINGS</em></h1><p>Configure your local experience. These settings do not change the experiment logic.</p></div></div><div className="settings-grid"><section className="settings-panel"><div className="panel-heading"><span><AudioLines size={15} /> AUDIO ENVIRONMENT</span><small>LOCAL OUTPUT</small></div><SettingToggle label="Interface sound effects" detail="Subtle tones for system interaction and decision confirmation." value={settings.soundEnabled} onChange={(value) => onChange({ soundEnabled: value })} /><SettingToggle label="Ambient soundtrack" detail="Synthesized atmospheric drone. Starts only after you enable it." value={settings.musicEnabled} onChange={(value) => { onChange({ musicEnabled: value }); onAmbientChange(value, settings.musicVolume); }} /><SettingRange label="Sound effect volume" value={settings.soundVolume} disabled={!settings.soundEnabled} onChange={(value) => onChange({ soundVolume: value })} /><SettingRange label="Ambient volume" value={settings.musicVolume} disabled={!settings.musicEnabled} onChange={(value) => { onChange({ musicVolume: value }); onAmbientVolume(value); }} /></section><section className="settings-panel"><div className="panel-heading"><span><Eye size={15} /> ACCESSIBILITY</span><small>DISPLAY</small></div><SettingToggle label="Reduced motion" detail="Minimize decorative transitions and interface movement." value={settings.reducedMotion} onChange={(value) => onChange({ reducedMotion: value })} /><SettingToggle label="High contrast" detail="Increase separation between text, surfaces and borders." value={settings.highContrast} onChange={(value) => onChange({ highContrast: value })} /><div className="setting-row"><div><strong>Text size</strong><p>Adjust the reading scale across the interface.</p></div><div className="segmented-control"><button className={settings.textScale === 'normal' ? 'selected' : ''} onClick={() => onChange({ textScale: 'normal' })}>NORMAL</button><button className={settings.textScale === 'large' ? 'selected' : ''} onClick={() => onChange({ textScale: 'large' })}>LARGE</button></div></div></section><section className="settings-panel settings-danger"><div className="panel-heading"><span><ShieldAlert size={15} /> EXPERIMENT DATA</span><small>IRREVERSIBLE ACTIONS</small></div><div className="setting-row"><div><strong>Restart current experiment</strong><p>Discard current decisions while preserving completed run summaries.</p></div><button className="button-secondary danger-button" onClick={onRestart}><RotateCcw size={13} /> RESTART</button></div><div className="setting-row"><div><strong>Erase all local data</strong><p>Remove this browser’s experiment history, discovered endings and settings.</p></div><button className="button-secondary danger-button" onClick={onReset}><X size={13} /> ERASE DATA</button></div></section><div className="settings-note"><Info size={14} /> Your save data is stored locally on this browser. Use the archive export function to preserve a backup before resetting or changing devices.</div></div></motion.main>;
}

function SettingToggle({ label, detail, value, onChange }: { label: string; detail: string; value: boolean; onChange: (value: boolean) => void }) {
  return <div className="setting-row"><div><strong>{label}</strong><p>{detail}</p></div><button className={`switch ${value ? 'on' : ''}`} onClick={() => onChange(!value)} aria-pressed={value}><span /></button></div>;
}
function SettingRange({ label, value, disabled, onChange }: { label: string; value: number; disabled?: boolean; onChange: (value: number) => void }) {
  return <div className={`setting-row range-row ${disabled ? 'disabled' : ''}`}><div><strong>{label}</strong><p>{Math.round(value * 100)}%</p></div><input type="range" min="0" max="1" step="0.05" value={value} disabled={disabled} onChange={(event) => onChange(Number(event.target.value))} /></div>;
}

function ConfirmModal({ title, body, confirm, danger, onCancel, onConfirm }: { title: string; body: string; confirm: string; danger?: boolean; onCancel: () => void; onConfirm: () => void }) {
  return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><motion.div className="decision-modal compact-modal" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}><div className="modal-overline"><ShieldAlert size={15} /> CONFIRMATION REQUIRED</div><button className="modal-close" onClick={onCancel}><X size={17} /></button><h2>{title}</h2><p>{body}</p><div className="modal-actions"><button className="button-quiet" onClick={onCancel}>CANCEL</button><button className={`button-primary ${danger ? 'button-danger' : ''}`} onClick={onConfirm}>{confirm.toUpperCase()} <ArrowRight size={14} /></button></div></motion.div></motion.div>;
}

function DebugPanel({ game, onClose }: { game: NonNullable<ReturnType<typeof useGameStore.getState>['game']>; onClose: () => void }) {
  return <div className="debug-panel"><div className="debug-head"><strong>DEVELOPER TELEMETRY</strong><button onClick={onClose}><X size={13} /></button></div><div className="debug-body"><strong>PROFILE</strong>{Object.entries(game.profile).map(([key, value]) => <div key={key}><span>{key}</span><b>{value}</b></div>)}<strong>WORLD</strong>{Object.entries(game.world).map(([key, value]) => <div key={key}><span>{key}</span><b>{value}</b></div>)}<strong>FLAGS ({game.flags.length})</strong>{game.flags.map((flag) => <small key={flag}>{flag}</small>)}<strong>EVENT QUEUE</strong>{game.scheduledEvents.filter((event) => !event.delivered).map((event) => <small key={event.id}>{event.id} / DUE {event.dueAt}</small>)}</div></div>;
}

function MobileNavigation({ view, onNavigate }: { view: View; onNavigate: (view: View) => void }) {
  const options: { id: View; label: string; icon: typeof Terminal }[] = [{ id: 'home', label: 'Terminal', icon: Terminal }, { id: 'archive', label: 'Archive', icon: Archive }, { id: 'endings', label: 'Outcomes', icon: GitBranch }, { id: 'settings', label: 'Settings', icon: SlidersHorizontal }];
  return <div className="mobile-nav-overlay" onClick={() => onNavigate(view)}><nav className="mobile-nav-panel" onClick={(event) => event.stopPropagation()}><div className="mobile-nav-title">NAVIGATION</div>{options.map(({ id, label, icon: Icon }) => <button className={view === id ? 'active' : ''} key={id} onClick={() => onNavigate(id)}><Icon size={16} />{label}<ArrowRight size={13} /></button>)}</nav></div>;
}

function Footer() {
  return <footer className="global-footer"><span>ETHICAL FUTURE INITIATIVE <i>·</i> INTERNAL EXPERIMENT</span><span>ALL DECISIONS ARE FINAL <i>·</i> ALL CONSEQUENCES ARE NOT</span><span>MM / 2089.04</span></footer>;
}

function LoadingScreen() {
  return <div className="loading-screen"><div className="loading-mark"><Cpu size={23} /></div><div className="loading-label">INITIALIZING MORALIS</div><div className="loading-track"><span /></div><small>RESTORING LOCAL EXPERIMENT DATA...</small></div>;
}

export default App;
