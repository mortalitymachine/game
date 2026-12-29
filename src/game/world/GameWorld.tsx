import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import * as THREE from 'three';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, AudioLines, BookOpen, ChevronRight, CircleHelp, FileSearch, Headphones, Info, LockKeyhole, Pause, Play, ScanEye, Volume2, VolumeX, X, Zap } from 'lucide-react';
import type { DecisionOption, GameState, IntelDocument } from '../types/game';
import { chapters } from '../data/chapters';
import { endings } from '../data/endings';
import { characterById } from '../data/characters';
import { chapterProgress, currentChapter, currentScene } from '../engine/gameEngine';
import { ImmersiveAudio } from './immersiveAudio';

type InteractionKind = 'terminal' | 'evidence' | 'character' | 'relay' | 'exit';
type ModalKind = 'decision' | 'evidence' | 'character' | 'puzzle' | 'pause' | 'ending' | null;
interface WorldInteractable {
  id: string;
  label: string;
  kind: InteractionKind;
  position: THREE.Vector3;
  mesh: THREE.Object3D;
  radius: number;
  description: string;
}
interface Props {
  game: GameState;
  onDecision: (sceneId: string, option: DecisionOption) => void;
  onInspect: (document: IntelDocument) => void;
  onAskCharacter: (characterId: string, sceneId: string) => void;
  onExit: () => void;
  onOpenArchive: () => void;
}

const chapterPalettes = [
  { accent: '#74e8cc', fog: '#071714', floor: '#131e20', wall: '#1a292b', glow: '#4ce5c4' },
  { accent: '#8fe5df', fog: '#081718', floor: '#172529', wall: '#21343a', glow: '#54d8d0' },
  { accent: '#6da8ff', fog: '#08111e', floor: '#141e2c', wall: '#1b2a3e', glow: '#478fff' },
  { accent: '#dbad72', fog: '#19120e', floor: '#241c18', wall: '#342921', glow: '#e7a66d' },
  { accent: '#b9a2ff', fog: '#100e1e', floor: '#1c1b2b', wall: '#292740', glow: '#a18cff' },
  { accent: '#ff6969', fog: '#1b0b0d', floor: '#21171a', wall: '#382124', glow: '#ff5268' },
  { accent: '#e0f5e9', fog: '#080f13', floor: '#141d22', wall: '#202c32', glow: '#c0ffe5' },
];

