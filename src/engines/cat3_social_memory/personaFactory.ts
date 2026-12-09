import type { PersonaCard } from '../../types/cognition';
import { generateFaceParams } from '../../core/FaceGeneratorSVG';
import { mulberry32 } from '../../types/cognition';


const FIRST = ['Adrian','Amara','Beatrice','Callum','Celeste','Darius','Elena','Felix','Freya','Gideon','Helena','Idris','Ingrid','Jasper','Mara','Nadia','Nolan','Noor','Silas','Tessa','Theron','Vera','Wren','Yara'];
const LAST = ['Ashford','Bellamy','Cross','Draven','Ellery','Frost','Grieve','Hawthorne','Ivers','Kessler','Locke','Mercer','Nightingale','Quill','Rook','Sable','Thorne','Vale','Voss','Wren'];
export const MOTIVES = ['secretly shorting biotech equities','planning an unannounced board coup','leaking merger terms to a rival','quietly buying distressed shipping debt','running an off-book surveillance network','hedging against their own public forecast','protecting a sibling’s hidden patent claim','engineering a supply-chain short squeeze','funding an anonymous whistleblower defense','concealing a dual citizenship and second ledger'];
export const HOOKS = ['collects broken analog chronometers','never drinks from a cup with a logo','can identify any engine by its idle sound','writes all commitments in green ink','keeps a chess clock beside the bed','counts stair steps under stress','owns eleven identical gray umbrellas','repairs fountain pens during negotiations','cannot tolerate asymmetrical picture frames','memorizes airport gate changes for recreation'];

export function markerLabel(marker: string): string {
  return marker.toLowerCase().split('_').map((s) => s[0].toUpperCase()+s.slice(1)).join(' ');
}

export function createPersona(seed: number, index = 0): PersonaCard {
  const random = mulberry32(seed + index * 997);
  const face = generateFaceParams(seed + index * 7919);
  const first = FIRST[Math.floor(random()*FIRST.length)];
  const last = LAST[Math.floor(random()*LAST.length)];
  const motive = MOTIVES[Math.floor(random()*MOTIVES.length)];
  const marker = face.forensicMarkers[Math.floor(random()*face.forensicMarkers.length)];
  return {
    cardId: `persona-${seed}-${index}-${Date.now()}`,
    seed: seed + index * 7919,
    fullName: `${first} ${last}`,
    roleMotive: motive,
    physicalMarkers: markerLabel(marker),
    bioHook: HOOKS[Math.floor(random() * HOOKS.length)],
    faceParamsJson: JSON.stringify(face),
    stability: 0, difficulty: 5, elapsedDays: 0, scheduledDays: 0, reps: 0, lapses: 0, state: 0,
    lastReview: null, nextReview: new Date().toISOString()
  };
}

export function personaFace(card: PersonaCard) {
  try { return JSON.parse(card.faceParamsJson); } catch { return generateFaceParams(card.seed); }
}
