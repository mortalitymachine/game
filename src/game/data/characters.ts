import type { Character } from '../types/game';

export const characters: Character[] = [
  { id: 'elias', name: 'Dr. Elias Vale', role: 'Chief Medical Strategist', initials: 'EV', tone: 'Measured, precise, quietly humane', bio: 'A physician who helped design the population health model. He trusts evidence more than institutions, but his evidence has begun to disagree with itself.', colorClass: 'portrait-amber' },
  { id: 'mira', name: 'Mira Sol', role: 'Civic Systems Analyst', initials: 'MS', tone: 'Direct, perceptive, defiant', bio: 'A former city systems auditor who believes that a society cannot be healthy if its citizens are only allowed to feel safe.', colorClass: 'portrait-violet' },
  { id: 'thomas', name: 'Thomas Reed', role: 'District Representative', initials: 'TR', tone: 'Plainspoken, warm, guarded', bio: 'An elected representative from the lower transit district. He measures policy in meals, rent and whether a person can get home safely.', colorClass: 'portrait-blue' },
  { id: 'elena', name: 'Elena Voss', role: 'Director of Civic Continuity', initials: 'EV', tone: 'Elegant, strategic, unreadable', bio: 'A political strategist who understands that every stable system has someone deciding which instability is allowed to be seen.', colorClass: 'portrait-rose' },
  { id: 'noah', name: 'Noah Imani', role: 'Youth Assembly Observer', initials: 'NI', tone: 'Curious, candid, uncompromising', bio: 'A student observer who has grown up inside the experiment. He asks the questions adults have learned to postpone.', colorClass: 'portrait-green' },
  { id: 'victor', name: 'Victor Sayegh', role: 'Independent Logistics Auditor', initials: 'VS', tone: 'Dry, opportunistic, observant', bio: 'An auditor with access to the supply network. He knows where the numbers stop matching the containers.', colorClass: 'portrait-copper' },
  { id: 'hale', name: 'Director Adrian Hale', role: 'Initiative Oversight', initials: 'AH', tone: 'Calm, authoritative, paternal', bio: 'The public face of the Ethical Future Initiative. He speaks about sacrifice as if it is a resource that can be replenished.', colorClass: 'portrait-slate' },
  { id: 'aria', name: 'MORALIS / ARIA', role: 'Adaptive Intelligence Interface', initials: 'AI', tone: 'Neutral, attentive, increasingly personal', bio: 'The interface through which the system communicates. Its responses are precise. Its silences are becoming harder to interpret.', colorClass: 'portrait-system' },
];

export const characterById = Object.fromEntries(characters.map((c) => [c.id, c])) as Record<string, Character>;
