import { mulberry32 } from '../types/cognition';

export type ForensicMarker =
  | 'SCAR_LEFT_BROW' | 'CHEEK_MOLE' | 'CLEFT_CHIN' | 'HETEROCROMIA_IRIS'
  | 'PLATINUM_EAR_STUD' | 'BROW_SLIT' | 'NECK_TATTOO' | 'GLASSES_RIMLESS';

export interface FaceParams {
  seed: number;
  headWidth: number;
  jawTaper: number;
  chinHeight: number;
  cheekboneProminence: number;
  skinToneHSL: [number, number, number];
  hairStyleIndex: number;
  hairColorHSL: [number, number, number];
  eyeSpacing: number;
  eyeTilt: number;
  irisColorHSL: [number, number, number];
  noseWidth: number;
  noseBridgeLength: number;
  lipFullness: number;
  forensicMarkers: ForensicMarker[];
}

export interface FACSState {
  AU1?: number; AU2?: number; AU4?: number; AU5?: number; AU6?: number; AU7?: number;
  AU9?: number; AU10?: number; AU12?: number; AU12L?: number; AU12R?: number;
  AU14?: number; AU14L?: number; AU15?: number; AU20?: number; AU23?: number; AU26?: number;
}

export interface FaceRenderOptions {
  viewAngleX?: number;
  lightingShadowAngle?: number;
  intensity?: number;
  className?: string;
}

const MARKERS: ForensicMarker[] = [
  'SCAR_LEFT_BROW', 'CHEEK_MOLE', 'CLEFT_CHIN', 'HETEROCROMIA_IRIS',
  'PLATINUM_EAR_STUD', 'BROW_SLIT', 'NECK_TATTOO', 'GLASSES_RIMLESS'
];

const hsl = (h: number, s: number, l: number) => `hsl(${h} ${s}% ${l}%)`;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const au = (state: FACSState, key: keyof FACSState, intensity: number) => (state[key] ?? 0) * intensity;

export function generateFaceParams(seed: number): FaceParams {
  const random = mulberry32(seed);
  const range = (a: number, b: number) => a + random() * (b - a);
  const markerCount = Math.floor(range(1, 4));
  const shuffled = [...MARKERS].sort(() => random() - 0.5);
  return {
    seed,
    headWidth: range(78, 98),
    jawTaper: range(0.64, 0.9),
    chinHeight: range(24, 42),
    cheekboneProminence: range(0.15, 0.95),
    skinToneHSL: [range(18, 35), range(28, 58), range(35, 77)],
    hairStyleIndex: Math.floor(range(0, 12)),
    hairColorHSL: [range(18, 42), range(20, 60), range(8, 38)],
    eyeSpacing: range(26, 36),
    eyeTilt: range(-4, 5),
    irisColorHSL: [range(15, 215), range(30, 72), range(26, 54)],
    noseWidth: range(10, 18),
    noseBridgeLength: range(34, 50),
    lipFullness: range(6, 13),
    forensicMarkers: shuffled.slice(0, markerCount)
  };
}

export const FACS_PRESETS: Record<string, FACSState> = {
  NEUTRAL: {},
  ANGER: { AU4: 1, AU5: 0.55, AU7: 0.9, AU23: 0.9 },
  CONTEMPT: { AU12L: 0.9, AU14L: 0.75 },
  DISGUST: { AU9: 1, AU10: 0.85, AU15: 0.6 },
  FEAR: { AU1: 1, AU2: 0.85, AU4: 0.5, AU5: 1, AU20: 0.85 },
  SURPRISE: { AU1: 1, AU2: 1, AU5: 0.85, AU26: 1 },
  DUCHENNE: { AU6: 1, AU12: 1 },
  FAKE_SMILE: { AU12: 1 }
};

export function interpolateFACS(from: FACSState, to: FACSState, t: number): FACSState {
  const result: FACSState = {};
  const keys = new Set([...Object.keys(from), ...Object.keys(to)]) as Set<keyof FACSState>;
  for (const key of keys) result[key] = mix(from[key] ?? 0, to[key] ?? 0, t);
  return result;
}