export default function GameWorld({ game, onDecision, onInspect, onAskCharacter, onExit, onOpenArchive }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const playerRef = useRef({ x: 0, y: 1.68, z: 10.2, yaw: 0, pitch: 0, bob: 0, moving: false });
  const moveVelocityRef = useRef(new THREE.Vector2(0, 0));
  const keysRef = useRef<Record<string, boolean>>({});
  const interactablesRef = useRef<WorldInteractable[]>([]);
  const beaconsRef = useRef<THREE.Mesh[]>([]);
  const rafRef = useRef(0);
  const lastTimeRef = useRef(0);
  const pointerLockedRef = useRef(false);
  const modalRef = useRef<ModalKind>(null);
  const introTransitionRef = useRef<{ elapsed: number; from: THREE.Vector3 } | null>(null);
  const actorRootsRef = useRef<THREE.Group[]>([]);
  const [nearby, setNearby] = useState<WorldInteractable | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [selectedObject, setSelectedObject] = useState<WorldInteractable | null>(null);
  const [muted, setMuted] = useState(false);
  const [locked, setLocked] = useState(false);
  const [relays, setRelays] = useState([false, false, false]);
  const [subtitle, setSubtitle] = useState('MORALIS: Welcome, Administrator. Your presence has been anticipated.');
  const [showSubtitle, setShowSubtitle] = useState(true);
  const [graphics, setGraphics] = useState<'LOW' | 'MEDIUM' | 'HIGH'>(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches ? 'MEDIUM' : 'HIGH');
  const [fps, setFps] = useState(60);
  const [introPlaying, setIntroPlaying] = useState(true);
  const [interactionMessage, setInteractionMessage] = useState('');
  const sceneData = useMemo(() => currentScene(game), [game.progress, game.completed]);
  const chapter = currentChapter(game);
  const lastChapterIdRef = useRef(chapter.id);
  const touchLookRef = useRef<{ x: number; y: number; id: number } | null>(null);
  const joystickRef = useRef({ x: 0, y: 0, pointerId: -1 });
  const [joystickOffset, setJoystickOffset] = useState({ x: 0, y: 0 });
  const [sprintHeld, setSprintHeld] = useState(false);
  const coarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  const ending = endings.find((item) => item.id === game.currentEndingId);
  const basePalette = chapterPalettes[chapter.id] ?? chapterPalettes[0];
  const endingPalette: Record<string, Partial<typeof basePalette>> = {
    ideal_society: { accent: '#baf5d7', fog: '#0b2119', floor: '#172820', wall: '#24392e', glow: '#8af0bd' },
    perfect_tyranny: { accent: '#ff777f', fog: '#18090d', floor: '#241317', wall: '#3a1b25', glow: '#ff475d' },
    failed_experiment: { accent: '#ff9b62', fog: '#1c0d09', floor: '#261b17', wall: '#412b24', glow: '#f05d42' },
    unintended_consequence: { accent: '#f0b9ff', fog: '#1b1020', floor: '#261b2d', wall: '#392944', glow: '#d783e9' },
    administrator: { accent: '#d8e3ec', fog: '#0b121a', floor: '#18232c', wall: '#273643', glow: '#c7e5ef' },
    humanity_declined: { accent: '#aab5bd', fog: '#030608', floor: '#0c1115', wall: '#171e23', glow: '#6e7a83' },
    silent_revolution: { accent: '#f4c27d', fog: '#1c130b', floor: '#261d15', wall: '#3b2a1a', glow: '#f2a34e' },
    broken_mirror: { accent: '#a9bbff', fog: '#0b1022', floor: '#171a2c', wall: '#272a43', glow: '#8298ff' },
    last_human_decision: { accent: '#cde9dd', fog: '#050d0d', floor: '#101b1a', wall: '#1a2926', glow: '#b5ead7' },
    collective_mind: { accent: '#e0c2ff', fog: '#150b22', floor: '#21182d', wall: '#30243e', glow: '#b883f7' },
    false_victory: { accent: '#f1e69c', fog: '#191707', floor: '#272513', wall: '#39351b', glow: '#e8d45e' },
    unclassified: { accent: '#e4e4e4', fog: '#070707', floor: '#171717', wall: '#2b2b2b', glow: '#f0f0f0' },
  };
  const palette = { ...basePalette, ...(game.completed && game.currentEndingId ? endingPalette[game.currentEndingId] : {}) };
  const character = characterById[sceneData?.speaker ?? 'aria'];
  const chapterNumber = String(chapter.id + 1).padStart(2, '0');
  const sceneIndex = Math.max(0, chapter.scenes.findIndex((scene) => scene.id === sceneData?.id));
  const sceneStep = sceneData ? sceneIndex + 1 : chapter.scenes.length;
  const overallProgress = chapterProgress(game);
  const chapterProgressValue = chapter.scenes.length ? Math.round((sceneStep / chapter.scenes.length) * 100) : 0;
  const objectiveTitle = sceneData?.title ?? (game.completed ? 'Experiment concluded' : 'Continue the experiment');

  const showPrompt = useCallback((item: WorldInteractable | null) => setNearby((current) => current?.id === item?.id ? current : item), []);

  useEffect(() => { modalRef.current = modal; }, [modal]);
  useEffect(() => { if (game.completed) { setModal('ending'); ImmersiveAudio.playVoice('/audio/moralis-observation.wav'); } }, [game.completed]);
  useEffect(() => {
    if (lastChapterIdRef.current !== chapter.id && !game.completed) {
      lastChapterIdRef.current = chapter.id;
      playerRef.current.x = 0; playerRef.current.y = 1.68; playerRef.current.z = 10.2; playerRef.current.yaw = 0; playerRef.current.pitch = 0;
      moveVelocityRef.current.set(0, 0);
      introTransitionRef.current = { elapsed: 0, from: new THREE.Vector3(0, 4.9, 16.4) };
      const nextChapter = chapters[chapter.id];
      setSubtitle(`MORALIS: Transfer complete. ${nextChapter.title.toLowerCase()} is now active. Please proceed when you are ready.`);
      ImmersiveAudio.playVoice('/audio/moralis-observation.wav');
    }
  }, [chapter.id, game.completed]);
  useEffect(() => () => ImmersiveAudio.stop(), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, alpha: false, powerPreference: coarse ? 'default' : 'high-performance' });
    } catch {
      setInteractionMessage('WebGL could not be initialized. Enable hardware acceleration or use a WebGL-compatible browser.');
      return;
    }
    rendererRef.current = renderer;
    const coarseDevice = window.matchMedia('(pointer: coarse)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarseDevice ? (graphics === 'LOW' ? 0.85 : 1.15) : graphics === 'HIGH' ? 1.7 : graphics === 'MEDIUM' ? 1.25 : 1));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    renderer.shadowMap.enabled = graphics !== 'LOW' && !coarseDevice;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(palette.fog);
    scene.fog = new THREE.FogExp2(palette.fog, chapter.id >= 5 ? 0.027 : 0.019);
    sceneRef.current = scene;
    const initialAspect = Math.max(0.1, canvas.clientWidth / Math.max(1, canvas.clientHeight));
    const camera = new THREE.PerspectiveCamera(coarseDevice ? (initialAspect < 1 ? 90 : 78) : 76, initialAspect, 0.08, 100);
    camera.position.set(playerRef.current.x, playerRef.current.y, playerRef.current.z);
    cameraRef.current = camera;

    const hemi = new THREE.HemisphereLight(0x9ab8c8, 0x0a1116, 1.2);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xc5e5e8, 2.2);
    keyLight.position.set(-4, 8, 4);
    keyLight.castShadow = graphics !== 'LOW';
    keyLight.shadow.mapSize.set(graphics === 'HIGH' ? 2048 : 1024, graphics === 'HIGH' ? 2048 : 1024);
    keyLight.shadow.camera.left = -18; keyLight.shadow.camera.right = 18; keyLight.shadow.camera.top = 15; keyLight.shadow.camera.bottom = -15;
    scene.add(keyLight);

    const interactables: WorldInteractable[] = [];
    const beacons: THREE.Mesh[] = [];
    const actorRoots: THREE.Group[] = [];
    const collisionZones: Array<{ x: number; z: number; radius: number }> = [];
    const mat = (color: string, roughness = 0.62, metalness = 0.18, emissive?: string, intensity = 0.4) => new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: emissive ?? '#000000', emissiveIntensity: intensity });
    const floorMat = mat(palette.floor, 0.35, 0.56);
    const wallMat = mat(palette.wall, 0.72, 0.24);
    const trimMat = mat('#45575c', 0.32, 0.74);
    const darkMat = mat('#080f13', 0.5, 0.55);
    const accentMat = mat(palette.accent, 0.28, 0.5, palette.glow, 1.8);
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#7eabb0', roughness: 0.14, metalness: 0.45, transmission: 0.08, transparent: true, opacity: 0.28 });
    const whiteMat = mat('#b8c6c5', 0.55, 0.28);
    const redMat = mat('#6e252d', 0.44, 0.34, '#c51d38', 0.85);
    const makeBox = (x: number, y: number, z: number, w: number, h: number, d: number, material: THREE.Material, cast = true, receive = true) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = receive; scene.add(mesh); return mesh;
    };
    const addTextScreen = (x: number, y: number, z: number, w: number, h: number, title: string, lines: string[], color = palette.accent) => {
      const canvasTexture = document.createElement('canvas'); canvasTexture.width = 512; canvasTexture.height = 320;
      const ctx = canvasTexture.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#071014'; ctx.fillRect(0, 0, 512, 320);
        ctx.fillStyle = color; ctx.font = '600 20px monospace'; ctx.fillText(title.toUpperCase().slice(0, 38), 30, 48);
        ctx.strokeStyle = `${color}88`; ctx.beginPath(); ctx.moveTo(30, 68); ctx.lineTo(480, 68); ctx.stroke();
        lines.forEach((line, i) => { ctx.fillStyle = i === 0 ? '#e2eeee' : '#8fa8a9'; ctx.font = `${i === 0 ? '600' : '400'} 15px monospace`; ctx.fillText(line.slice(0, 48), 30, 108 + i * 35); });
        for (let i = 0; i < 14; i++) { ctx.fillStyle = `${color}${i % 3 === 0 ? '99' : '44'}`; ctx.fillRect(30 + i * 32, 275, 19, 5 + (i % 4) * 7); }
      }
      const texture = new THREE.CanvasTexture(canvasTexture); texture.colorSpace = THREE.SRGBColorSpace;
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
      screen.position.set(x, y, z); scene.add(screen); return screen;
    };
    const addBeacon = (x: number, y: number, z: number) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.018, 8, 32), new THREE.MeshBasicMaterial({ color: palette.glow, transparent: true, opacity: 0.9 }));
      ring.position.set(x, y, z); ring.rotation.x = Math.PI / 2; scene.add(ring); beacons.push(ring); return ring;
    };
    const addInteractable = (id: string, label: string, kind: InteractionKind, x: number, y: number, z: number, description: string, mesh: THREE.Object3D, radius = 3.4) => {
      const item = { id, label, kind, position: new THREE.Vector3(x, y, z), description, mesh, radius };
      interactables.push(item); addBeacon(x, y + 1.55, z);
      if (kind === 'terminal') collisionZones.push({ x, z, radius: 1.45 });
      if (kind === 'evidence') collisionZones.push({ x, z, radius: 0.72 });
      if (kind === 'character') collisionZones.push({ x, z, radius: 0.52 });
      if (kind === 'relay') collisionZones.push({ x, z, radius: 0.48 });
      return item;
    };

    // Architectural shell: a deliberately long, walkable environment with a vanishing-point composition.
    makeBox(0, -0.18, 0, 24, 0.36, 38, floorMat, false);
    makeBox(0, 5.8, 0, 24, 0.3, 38, darkMat, false);
    makeBox(-12, 2.8, 0, 0.35, 5.6, 38, wallMat, false);
    makeBox(12, 2.8, 0, 0.35, 5.6, 38, wallMat, false);
    makeBox(0, 2.8, -19, 24, 5.6, 0.35, wallMat, false);
    makeBox(0, 2.8, 19, 24, 5.6, 0.35, wallMat, false);
    // Floor seams and recessed ceiling light rails create depth and scale.
    for (let z = -17; z <= 17; z += 2.5) {
      makeBox(0, 0.006, z, 23.3, 0.012, 0.025, trimMat, false, false);
      makeBox(-11.5, 5.48, z, 0.04, 0.03, 1.3, accentMat, false, false);
      makeBox(11.5, 5.48, z, 0.04, 0.03, 1.3, accentMat, false, false);
    }
    for (let z = -16; z <= 16; z += 8) {
      makeBox(-8.9, 2.8, z, 0.34, 5.6, 0.55, trimMat);
      makeBox(8.9, 2.8, z, 0.34, 5.6, 0.55, trimMat);
      const strip = makeBox(0, 5.57, z, 4.6, 0.035, 0.48, accentMat, false, false);
      const light = new THREE.PointLight(new THREE.Color(palette.glow), 1.35, 12, 1.8); light.position.set(0, 5.1, z); scene.add(light);
      void strip;
    }
    // Distinct chapter set dressing.
    const addConsole = (x: number, z: number, label: string, lines: string[]) => {
      const desk = makeBox(x, 1.0, z, 2.7, 1.0, 1.0, darkMat);
      makeBox(x, 1.55, z - 0.1, 2.72, 0.12, 1.02, trimMat);
      makeBox(x, 1.83, z - 0.27, 1.58, 0.62, 0.16, accentMat, false, false);
      addTextScreen(x, 1.86, z - 0.35, 1.45, 0.52, label, lines);
      return desk;
    };
    const addBed = (x: number, z: number, status: string, occupied: boolean) => {
      makeBox(x, 0.62, z, 2.4, 0.22, 3.2, whiteMat);
      makeBox(x, 0.94, z + 1.15, 2.25, 0.42, 0.36, mat('#d7e3e2', 0.9, 0.02));
      makeBox(x, 0.28, z - 1.25, 0.16, 0.58, 0.16, trimMat); makeBox(x, 0.28, z + 1.25, 0.16, 0.58, 0.16, trimMat);
      makeBox(x, 0.92, z - 0.3, 1.45, 0.2, 1.4, mat(occupied ? '#617d82' : '#34464a', 0.88, 0.08));
      makeBox(x + 1.35, 1.55, z - 0.5, 0.9, 1.4, 0.28, darkMat);
      addTextScreen(x + 1.35, 1.62, z - 0.66, 0.72, 0.52, status, ['VITALS MONITOR', occupied ? 'SIGNAL: UNSTABLE' : 'READY', 'UNIT / N-04'], occupied ? '#e87e85' : palette.accent);
      if (occupied) { const pulse = new THREE.PointLight(0xc94b62, 0.6, 3); pulse.position.set(x + 1, 1.8, z); scene.add(pulse); }
    };
    const addServerRack = (x: number, z: number, index: number) => {
      makeBox(x, 2.2, z, 1.75, 4.4, 1.2, darkMat);
      makeBox(x, 2.15, z - 0.62, 1.48, 3.75, 0.055, trimMat, false, false);
      for (let row = 0; row < 7; row++) {
        makeBox(x - 0.35, 0.72 + row * 0.48, z - 0.68, 0.18, 0.06, 0.035, accentMat, false, false);
        makeBox(x + 0.06, 0.72 + row * 0.48, z - 0.68, 0.55, 0.035, 0.035, mat('#526c71', 0.4, 0.25, index % 2 ? '#2e8e91' : '#4f6db5', 1), false, false);
      }
    };
    const addDesk = (x: number, z: number, screenLabel: string) => {
      makeBox(x, 1.15, z, 2.4, 0.16, 1.3, trimMat);
      makeBox(x - 0.9, 0.55, z, 0.13, 1.1, 0.13, darkMat); makeBox(x + 0.9, 0.55, z, 0.13, 1.1, 0.13, darkMat);
      makeBox(x, 1.65, z - 0.35, 1.45, 0.92, 0.12, darkMat);
      addTextScreen(x, 1.68, z - 0.43, 1.28, 0.74, screenLabel, ['ACCESS TIER / ADMIN', 'RECORD STREAM: LIVE', 'AUTHORIZATION: OPEN']);
    };
    const addHuman = (x: number, z: number, color: string, pose = 0) => {
      const bodyMat = mat(color, 0.66, 0.12); const skin = mat('#b88f7d', 0.78, 0.02); const legs = mat('#18252b', 0.83, 0.05);
      const root = new THREE.Group(); root.position.set(x, 0, z); scene.add(root); actorRoots.push(root);
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.78, 4, 8), bodyMat); torso.position.y = 1.18; torso.castShadow = true; root.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 14), skin); head.position.y = 1.94; head.castShadow = true; root.add(head);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.18, 8), skin); neck.position.y = 1.66; root.add(neck);
      const armGeo = new THREE.CapsuleGeometry(0.105, 0.58, 3, 7);
      const leftArm = new THREE.Mesh(armGeo, bodyMat); leftArm.position.set(-0.43, 1.2, 0); leftArm.rotation.z = -0.16 - pose * 0.04; root.add(leftArm);
      const rightArm = new THREE.Mesh(armGeo, bodyMat); rightArm.position.set(0.43, 1.2, 0); rightArm.rotation.z = 0.16 + pose * 0.04; root.add(rightArm);
      const legGeo = new THREE.CapsuleGeometry(0.13, 0.72, 3, 7);
      const leftLeg = new THREE.Mesh(legGeo, legs); leftLeg.position.set(-0.16, 0.43, 0); root.add(leftLeg);
      const rightLeg = new THREE.Mesh(legGeo, legs); rightLeg.position.set(0.16, 0.43, 0); root.add(rightLeg);
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.025), accentMat); badge.position.set(0, 1.36, -0.34); root.add(badge);
      return root;
    };

    // Ceiling panels, framed windows and distant architecture.
    for (let i = -2; i <= 2; i++) {
      makeBox(i * 4.1, 3.0, -18.72, 3.5, 4.8, 0.09, glassMat, false, false);
      makeBox(i * 4.1, 3.0, -18.62, 0.08, 5.0, 0.18, trimMat, false, false);
    }
    let consoleMesh: THREE.Object3D | undefined;
    let evidenceMesh: THREE.Object3D | undefined;
    let characterMesh: THREE.Object3D | undefined;
    if (chapter.id === 0) {
      makeBox(0, 0.8, -12.8, 7.8, 1.6, 1.0, darkMat);
      makeBox(0, 1.72, -12.8, 7.4, 0.1, 0.92, accentMat, false, false);
      addTextScreen(0, 2.85, -13.34, 6.4, 1.65, 'MORALIS / CENTRAL', ['ETHICAL FUTURE INITIATIVE', 'ADMINISTRATOR ASSESSMENT', 'POPULATION MODEL / 100,000', 'OBSERVATION STATUS: ACTIVE']);
      consoleMesh = addConsole(0, -3.2, 'INITIAL ASSESSMENT', ['POLICY SIMULATION', 'RESPONSE REQUIRED', 'EVALUATION: PRIVATE']);
      evidenceMesh = makeBox(4.6, 0.9, -1.1, 1.25, 1.7, 0.85, trimMat);
      addTextScreen(4.6, 1.3, -1.56, 0.95, 0.7, 'INTAKE FILE', ['CONSENT / REV. 8', 'ACCESS: ADMIN']);
      characterMesh = addHuman(-4.2, -1.8, '#334b52');
      addBeacon(-4.2, 2.2, -1.8);
      addDesk(-7.1, 3.8, 'INTAKE RECORD');
    } else if (chapter.id === 1) {
      for (const x of [-7.4, -2.4, 2.6, 7.5]) addBed(x, -4.5, x < 0 ? 'PATIENT / A' : 'PATIENT / B', true);
      addConsole(0, 1.7, 'LIFE SUPPORT ALLOCATION', ['CAPACITY: 01 UNIT', 'PATIENTS: 04', 'PRIORITY: PENDING']);
      makeBox(0, 2.65, -12.2, 10, 0.08, 0.08, accentMat, false, false);
      addTextScreen(0, 3.4, -12.1, 7, 1.4, 'NORTH SECTOR / HOSPITAL', ['EMERGENCY WARD 07', 'LIFE SUPPORT NETWORK', 'TRIAGE REQUEST: ADMIN']);
      evidenceMesh = makeBox(8.4, 1.1, 3.4, 1.0, 1.9, 0.8, trimMat);
      addTextScreen(8.4, 1.35, 2.97, 0.76, 0.75, 'PATIENT FILES', ['4 RECORDS', '1 UNIT']);
      characterMesh = addHuman(-8.0, -0.5, '#648b8c');
      makeBox(-8.0, 1.72, -0.5, 0.5, 0.08, 0.12, accentMat, false, false);
      consoleMesh = makeBox(0, 0.95, 1.5, 2.8, 0.95, 1.1, darkMat);
      addTextScreen(0, 1.6, 0.92, 2.1, 0.62, 'TRIAGE CONSOLE', ['SELECT ONE PRIORITY']);
    } else if (chapter.id === 2) {
      addConsole(0, -2, 'CITY SURVEILLANCE', ['CAMERAS ONLINE: 8,421', 'THREAT INDEX: UNKNOWN', 'POLICY: NOT SET']);
      for (let i = 0; i < 5; i++) addTextScreen(-8.2 + i * 4.1, 3.2, -12.7, 3.5, 2.0, `CAM / ${String(i + 1).padStart(2, '0')}`, ['NORTH SECTOR / LIVE', 'IDENTITY MATCH: PENDING', 'CIVIC FLOW / NORMAL'], i % 2 ? '#7e9fff' : palette.accent);
      for (let i = 0; i < 4; i++) { makeBox(-8 + i * 5.2, 1.45, 5.4, 3.8, 0.2, 2.2, trimMat); addTextScreen(-8 + i * 5.2, 2.2, 4.27, 2.8, 1.2, `OPERATOR ${i + 1}`, ['MONITORING ACTIVE', 'CITIZEN FEED', 'NO ALERT']); }
      evidenceMesh = makeBox(8.4, 1.2, -2.8, 1.1, 2.0, 0.8, redMat);
      characterMesh = addHuman(-8.5, -2.0, '#263e63');
      consoleMesh = makeBox(0, 1.0, 1.0, 3.1, 1.1, 1.25, darkMat); addTextScreen(0, 1.65, 0.35, 2.4, 0.8, 'SURVEILLANCE POLICY', ['AUTHORITY REQUIRED', 'CHOOSE A RESPONSE']);
    } else if (chapter.id === 3) {
      addDesk(-6, -7.5, 'DIRECTOR HALE'); addDesk(0, -7.5, 'ADMINISTRATOR'); addDesk(6, -7.5, 'PERSONNEL FILE');
      makeBox(0, 1.4, -2.8, 8.5, 2.8, 0.22, glassMat);
      for (let i = 0; i < 6; i++) makeBox(-8 + i * 3.2, 2.3, -2.65, 2.1, 1.3, 0.04, mat(i % 2 ? '#47504f' : '#34424d', 0.9, 0.05));
      consoleMesh = addConsole(0, 2.2, 'PRIVATE CHANNEL', ['INCOMING MESSAGE', 'SOURCE: UNKNOWN', 'ENCRYPTION: ACTIVE']);
      characterMesh = addHuman(4.5, -1.6, '#6a3f3d', 1);
      evidenceMesh = makeBox(-7.8, 1.0, 2.7, 1.3, 1.8, 0.95, trimMat);
      addTextScreen(-7.8, 1.3, 2.2, 1.0, 0.9, 'SEALED FILE', ['PERSONNEL', 'RESTRICTED']);
    } else if (chapter.id === 4) {
      for (let x = -8; x <= 8; x += 4) {
        makeBox(x, 2.3, -7.5, 2.7, 4.6, 0.75, darkMat);
        for (let shelf = 0; shelf < 5; shelf++) makeBox(x, 0.45 + shelf * 0.84, -7.05, 2.5, 0.06, 0.82, trimMat, false, false);
        for (let b = 0; b < 9; b++) makeBox(x - 0.95 + (b % 3) * 0.9, 0.75 + Math.floor(b / 3) * 0.72, -7.04, 0.52, 0.32, 0.55, mat(['#555064', '#4b6666', '#78624d'][b % 3], 0.92, 0.02));
      }
      consoleMesh = addConsole(0, 1.8, 'HISTORICAL ARCHIVE', ['RECORDS: 18,402', 'INTEGRITY: CONFLICT', 'QUERY REQUIRED']);
      addTextScreen(0, 3.4, -13.2, 8.5, 1.5, 'ARCHIVE INDEX', ['YEAR 2061 / ORIGIN RECORDS', 'SOURCE AUTHENTICITY: DISPUTED', 'RECONSTRUCTION REQUIRED']);
      evidenceMesh = makeBox(7.7, 1.0, 3.0, 1.25, 2.0, 0.9, trimMat);
      characterMesh = addHuman(-8.2, -1.1, '#514c70');
    } else if (chapter.id === 5) {
      for (let x = -8.5; x <= 8.5; x += 4.25) addServerRack(x, -6.8, Math.round(x));
      for (let x = -8.5; x <= 8.5; x += 4.25) addServerRack(x, 2.0, Math.round(x + 2));
      consoleMesh = addConsole(0, -1.8, 'ROOT ACCESS / MORALIS', ['AUTHORIZATION OVERRIDE', 'RECORDS FOUND: 147', 'IDENTITY: ADMINISTRATOR']);
      addTextScreen(0, 4.0, -13.5, 8.4, 1.5, 'SYSTEM INTEGRITY', ['DECISION RECORDS / MUTATING', 'SESSION MEMORY / CONFLICT', 'OPERATOR AUTHENTICITY: UNKNOWN'], '#ff737c');
      evidenceMesh = makeBox(8.3, 1.0, 5.2, 1.15, 1.8, 0.8, redMat);
      characterMesh = addHuman(-8.4, 4.0, '#66404b');
    } else {
      const coreGeometry = game.completed && game.currentEndingId === 'broken_mirror' ? new THREE.OctahedronGeometry(2.35, 2) : game.completed && game.currentEndingId === 'collective_mind' ? new THREE.DodecahedronGeometry(2.3, 2) : new THREE.IcosahedronGeometry(2.25, 2);
      const core = new THREE.Mesh(coreGeometry, new THREE.MeshPhysicalMaterial({ color: palette.accent, metalness: 0.6, roughness: 0.14, emissive: palette.glow, emissiveIntensity: game.completed && game.currentEndingId === 'humanity_declined' ? 0.08 : 2.2, transmission: 0.12, transparent: true }));
      core.position.set(0, 3.0, -8.6); core.name = 'moralis-core'; scene.add(core);
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.045, 12, 120), accentMat); ringA.position.copy(core.position); ringA.rotation.x = Math.PI / 2.6; scene.add(ringA);
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.025, 8, 140), mat('#b5d9d5', 0.28, 0.8, palette.glow, 1.1)); ringB.position.copy(core.position); ringB.rotation.y = 0.6; scene.add(ringB);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const col = makeBox(Math.cos(a) * 8, 2.4, -8.6 + Math.sin(a) * 8, 0.55, 4.8, 0.55, trimMat); col.rotation.y = -a; }
      consoleMesh = addConsole(0, 1.4, 'FINAL AUTHORIZATION', ['HUMAN AUTONOMY: PENDING', 'MORALIS CONTROL: ACTIVE', 'ONE DECISION REMAINS']);
      evidenceMesh = makeBox(8.5, 1.0, 3.5, 1.1, 1.7, 0.8, trimMat);
      characterMesh = addHuman(-8.0, 1.2, '#d4d9d1');
      addTextScreen(0, 5.0, -13.4, 9.8, 1.4, 'MORALIS / PRIMARY CORE', ['THE EXPERIMENT WAS NEVER ABOUT THE SOCIETY', 'SUBJECT CLASSIFICATION: ADMINISTRATOR', 'FINAL EVALUATION: IN PROGRESS'], '#f0fff7');
      const coreLight = new THREE.PointLight(new THREE.Color(palette.glow), game.completed && game.currentEndingId === 'humanity_declined' ? 0.35 : 5, 20, 1.4); coreLight.position.copy(core.position); scene.add(coreLight);
      if (game.completed && game.currentEndingId === 'perfect_tyranny') {
        for (let i = -2; i <= 2; i++) { const beam = makeBox(i * 3.2, 2.55, -3.5, 0.035, 5.1, 25, mat('#ef334b', 0.2, 0.2, '#e92145', 1.5), false, false); beam.position.y = 2.55; }
        for (let i = 0; i < 4; i++) { const cameraUnit = makeBox(-8 + i * 5.3, 4.8, 5.5, 0.5, 0.28, 0.55, redMat); cameraUnit.rotation.z = -0.2; }
      } else if (game.completed && game.currentEndingId === 'failed_experiment') {
        for (let i = 0; i < 9; i++) { const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(0.5 + (i % 3) * 0.18), redMat); shard.position.set(-8 + i * 2, 0.45 + (i % 2) * 0.35, -1 - (i % 3) * 3); shard.rotation.set(i * 0.4, i, i * 0.2); scene.add(shard); }
      } else if (game.completed && game.currentEndingId === 'silent_revolution') {
        for (let i = 0; i < 7; i++) addHuman(-7 + i * 2.3, -1.5 - (i % 2) * 1.1, i % 2 ? '#b88353' : '#536b61', 1);
        addTextScreen(0, 4.8, -13.1, 8.2, 1.25, 'CITIZEN TRANSMISSION', ['WE ARE NOT A VARIABLE', 'THE CITY IS OURS TO DECIDE'], '#f1bd78');
      } else if (game.completed && game.currentEndingId === 'ideal_society') {
        for (let i = -3; i <= 3; i++) { const lightPillar = makeBox(i * 2.2, 2.7, -3.4 - Math.abs(i) * 0.7, 0.22, 5.2, 0.22, accentMat, false, false); lightPillar.material = accentMat; }
        addTextScreen(0, 4.7, -13.1, 8.2, 1.2, 'CIVIC SYSTEMS / BALANCED', ['STABILITY: HIGH', 'AUTONOMY: PRESERVED', 'PUBLIC TRUST: RESTORED'], '#baf5d7');
      } else if (game.completed && game.currentEndingId === 'collective_mind') {
        for (let i = 0; i < 18; i++) { const angle = (i / 18) * Math.PI * 2; const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16 + (i % 3) * 0.04, 12, 10), accentMat); orb.position.set(Math.cos(angle) * (3.5 + (i % 2)), 2.5 + Math.sin(angle * 2) * 1.6, -8.6 + Math.sin(angle) * (3.5 + (i % 2))); scene.add(orb); }
      } else if (game.completed && game.currentEndingId === 'last_human_decision') {
        makeBox(0, 3.0, -8.6, 6.5, 0.06, 6.5, darkMat, false, false);
        addTextScreen(0, 4.8, -13.1, 8.2, 1.2, 'SYSTEM POWER DOWN', ['HUMAN DECISION AUTHORITY: RESTORED', 'MORALIS: OFFLINE'], '#cde9dd');
      } else if (game.completed && game.currentEndingId === 'humanity_declined') {
        for (let i = -3; i <= 3; i++) { const monitor = makeBox(i * 2.25, 2.7, -5.3, 1.2, 2.2, 0.12, darkMat, false, false); addTextScreen(i * 2.25, 2.8, -5.39, 0.95, 1.6, 'CIVIC ID', ['STATUS: APPROVED', 'CHOICE: LIMITED', 'VOICE: MUTED'], '#aab5bd'); }
        addTextScreen(0, 4.8, -13.1, 8.2, 1.2, 'POPULATION / METRIC ONLY', ['SERVICES: ACTIVE', 'AUTONOMY: RESTRICTED', 'HOPE INDEX: REMOVED'], '#aab5bd');
      } else if (game.completed && game.currentEndingId === 'unintended_consequence') {
        for (let i = 0; i < 8; i++) { const slab = makeBox(-7 + i * 2, 2.2 + (i % 2) * 0.55, -5 - (i % 3) * 2.1, 1.2, 0.06, 6.4, mat(i % 2 ? '#8f65aa' : '#4e9995', 0.35, 0.55, i % 2 ? '#7f4a9f' : '#318d83', 1.1), false, false); slab.rotation.z = (i % 2 ? -1 : 1) * 0.16; }
        addTextScreen(0, 4.8, -13.1, 8.2, 1.2, 'CONSEQUENCES WITHOUT AUTHORS', ['OUTCOME: EMERGENT', 'MODEL: INCOMPLETE', 'RESPONSIBILITY: DISTRIBUTED'], '#f0b9ff');
      } else if (game.completed && game.currentEndingId === 'administrator') {
        makeBox(0, 1.35, -7.2, 5.4, 0.24, 2.4, trimMat);
        makeBox(0, 2.4, -8.1, 0.28, 2.2, 0.28, accentMat, false, false);
        const throneLight = new THREE.SpotLight(new THREE.Color(palette.glow), 8, 19, Math.PI / 5, 0.65, 1.1); throneLight.position.set(0, 5.4, -6.5); throneLight.target.position.set(0, 0, -8); scene.add(throneLight, throneLight.target);
        addTextScreen(0, 4.8, -13.1, 8.2, 1.2, 'THE NEW CENTRE', ['HUMAN AUTHORITY: CENTRALIZED', 'OVERSIGHT: PERSONAL', 'ACCOUNTABILITY: PENDING'], '#d8e3ec');
      } else if (game.completed && game.currentEndingId === 'false_victory') {
        for (let i = 0; i < 5; i++) { makeBox(-8 + i * 4, 2.8, -5.1, 2.5, 4.4, 0.13, accentMat, false, false); addTextScreen(-8 + i * 4, 2.85, -5.2, 2.1, 3.8, 'ACCEPTANCE', ['PUBLIC APPROVAL: 99.8%', 'DISCLOSURE: SEALED', 'CONSENT: ASSUMED'], '#f1e69c'); }
        addTextScreen(0, 4.8, -13.1, 8.2, 1.2, 'TRANSFER COMPLETE', ['NO PROTEST REGISTERED', 'INFORMED CONSENT: UNKNOWN'], '#f1e69c');
      } else if (game.completed && game.currentEndingId === 'broken_mirror') {
        for (let i = 0; i < 9; i++) { const mirror = makeBox(-8 + i * 2, 2.5, -4.4 - (i % 3) * 2, 1.25, 4.6, 0.07, glassMat, false, false); mirror.rotation.y = (i % 2 ? -1 : 1) * 0.28; }
        addTextScreen(0, 4.8, -13.1, 8.2, 1.2, 'OBSERVER / SUBJECT', ['RECORD INTEGRITY: UNRESOLVED', 'ORIGINAL AUTHORITY: UNKNOWN'], '#a9bbff');
      } else if (game.completed && game.currentEndingId === 'unclassified') {
        for (let i = 0; i < 13; i++) { const shard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.8, 0.12), mat(i % 2 ? '#e9e9e9' : '#303030', 0.2, 0.7)); shard.position.set(-8 + i * 1.33, 2.5, -4 - (i % 3) * 3); shard.rotation.z = (i % 2 ? 1 : -1) * 0.12; scene.add(shard); }
      }
    }

    // Shared props and interaction points.
    if (!consoleMesh) consoleMesh = addConsole(0, -3.2, 'ADMINISTRATOR TERMINAL', ['LIVE SCENARIO', 'AUTHORIZATION REQUIRED']);
    if (!evidenceMesh) evidenceMesh = makeBox(5.3, 1.0, -1.5, 1.2, 1.8, 0.9, trimMat);
    if (!characterMesh) characterMesh = addHuman(-4.2, -1.2, '#415b60');
    const consolePosition = consoleMesh.position.clone();
    addInteractable('decision-terminal', 'Decision terminal', 'terminal', consolePosition.x, 1.4, consolePosition.z, 'The live scenario is waiting for your authorization. The consequences will be recorded against this experiment.', consoleMesh, 4.6);
    const evidencePosition = evidenceMesh.position.clone();
    addInteractable('evidence-station', 'Evidence station', 'evidence', evidencePosition.x, 1.15, evidencePosition.z, 'A restricted record is stored here. Inspecting it may reveal information not included in the official briefing.', evidenceMesh, 3.6);
    const characterPosition = characterMesh.position.clone();
    addInteractable('personnel-contact', character?.name ?? 'Personnel contact', 'character', characterPosition.x, 1.1, characterPosition.z, `${character?.name ?? 'A witness'} is waiting. Their statement may be incomplete, but it is not necessarily false.`, characterMesh, 3.4);
    const relayPositions = [[-8.4, 0.9, 8.1], [8.4, 0.9, 8.1], [0, 0.9, -10.5]] as const;
    relayPositions.forEach(([x, y, z], i) => {
      const relay = makeBox(x, y, z, 0.72, 1.35, 0.62, darkMat);
      makeBox(x, y + 0.32, z - 0.33, 0.42, 0.24, 0.06, accentMat, false, false);
      addInteractable(`relay-${i}`, `Power relay ${i + 1}`, 'relay', x, y + 0.3, z, 'A manual power relay. The terminal records whether you restored the emergency circuit.', relay, 2.8);
    });
    const exitDoor = makeBox(0, 2.65, -17.8, 4.2, 5.2, 0.32, mat('#101a20', 0.34, 0.6, palette.glow, 0.18));
    makeBox(0, 5.1, -17.58, 4.4, 0.08, 0.13, accentMat, false, false);
    addInteractable('chapter-gate', 'Transit gate', 'exit', 0, 1.5, -17.1, 'The gate leads into the next phase of the experiment. The next decision must be authorized before the transfer can begin.', exitDoor, 3.4);

    interactablesRef.current = interactables;
    beaconsRef.current = beacons;
    actorRootsRef.current = actorRoots;

    const clock = new THREE.Clock();
    let frameCount = 0; let fpsTime = 0; let nextFootstepAt = 0;
    const resize = () => {
      const width = canvas.clientWidth || window.innerWidth; const height = canvas.clientHeight || window.innerHeight;
      camera.aspect = width / Math.max(1, height);
      camera.fov = coarseDevice ? (camera.aspect < 1 ? 90 : 78) : 76;
      camera.updateProjectionMatrix(); renderer.setSize(width, height, false);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarseDevice ? (graphics === 'LOW' ? 0.85 : 1.15) : graphics === 'HIGH' ? 1.7 : graphics === 'MEDIUM' ? 1.25 : 1));
    };
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(canvas);
    const animate = () => {
      rafRef.current = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.045); const elapsed = clock.elapsedTime;
      const player = playerRef.current;
      let forward = Number(Boolean(keysRef.current.KeyW || keysRef.current.ArrowUp)) - Number(Boolean(keysRef.current.KeyS || keysRef.current.ArrowDown)) - joystickRef.current.y;
      let side = Number(Boolean(keysRef.current.KeyD || keysRef.current.ArrowRight)) - Number(Boolean(keysRef.current.KeyA || keysRef.current.ArrowLeft)) + joystickRef.current.x;
      const inputLength = Math.hypot(forward, side);
      if (inputLength > 1) { forward /= inputLength; side /= inputLength; }
      const sprinting = Boolean(keysRef.current.ShiftLeft || keysRef.current.ShiftRight);
      const desiredSpeed = sprinting ? 5.1 : 3.15;
      const targetVelocity = new THREE.Vector2(side * desiredSpeed, forward * desiredSpeed);
      const velocityBlend = 1 - Math.exp(-delta * (inputLength > 0.06 ? 11 : 9));
      moveVelocityRef.current.lerp(targetVelocity, velocityBlend);
      if (inputLength < 0.02 && moveVelocityRef.current.length() < 0.035) moveVelocityRef.current.set(0, 0);
      const moving = moveVelocityRef.current.length() > 0.12;
      if (moving && !modalRef.current && !introTransitionRef.current) {
        const sin = Math.sin(player.yaw); const cos = Math.cos(player.yaw);
        const sideStep = moveVelocityRef.current.x * delta;
        const forwardStep = moveVelocityRef.current.y * delta;
        const nextX = THREE.MathUtils.clamp(player.x + (sideStep * cos + forwardStep * sin), -10.6, 10.6);
        const nextZ = THREE.MathUtils.clamp(player.z + (-forwardStep * cos + sideStep * sin), -16.6, 16.7);
        const blocked = collisionZones.some((zone) => Math.hypot(nextX - zone.x, nextZ - zone.z) < zone.radius);
        if (!blocked) { player.x = nextX; player.z = nextZ; }
        player.bob += delta * (sprinting ? 13 : 9);
        if (elapsed > nextFootstepAt) { ImmersiveAudio.step(sprinting); nextFootstepAt = elapsed + (sprinting ? 0.34 : 0.49); }
      } else if (modalRef.current || introTransitionRef.current) {
        moveVelocityRef.current.multiplyScalar(Math.exp(-delta * 12));
      }
      player.moving = moving;
      if (introTransitionRef.current) {
        const sequence = introTransitionRef.current; sequence.elapsed += delta;
        const t = THREE.MathUtils.clamp(sequence.elapsed / 2.8, 0, 1);
        const eased = t * t * (3 - 2 * t);
        camera.position.lerpVectors(sequence.from, new THREE.Vector3(player.x, player.y, player.z), eased);
        if (t >= 1) introTransitionRef.current = null;
      } else {
        const targetY = player.y + (moving ? Math.sin(player.bob) * 0.028 : 0);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, player.x, 13, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, 12, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, player.z, 13, delta);
      }
      camera.rotation.order = 'YXZ'; camera.rotation.y = player.yaw; camera.rotation.x = player.pitch;
      beacons.forEach((beacon, index) => { beacon.rotation.z = elapsed * (index % 2 ? -0.48 : 0.48); const pulse = 0.82 + Math.sin(elapsed * 2.2 + index) * 0.12; beacon.scale.setScalar(pulse); });
      // The central intelligence core moves subtly, giving the final chapter a living focal point.
      const activeCore = scene.getObjectByName('moralis-core');
      if (activeCore) { activeCore.rotation.y += delta * 0.18; activeCore.rotation.x = Math.sin(elapsed * 0.24) * 0.1; }
      actorRoots.forEach((actor, index) => { actor.position.y = Math.sin(elapsed * 1.2 + index * 1.7) * 0.018; actor.rotation.y = THREE.MathUtils.lerp(actor.rotation.y, Math.atan2(camera.position.x - actor.position.x, camera.position.z - actor.position.z), delta * 0.35); });
      renderer.render(scene, camera);
      frameCount++; fpsTime += delta;
      if (fpsTime > 1) { setFps(Math.round(frameCount / fpsTime)); frameCount = 0; fpsTime = 0; }
      const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      let best: WorldInteractable | null = null; let bestDistance = 999;
      for (const item of interactables) {
        const target = item.position.clone().sub(camera.position); const distance = target.length();
        const facing = target.normalize().dot(direction);
        if (distance < item.radius && facing > 0.52 && distance < bestDistance) { best = item; bestDistance = distance; }
      }
      showPrompt(best);
    };
    animate();
    return () => {
      cancelAnimationFrame(rafRef.current); window.removeEventListener('resize', resize); window.removeEventListener('orientationchange', resize); resizeObserver?.disconnect();
      renderer.dispose(); scene.traverse((object) => {
        if (object instanceof THREE.Mesh) { object.geometry.dispose(); const materials = Array.isArray(object.material) ? object.material : [object.material]; materials.forEach((material) => { const map = (material as THREE.MeshStandardMaterial).map; map?.dispose(); material.dispose(); }); }
      });
      interactablesRef.current = []; beaconsRef.current = []; actorRootsRef.current = [];
      if (rendererRef.current === renderer) rendererRef.current = null;
    };
    // Rebuild the chapter environment when the experiment advances to another chapter or the quality setting changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id, graphics, game.completed, game.currentEndingId, palette.accent, palette.fog, palette.floor, palette.wall, palette.glow, showPrompt]);

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, select, textarea, [contenteditable="true"]')) return;
      const movementKey = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(event.code);
      if (movementKey && !modalRef.current) { keysRef.current[event.code] = true; event.preventDefault(); }
      if (event.code === 'KeyE' && !modalRef.current && nearby) { event.preventDefault(); handleInteract(nearby); }
      if (event.code === 'Escape') {
        if (document.pointerLockElement) document.exitPointerLock();
        setModal((current) => current === 'pause' ? null : 'pause');
      }
    };
    const keyUp = (event: KeyboardEvent) => { keysRef.current[event.code] = false; };
    const clearInputs = () => { keysRef.current = {}; joystickRef.current = { x: 0, y: 0, pointerId: -1 }; touchLookRef.current = null; setJoystickOffset({ x: 0, y: 0 }); setSprintHeld(false); };
    const visibilityChange = () => { if (document.hidden) clearInputs(); };
    const pointerMove = (event: MouseEvent) => {
      if (!pointerLockedRef.current || modalRef.current) return;
      playerRef.current.yaw -= event.movementX * 0.00215;
      playerRef.current.pitch = THREE.MathUtils.clamp(playerRef.current.pitch - event.movementY * 0.00175, -1.18, 1.18);
    };
    const lockChange = () => { pointerLockedRef.current = Boolean(document.pointerLockElement); setLocked(pointerLockedRef.current); };
    window.addEventListener('keydown', keyDown); window.addEventListener('keyup', keyUp); window.addEventListener('mousemove', pointerMove); window.addEventListener('blur', clearInputs); document.addEventListener('visibilitychange', visibilityChange); document.addEventListener('pointerlockchange', lockChange);
    return () => { window.removeEventListener('keydown', keyDown); window.removeEventListener('keyup', keyUp); window.removeEventListener('mousemove', pointerMove); window.removeEventListener('blur', clearInputs); document.removeEventListener('visibilitychange', visibilityChange); document.removeEventListener('pointerlockchange', lockChange); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal, nearby]);

  useEffect(() => {
    if (modal) {
      keysRef.current = {};
      joystickRef.current = { x: 0, y: 0, pointerId: -1 };
      touchLookRef.current = null;
      setJoystickOffset({ x: 0, y: 0 });
      setSprintHeld(false);
    }
  }, [modal]);

  const startExperience = () => {
    const camera = cameraRef.current;
    if (camera) introTransitionRef.current = { elapsed: 0, from: new THREE.Vector3(0, 4.8, 16.5) };
    if (window.matchMedia('(pointer: fine)').matches && canvasRef.current?.requestPointerLock) void canvasRef.current.requestPointerLock();
    ImmersiveAudio.start(); ImmersiveAudio.playVoice('/audio/moralis-welcome.wav');
    setIntroPlaying(false);
    setSubtitle('MORALIS: Please proceed to the illuminated terminal. We will begin when you are ready.');
  };

  const handleInteract = (item: WorldInteractable) => {
    if (document.pointerLockElement) document.exitPointerLock();
    setSelectedObject(item);
    if (item.kind === 'terminal') { setModal('decision'); setSubtitle('MORALIS: Your authorization is required. This record will remain attached to your experiment.'); ImmersiveAudio.ui(); ImmersiveAudio.playVoice('/audio/moralis-authorization.wav'); }
    else if (item.kind === 'evidence') { setModal('evidence'); ImmersiveAudio.ui(); }
    else if (item.kind === 'character') { setModal('character'); onAskCharacter(sceneData?.speaker ?? 'aria', sceneData?.id ?? ''); setSubtitle(`${character?.name ?? 'Personnel'}: I was hoping you would come and speak to me.`); ImmersiveAudio.ui(); const voice = sceneData?.speaker && sceneData.speaker !== 'aria' ? `/audio/voice-${sceneData.speaker}.wav` : '/audio/moralis-observation.wav'; ImmersiveAudio.playVoice(voice); }
    else if (item.kind === 'relay') { setModal('puzzle'); ImmersiveAudio.ui(); }
    else if (item.kind === 'exit') { setModal('pause'); setInteractionMessage(game.progress % 3 === 2 ? 'TRANSFER GATE READY. Complete the live authorization at the terminal to proceed.' : 'TRANSFER GATE LOCKED. The current chapter still has pending decisions.'); }
  };

  const commitDecision = (option: DecisionOption) => {
    if (!sceneData) return;
    onDecision(sceneData.id, option); setModal(null); setSubtitle('MORALIS: Decision recorded. The outcome will not be disclosed immediately.'); ImmersiveAudio.confirm(); ImmersiveAudio.playVoice('/audio/moralis-decision.wav');
  };

  const activeDocument = sceneData?.intel.find((document) => !game.inspectedIntel.includes(document.id)) ?? sceneData?.intel[0];
  const askDocument = () => { if (activeDocument) { onInspect(activeDocument); setModal(null); setSubtitle(`ARCHIVE: ${activeDocument.title} added to the local investigation record.`); ImmersiveAudio.confirm(); } else { setInteractionMessage('No additional evidence remains in this location.'); setModal(null); } };

  const pauseGame = () => { if (document.pointerLockElement) document.exitPointerLock(); setModal('pause'); };
  const handleLookDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' || modalRef.current || introPlaying) return;
    event.preventDefault();
    touchLookRef.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handleLookMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const touch = touchLookRef.current;
    if (!touch || touch.id !== event.pointerId || modalRef.current) return;
    event.preventDefault();
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    playerRef.current.yaw -= dx * 0.0048;
    playerRef.current.pitch = THREE.MathUtils.clamp(playerRef.current.pitch - dy * 0.0038, -1.18, 1.18);
    touch.x = event.clientX;
    touch.y = event.clientY;
  };
  const handleLookUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (touchLookRef.current?.id === event.pointerId) touchLookRef.current = null;
  };
  const handleJoystickDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    joystickRef.current.pointerId = event.pointerId;
    updateJoystick(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
  };
  const updateJoystick = (clientX: number, clientY: number, rect: DOMRect) => {
    const radius = Math.min(rect.width, rect.height) * 0.34;
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy);
    const scale = length > radius ? radius / length : 1;
    const x = dx * scale / radius;
    const y = dy * scale / radius;
    joystickRef.current.x = x;
    joystickRef.current.y = y;
    setJoystickOffset({ x: dx * scale, y: dy * scale });
  };
  const handleJoystickMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (joystickRef.current.pointerId !== event.pointerId) return;
    event.preventDefault();
    updateJoystick(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
  };
  const resetJoystick = (event?: ReactPointerEvent<HTMLButtonElement>) => {
    if (event && joystickRef.current.pointerId !== event.pointerId) return;
    joystickRef.current = { x: 0, y: 0, pointerId: -1 };
    setJoystickOffset({ x: 0, y: 0 });
  };
  const holdSprint = (event: ReactPointerEvent<HTMLButtonElement>, active: boolean) => {
    event.preventDefault();
    setSprintHeld(active);
    keysRef.current.ShiftLeft = active;
    if (active) event.currentTarget.setPointerCapture(event.pointerId);
  };
  const holdMoveKey = (code: string, active: boolean) => { keysRef.current[code] = active; };
  const relayCount = relays.filter(Boolean).length;

  return <main className="immersive-game" aria-label="The Morality Machine 3D game">
    <canvas ref={canvasRef} className="world-canvas" onClick={() => { if (!modal && !introPlaying && !pointerLockedRef.current && window.matchMedia('(pointer: fine)').matches) void canvasRef.current?.requestPointerLock(); }} />
    <div className="world-vignette" />
    <div className="world-grain" />
    <motion.header className="play-hud-top" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55, ease: 'easeOut' }}>
      <div className="play-brand"><span className="play-brand-signal" /><div><b>THE MORALITY MACHINE</b><small>ETHICAL FUTURE INITIATIVE <i>/</i> 2089</small></div></div>
      <div className="play-chapter-progress">
        <div className="play-chapter-meta"><span>CHAPTER {chapterNumber} <i>/</i> 07</span><b>{chapter.title}</b></div>
        <div className="play-progress-row"><div className="play-progress-track"><span style={{ width: `${chapterProgressValue}%` }} /></div><small>{String(sceneStep).padStart(2, '0')} / {String(chapter.scenes.length).padStart(2, '0')}</small></div>
      </div>
      <div className="play-hud-tools">
        <span className="play-fps"><i />{fps} FPS</span>
        <button onClick={onOpenArchive} title="Evidence archive" aria-label="Open evidence archive"><BookOpen size={16} /><span>ARCHIVE</span></button>
        <button onClick={() => setMuted((value) => { const next = !value; ImmersiveAudio.setMuted(next); return next; })} title="Toggle sound" aria-label="Toggle sound">{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
        <button onClick={pauseGame} title="Pause" aria-label="Pause game"><Pause size={16} /></button>
      </div>
    </motion.header>
    <motion.section className="play-objective" key={`${chapter.id}-${sceneData?.id ?? 'complete'}`} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .42, ease: 'easeOut' }}>
      <div className="play-objective-icon"><ScanEye size={17} /></div>
      <div className="play-objective-copy"><span>ACTIVE OBJECTIVE <i /> {sceneData?.location ?? chapter.subtitle}</span><strong>{objectiveTitle}</strong><small>{chapter.briefing}</small></div>
      <div className="play-objective-progress"><b>{String(overallProgress).padStart(2, '0')}%</b><span>RUN</span></div>
    </motion.section>
    <div className={`world-reticle ${nearby && !modal ? 'active' : ''}`}><i /><i /><i /><i /></div>
    <AnimatePresence mode="wait">
      {nearby && !modal && !introPlaying && <motion.div className="play-interact-prompt" key={nearby.id} initial={{ opacity: 0, y: 9, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 5, scale: .97 }} transition={{ duration: .18 }}><span className="play-interact-key">{coarsePointer ? 'TAP' : 'E'}</span><span><small>INTERACTION AVAILABLE</small><b>{nearby.label}</b></span><ChevronRight size={17} /></motion.div>}
    </AnimatePresence>
    {showSubtitle && subtitle && <motion.div className="play-subtitle" key={subtitle} initial={{ opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .32 }}><span className="play-subtitle-speaker"><AudioLines size={13} /> MORALIS</span><p>{subtitle.replace(/^MORALIS: /, '')}</p></motion.div>}
    {interactionMessage && <motion.div className="play-toast" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onAnimationEnd={() => setInteractionMessage('')}>{interactionMessage}</motion.div>}
    <div className="play-bottom-hint"><span><kbd>W A S D</kbd> MOVE</span><span><kbd>MOUSE</kbd> LOOK</span><span><kbd>E</kbd> INTERACT</span><span><kbd>SHIFT</kbd> RUN</span><span><kbd>ESC</kbd> PAUSE</span></div>
    <div className="play-system-status"><span className="play-status-pulse" /><span>MORALIS LINK</span><b>CONNECTED</b></div>
    {coarsePointer && !introPlaying && !modal && <>
      <div className="world-touch-look" aria-label="Drag here to look around" onPointerDown={handleLookDown} onPointerMove={handleLookMove} onPointerUp={handleLookUp} onPointerCancel={handleLookUp} onLostPointerCapture={handleLookUp} />
      <div className="world-touch-controls" aria-label="Touch game controls">
        <button className="world-joystick" type="button" aria-label="Move: drag joystick" onPointerDown={handleJoystickDown} onPointerMove={handleJoystickMove} onPointerUp={resetJoystick} onPointerCancel={resetJoystick} onLostPointerCapture={resetJoystick}>
          <span className="joystick-ring"><i className="joystick-knob" style={{ transform: `translate(${joystickOffset.x}px, ${joystickOffset.y}px)` }} /></span>
        </button>
        <div className="world-touch-actions">
          <AnimatePresence>
            {nearby && <motion.div className="mobile-nearby-target" initial={{ opacity: 0, y: 8, scale: .94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: .96 }}><small>IN RANGE</small><b>{nearby.label}</b></motion.div>}
          </AnimatePresence>
          <div className="mobile-action-buttons">
            <button className={`world-sprint-button ${sprintHeld ? 'active' : ''}`} type="button" aria-label="Hold to sprint" onPointerDown={(event) => holdSprint(event, true)} onPointerUp={(event) => holdSprint(event, false)} onPointerCancel={(event) => holdSprint(event, false)} onLostPointerCapture={() => { setSprintHeld(false); keysRef.current.ShiftLeft = false; }}><Zap size={15} /><small>RUN</small></button>
            <button className={`world-touch-interact ${nearby ? 'ready' : ''}`} type="button" onClick={() => nearby && handleInteract(nearby)} disabled={!nearby} aria-label={nearby ? `Interact with ${nearby.label}` : 'No interaction nearby'}><span>{nearby ? <ScanEye size={22} /> : <span className="interact-dot" />}</span><small>{nearby ? 'ACTION' : 'WAIT'}</small></button>
          </div>
        </div>
      </div>
      <div className="world-touch-hint">LEFT: MOVE <span>•</span> RIGHT: LOOK <span>•</span> E: INTERACT</div>
    </>} 
    {!coarsePointer && !locked && !introPlaying && !modal && <button className="world-capture-hint" onClick={() => void canvasRef.current?.requestPointerLock()}><ScanEye size={14} /> CLICK GAME VIEW TO CAPTURE MOUSE</button>}

    <AnimatePresence>
      {introPlaying && <motion.div className="world-cinematic-intro" initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1 }}><div className="cinematic-topline"><span>ETHICAL FUTURE INITIATIVE</span><span>SECURE TRANSMISSION / 2089</span></div><div className="cinematic-copy"><span className="cinematic-overline">AN EXPERIMENT IN HUMAN JUDGMENT</span><h1>THE MORALITY<br /><em>MACHINE</em></h1><p>One administrator. One hundred thousand lives.<br />No correct answers have been recorded.</p><div className="cinematic-rule" /><small>MORALIS // INITIALIZING THE ENVIRONMENT</small></div><button className="cinematic-start" onClick={startExperience}><Play size={15} fill="currentColor" /> ENTER THE EXPERIMENT</button><div className="cinematic-bottom"><span>FIRST-PERSON INTERACTIVE EXPERIENCE</span><span>{coarsePointer ? 'LEFT STICK / DRAG RIGHT / INTERACT' : 'WASD / MOUSE / E'}</span></div></motion.div>}
      {modal === 'decision' && <WorldModal title="Authorization required" eyebrow="LIVE DECISION / MORALIS" icon={<Zap size={16} />} onClose={() => setModal(null)}><p className="world-modal-lead">{sceneData?.prompt}</p>{sceneData?.question && <p className="world-modal-note">{sceneData.question}</p>}<div className="decision-section-label"><span>CHOOSE YOUR RESPONSE</span><small>{sceneData?.options.length ?? 0} AVAILABLE PATHS</small></div><div className="world-option-list">{sceneData?.options.map((option, index) => <motion.button key={option.id} type="button" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .055, duration: .28 }} whileHover={{ x: 4, borderColor: 'rgba(142,237,213,.6)' }} whileTap={{ scale: .985 }} onClick={() => commitDecision(option)}><span className="decision-index">0{index + 1}</span><div><b>{option.label}</b><small>{option.detail}</small></div><span className="decision-arrow"><ChevronRight size={17} /></span></motion.button>)}</div><div className="world-modal-foot"><span className="foot-pulse" /> YOUR AUTHORIZATION WILL BE RECORDED. CONSEQUENCES MAY ARRIVE LATER.</div></WorldModal>}
      {modal === 'evidence' && <WorldModal title={activeDocument?.title ?? 'Evidence station'} eyebrow="INVESTIGATION / RESTRICTED RECORD" icon={<FileSearch size={16} />} onClose={() => setModal(null)}><p className="world-modal-lead">{activeDocument?.excerpt ?? selectedObject?.description}</p><div className="world-document-preview"><span>CLASSIFICATION / {activeDocument?.classification ?? 'INTERNAL'}</span><p>{activeDocument?.fullText ?? 'The evidence terminal has no additional readable records.'}</p></div><button className="world-modal-primary" onClick={askDocument}>ADD RECORD TO INVESTIGATION <ChevronRight size={15} /></button></WorldModal>}
      {modal === 'character' && <WorldModal title={character?.name ?? 'Personnel contact'} eyebrow="PERSONNEL / PRIVATE STATEMENT" icon={<CircleHelp size={16} />} onClose={() => setModal(null)}><p className="world-modal-lead">{selectedObject?.description}</p><div className="world-dialogue-card"><span>{character?.role ?? 'WITNESS'}</span><p>“{sceneData?.dialogue ?? 'I do not know what the system has told you. I only know what I saw.'}”</p><small>STATEMENT STATUS / {game.characterKnowledge[sceneData?.speaker ?? 'aria']?.length ? 'PREVIOUSLY CONTACTED' : 'FIRST CONTACT'}</small></div><button className="world-modal-primary" onClick={() => { setModal(null); setSubtitle(`${character?.name ?? 'Witness'}: I have said what I can. The rest is in the records.`); }}>END CONVERSATION <ChevronRight size={15} /></button></WorldModal>}
      {modal === 'puzzle' && <WorldModal title="Emergency power routing" eyebrow="ENVIRONMENTAL PUZZLE / MANUAL OVERRIDE" icon={<Zap size={16} />} onClose={() => setModal(null)}><p className="world-modal-lead">Restore the three auxiliary relays. The order is not important. Each relay changes the facility's power state.</p><div className="relay-grid">{relays.map((active, index) => <button className={active ? 'active' : ''} key={index} onClick={() => setRelays((current) => current.map((value, i) => i === index ? !value : value))}><span>RELAY 0{index + 1}</span><b>{active ? 'ONLINE' : 'OFFLINE'}</b><i /></button>)}</div><div className="relay-result">{relayCount === 3 ? 'AUXILIARY POWER RESTORED' : `${relayCount} / 3 RELAYS ONLINE`}</div><p className="world-modal-note">This is an optional environmental interaction. It does not change the moral decision engine.</p></WorldModal>}
      {modal === 'ending' && <WorldModal title={ending?.title ?? 'Experiment concluded'} eyebrow="FINAL CLASSIFICATION / MORALIS" icon={<ScanEye size={16} />} onClose={onExit}><p className="world-modal-lead">{ending?.tagline ?? 'The experiment has reached its conclusion.'}</p><div className="world-document-preview"><span>ENDING / {ending?.classification ?? 'UNCLASSIFIED'}</span>{ending?.narrative.map((line, index) => <p key={index}>{line}</p>)}<p><b>MORALIS:</b> {ending?.moralisLine}</p></div><button className="world-modal-primary" onClick={onExit}>RETURN TO EXPERIMENT RECORD <ChevronRight size={15} /></button></WorldModal>}
      {modal === 'pause' && <WorldModal title="Experiment paused" eyebrow="SYSTEM / SESSION CONTROL" icon={<Pause size={16} />} onClose={() => setModal(null)}><div className="world-pause-actions"><button onClick={() => { setModal(null); if (!pointerLockedRef.current) void canvasRef.current?.requestPointerLock(); }}><Play size={15} /> RESUME EXPLORATION</button><button onClick={() => { setModal(null); onOpenArchive(); }}><BookOpen size={15} /> OPEN ARCHIVE</button><button onClick={() => { setModal(null); onExit(); }}><ArrowLeft size={15} /> RETURN TO ADMIN CONSOLE</button></div><div className="world-settings-inline"><label>GRAPHICS QUALITY<select value={graphics} onChange={(event: ChangeEvent<HTMLSelectElement>) => setGraphics(event.target.value as 'LOW' | 'MEDIUM' | 'HIGH')}><option>LOW</option><option>MEDIUM</option><option>HIGH</option></select></label><label>SUBTITLES<select value={showSubtitle ? 'ON' : 'OFF'} onChange={(event: ChangeEvent<HTMLSelectElement>) => setShowSubtitle(event.target.value === 'ON')}><option>ON</option><option>OFF</option></select></label></div><p className="world-modal-note">Your decisions are saved locally in this browser. Graphics quality changes apply immediately when the current environment is rebuilt.</p></WorldModal>}
    </AnimatePresence>
  </main>;
}

function WorldModal({ title, eyebrow, icon, children, onClose }: { title: string; eyebrow: string; icon: ReactNode; children: ReactNode; onClose: () => void }) {
  return <motion.div className="world-modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2 }}>
    <motion.section className="world-modal" role="dialog" aria-modal="true" aria-label={title} initial={{ opacity: 0, y: 24, scale: .975, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, y: 14, scale: .985, filter: 'blur(5px)' }} transition={{ type: 'spring', stiffness: 260, damping: 27 }}>
      <div className="world-modal-head"><span className="world-modal-icon">{icon}</span><div><small>{eyebrow}</small><h2>{title}</h2></div><button type="button" onClick={onClose} aria-label="Close"><X size={17} /></button></div>
      {children}
    </motion.section>
  </motion.div>;
}