export function renderFaceSVG(input: FaceParams | number, facs: FACSState = {}, options: FaceRenderOptions = {}): string {
  const p = typeof input === 'number' ? generateFaceParams(input) : input;
  const intensity = options.intensity ?? 1;
  const angle = options.viewAngleX ?? 0;
  const light = options.lightingShadowAngle ?? -35;
  const shift = angle * 0.48;
  const hw = p.headWidth;
  const left = 120 - hw;
  const right = 120 + hw;
  const jawY = 215 + p.chinHeight;
  const skin = hsl(...p.skinToneHSL);
  const skinDark = hsl(p.skinToneHSL[0], p.skinToneHSL[1], Math.max(8, p.skinToneHSL[2] - 13));
  const hair = hsl(...p.hairColorHSL);
  const iris = hsl(...p.irisColorHSL);
  const irisRight = p.forensicMarkers.includes('HETEROCROMIA_IRIS') ? '#6f8f46' : iris;
  const eyeY = 124 + au(facs, 'AU4', intensity) * 3 - au(facs, 'AU5', intensity) * 2;
  const eyeOpen = 7 + au(facs, 'AU5', intensity) * 4 - au(facs, 'AU7', intensity) * 3;
  const browLift = au(facs, 'AU1', intensity) * 8 + au(facs, 'AU2', intensity) * 7 - au(facs, 'AU4', intensity) * 7;
  const innerBrowLift = au(facs, 'AU1', intensity) * 10 - au(facs, 'AU4', intensity) * 8;
  const noseWrinkle = au(facs, 'AU9', intensity);
  const smileL = Math.max(au(facs, 'AU12L', intensity), au(facs, 'AU12', intensity));
  const smileR = Math.max(au(facs, 'AU12R', intensity), au(facs, 'AU12', intensity));
  const contempt = au(facs, 'AU14L', intensity) + au(facs, 'AU14', intensity) * 0.5;
  const lipY = 192 + au(facs, 'AU15', intensity) * 5;
  const mouthOpen = 2 + au(facs, 'AU26', intensity) * 17 + au(facs, 'AU20', intensity) * 3;
  const mouthWidth = 29 + au(facs, 'AU20', intensity) * 10 - au(facs, 'AU23', intensity) * 7;
  const lipFull = p.lipFullness * (1 - au(facs, 'AU23', intensity) * 0.55);
  const leftCornerY = lipY - smileL * 9 - contempt * 4 + au(facs, 'AU15', intensity) * 4;
  const rightCornerY = lipY - smileR * 9 + au(facs, 'AU15', intensity) * 4;
  const leftEyeX = 120 - p.eyeSpacing + shift;
  const rightEyeX = 120 + p.eyeSpacing + shift;
  const headPath = `M ${left} 112 Q ${left + 4} 59 ${120 + shift * 0.2} 53 Q ${right - 4} 59 ${right} 112 L ${120 + hw * p.jawTaper + shift * 0.35} ${jawY - 24} Q ${120 + hw * 0.45} ${jawY + 8} ${120 + shift * 0.25} ${jawY + 10} Q ${120 - hw * 0.48} ${jawY + 5} ${120 - hw * p.jawTaper} ${jawY - 25} Z`;

  let hairPath = '';
  switch (p.hairStyleIndex % 12) {
    case 0: hairPath = `<path d="M${left - 3} 116 Q${left - 10} 43 120 38 Q${right + 12} 42 ${right + 3} 115 L${right - 8} 78 Q120 61 ${left + 9} 82Z" fill="${hair}"/>`; break;
    case 1: hairPath = `<path d="M${left - 4} 121 Q${left - 12} 44 116 38 Q${right + 8} 36 ${right + 4} 118 L${right - 11} 70 Q92 76 ${left + 8} 64Z" fill="${hair}"/>`; break;
    case 2: hairPath = `<path d="M${left} 96 Q${left - 9} 33 121 35 Q${right + 10} 37 ${right} 96 L${right - 8} 66 L${left + 10} 67Z" fill="${hair}"/><circle cx="${right - 2}" cy="54" r="20" fill="${hair}"/>`; break;
    case 3: hairPath = `<path d="M${left - 8} 157 Q${left - 16} 43 120 34 Q${right + 18} 42 ${right + 8} 161 L${right - 7} 91 Q120 51 ${left + 8} 91Z" fill="${hair}"/>`; break;
    case 4: hairPath = `<path d="M${left} 91 Q${left + 5} 35 121 37 Q${right - 3} 38 ${right} 91 L${right - 14} 65 L${left + 15} 65Z" fill="${hair}"/><rect x="${115 + shift}" y="29" width="12" height="19" rx="6" fill="${hair}"/>`; break;
    case 5: hairPath = `<path d="M${left - 2} 105 Q${left - 5} 38 119 36 Q${right + 8} 40 ${right + 2} 105 L${right - 8} 71 Q93 58 ${left + 9} 80Z" fill="${hair}"/>`; break;
    case 6: hairPath = `<path d="M${left - 2} 102 Q${left - 4} 40 120 37 Q${right + 4} 40 ${right + 2} 102 L${right - 8} 66 Q120 79 ${left + 8} 66Z" fill="${hair}"/>`; break;
    case 7: hairPath = `<path d="M${left - 6} 135 Q${left - 8} 37 120 35 Q${right + 8} 37 ${right + 6} 135 L${right - 12} 71 L${left + 12} 71Z" fill="${hair}"/>`; break;
    case 8: hairPath = `<path d="M${left + 2} 84 Q${left + 20} 34 121 38 Q${right - 2} 43 ${right - 2} 84 L${right - 13} 61 L${left + 13} 61Z" fill="${hair}"/>`; break;
    case 9: hairPath = `<path d="M${left - 4} 111 Q${left - 10} 41 119 36 Q${right + 10} 41 ${right + 4} 111 L${right - 4} 71 Q118 55 ${left + 4} 71Z" fill="${hair}"/><path d="M${left + 15} 55 Q120 28 ${right - 15} 55" fill="none" stroke="${hair}" stroke-width="10"/>`; break;
    case 10: hairPath = `<path d="M${left - 3} 103 Q${left - 3} 36 120 36 Q${right + 3} 36 ${right + 3} 103 L${right - 7} 69 Q88 67 ${left + 8} 84Z" fill="${hair}"/>`; break;
    default: hairPath = `<path d="M${left} 89 Q${left + 8} 38 120 37 Q${right - 8} 38 ${right} 89 L${right - 13} 62 L${left + 13} 62Z" fill="${hair}"/><circle cx="120" cy="36" r="14" fill="${hair}"/>`;
  }

  const wrinkles = au(facs, 'AU6', intensity);
  const markerSvg = [
    p.forensicMarkers.includes('SCAR_LEFT_BROW') ? `<path d="M${leftEyeX - 17} ${eyeY - 20 + browLift} l12 5 m-9 -1 l-2 8" stroke="#7d4b48" stroke-width="2" stroke-linecap="round"/>` : '',
    p.forensicMarkers.includes('BROW_SLIT') ? `<path d="M${rightEyeX + 10} ${eyeY - 22 + browLift} l-5 12" stroke="${skinDark}" stroke-width="3"/>` : '',
    p.forensicMarkers.includes('CHEEK_MOLE') ? `<circle cx="${rightEyeX + 18}" cy="160" r="2.6" fill="#4b302b"/>` : '',
    p.forensicMarkers.includes('CLEFT_CHIN') ? `<path d="M114 ${jawY - 2} q6 5 12 0" stroke="${skinDark}" stroke-width="2" fill="none"/>` : '',
    p.forensicMarkers.includes('PLATINUM_EAR_STUD') ? `<circle cx="${right - 1}" cy="143" r="4" fill="#e5edf5" stroke="#94a3b8"/>` : '',
    p.forensicMarkers.includes('NECK_TATTOO') ? `<path d="M106 231 l8 -11 5 12 9 -16 6 15" fill="none" stroke="#253449" stroke-width="3" opacity=".8"/>` : '',
    p.forensicMarkers.includes('GLASSES_RIMLESS') ? `<g fill="#b8d7e8" fill-opacity=".035" stroke="#a9c5d3" stroke-width="1.4"><rect x="${leftEyeX - 20}" y="${eyeY - 12}" width="40" height="26" rx="9"/><rect x="${rightEyeX - 20}" y="${eyeY - 12}" width="40" height="26" rx="9"/><path d="M${leftEyeX + 20} ${eyeY} h${p.eyeSpacing * 2 - 40}"/></g>` : ''
  ].join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 280" class="${options.className ?? ''}" role="img" aria-label="Procedural vector portrait">
  <defs>
    <linearGradient id="skin${p.seed}" x1="${light < 0 ? '1' : '0'}" y1="0" x2="${light < 0 ? '0' : '1'}" y2="1">
      <stop offset="0" stop-color="${skin}"/><stop offset=".62" stop-color="${skin}"/><stop offset="1" stop-color="${skinDark}"/>
    </linearGradient>
    <clipPath id="head${p.seed}"><path d="${headPath}"/></clipPath>
  </defs>
  <path d="M83 275 Q87 228 105 220 L137 220 Q156 231 160 275Z" fill="${skinDark}"/>
  ${p.forensicMarkers.includes('NECK_TATTOO') ? markerSvg.match(/<path d="M106 231[^\"]*"[^>]*\/>/)?.[0] ?? '' : ''}
  <ellipse cx="${120 + shift}" cy="138" rx="${hw + 5}" ry="89" fill="#000" opacity=".12" transform="translate(${light < 0 ? 7 : -7} 6)"/>
  <path d="${headPath}" fill="url(#skin${p.seed})" stroke="${skinDark}" stroke-width="1.2"/>
  <g clip-path="url(#head${p.seed})"><ellipse cx="${120 + Math.cos(light * Math.PI / 180) * 55 + shift}" cy="132" rx="62" ry="100" fill="#fff" opacity=".045"/></g>
  ${hairPath}
  <path d="M${leftEyeX - 20} ${eyeY - 15 - browLift} Q${leftEyeX} ${eyeY - 24 - innerBrowLift} ${leftEyeX + 19} ${eyeY - 15 - browLift - p.eyeTilt}" fill="none" stroke="${hair}" stroke-width="${5 - au(facs, 'AU4', intensity)}" stroke-linecap="round"/>
  <path d="M${rightEyeX - 19} ${eyeY - 15 - browLift + p.eyeTilt} Q${rightEyeX} ${eyeY - 24 - innerBrowLift} ${rightEyeX + 20} ${eyeY - 15 - browLift}" fill="none" stroke="${hair}" stroke-width="${5 - au(facs, 'AU4', intensity)}" stroke-linecap="round"/>
  <path d="M${leftEyeX - 19} ${eyeY} Q${leftEyeX} ${eyeY - eyeOpen - p.eyeTilt * 0.25} ${leftEyeX + 19} ${eyeY} Q${leftEyeX} ${eyeY + eyeOpen * 0.8} ${leftEyeX - 19} ${eyeY}Z" fill="#e8e5dc"/>
  <path d="M${rightEyeX - 19} ${eyeY} Q${rightEyeX} ${eyeY - eyeOpen + p.eyeTilt * 0.25} ${rightEyeX + 19} ${eyeY} Q${rightEyeX} ${eyeY + eyeOpen * 0.8} ${rightEyeX - 19} ${eyeY}Z" fill="#e8e5dc"/>
  <circle cx="${leftEyeX + shift * 0.18}" cy="${eyeY}" r="${Math.max(3, eyeOpen * 0.65)}" fill="${iris}"/><circle cx="${rightEyeX + shift * 0.18}" cy="${eyeY}" r="${Math.max(3, eyeOpen * 0.65)}" fill="${irisRight}"/>
  <circle cx="${leftEyeX + shift * 0.18}" cy="${eyeY}" r="${Math.max(1.5, eyeOpen * 0.29)}" fill="#090b10"/><circle cx="${rightEyeX + shift * 0.18}" cy="${eyeY}" r="${Math.max(1.5, eyeOpen * 0.29)}" fill="#090b10"/>
  <path d="M${leftEyeX - 19} ${eyeY} Q${leftEyeX} ${eyeY - eyeOpen - p.eyeTilt * 0.25} ${leftEyeX + 19} ${eyeY}" fill="none" stroke="#30251f" stroke-width="2"/>
  <path d="M${rightEyeX - 19} ${eyeY} Q${rightEyeX} ${eyeY - eyeOpen + p.eyeTilt * 0.25} ${rightEyeX + 19} ${eyeY}" fill="none" stroke="#30251f" stroke-width="2"/>
  ${wrinkles > 0.05 ? `<g stroke="${skinDark}" stroke-width="1" opacity="${wrinkles * 0.75}" fill="none"><path d="M${leftEyeX - 22} ${eyeY + 2} l-9 4 m10 -1 l-8 7 m${p.eyeSpacing * 2 + 24} -10 l9 4 m-10 -1 l8 7"/></g>` : ''}
  ${au(facs, 'AU4', intensity) > 0.1 ? `<path d="M115 ${eyeY - 20} l3 13 m7 -13 l-3 13" stroke="${skinDark}" stroke-width="1.3" opacity="${au(facs, 'AU4', intensity)}"/>` : ''}
  <path d="M${120 + shift * 0.25} ${eyeY + 4} Q${116 + shift * 0.3 - p.noseWidth * 0.2} ${eyeY + p.noseBridgeLength * 0.65} ${120 + shift * 0.45 - noseWrinkle * 2} ${eyeY + p.noseBridgeLength - noseWrinkle * 4} Q${120 - p.noseWidth + shift * 0.4} ${eyeY + p.noseBridgeLength + 7} ${120 + shift * 0.45} ${eyeY + p.noseBridgeLength + 8} Q${120 + p.noseWidth + shift * 0.4} ${eyeY + p.noseBridgeLength + 7} ${120 + shift * 0.45} ${eyeY + p.noseBridgeLength - noseWrinkle * 4}" fill="none" stroke="${skinDark}" stroke-width="2" stroke-linecap="round"/>
  ${noseWrinkle > 0.1 ? `<path d="M${109 + shift * 0.3} ${eyeY + 20} l5 -4 m2 8 l6 -7 m3 3 l5 3" stroke="${skinDark}" stroke-width="1.2" opacity="${noseWrinkle}"/>` : ''}
  <path d="M${120 - mouthWidth + shift * 0.45} ${leftCornerY} Q${120 + shift * 0.45} ${lipY - lipFull - au(facs, 'AU10', intensity) * 7} ${120 + mouthWidth + shift * 0.45} ${rightCornerY} Q${120 + shift * 0.45} ${lipY + mouthOpen + lipFull} ${120 - mouthWidth + shift * 0.45} ${leftCornerY}Z" fill="${au(facs, 'AU26', intensity) > 0.3 ? '#401f2a' : '#8d4b54'}" stroke="${skinDark}" stroke-width="1"/>
  <path d="M${120 - mouthWidth + shift * 0.45} ${leftCornerY} Q${120 + shift * 0.45} ${lipY + 2 + smileL * 3} ${120 + mouthWidth + shift * 0.45} ${rightCornerY}" fill="none" stroke="#6d343d" stroke-width="1.4"/>
  ${au(facs, 'AU10', intensity) > 0.1 ? `<path d="M${108 + shift * 0.4} ${lipY - lipFull - 5} q12 -8 25 0" stroke="${skinDark}" stroke-width="1.3" opacity="${au(facs, 'AU10', intensity)}"/>` : ''}
  ${markerSvg}
</svg>`;
}

export function faceDataUri(params: FaceParams | number, facs: FACSState = {}, options: FaceRenderOptions = {}): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderFaceSVG(params, facs, options))}`;
}
