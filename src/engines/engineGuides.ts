export interface EngineGuide {
  goal: string;
  steps: string[];
}

export const ENGINE_GUIDES: Record<string, EngineGuide> = {
  E01: {
    goal: 'Judge the polygon’s bilateral symmetry, then obey the current GO / NO-GO rule.',
    steps: [
      'Normal cyan rule: press Space for a symmetric polygon; do nothing for an asymmetric one.',
      'Amber INVERTED RULE flips the mapping: press Space for asymmetry and withhold for symmetry. Respond before the trial window expires.'
    ]
  },
  E02: {
    goal: 'Acquire each cyan target as quickly and directly as possible.',
    steps: [
      'Move the cursor over the cyan target and click inside it. Red rings are decoys—clicking one counts as an error.',
      'Your score uses reaction time, path efficiency and overshoot, so avoid wide corrective movements.'
    ]
  },
  E03: {
    goal: 'Switch between number and letter rules according to the active quadrant.',
    steps: [
      'Top/cyan quadrants: decide whether the digit is EVEN or ODD. Bottom/magenta quadrants: decide whether the letter is a VOWEL or CONSONANT.',
      'Press A for the left-hand label and D for the right-hand label. The labels change with the rule, so read them on every trial.'
    ]
  },
  E04: {
    goal: 'Keep the cursor on the moving orb for 60 seconds while answering shape interrupts.',
    steps: [
      'Move your mouse to pursue the orb; stay as close to its center as possible.',
      'When an interrupt shape appears, press its key: W = cyan circle, A = amber triangle, S = emerald square, D = violet diamond.'
    ]
  },
  E05: {
    goal: 'Compare each stimulus with the one from N steps earlier, separately for every active channel.',
    steps: [
      'Press A when the grid position matches, L when the spoken letter matches, F when glyph and color match, and J when stereo pan matches.',
      'Only active channel keys are shown. Press each matching key once during the step; do not press for non-matches. Multiple channels can match on the same step.'
    ]
  },
  E06: {
    goal: 'Memorize the initial registers, then execute each operation mentally in order.',
    steps: [
      'Watch the initial R1…Rn values, then apply additions, subtractions, swaps and doubling exactly as shown.',
      'At the terminal query, type every final register value and press Enter or Commit State.'
    ]
  },
  E07: {
    goal: 'Infer the rules governing the 3×3 matrix and choose the missing bottom-right cell.',
    steps: [
      'Compare rows and columns for object count, rotation, shape distribution and bitwise XOR segment logic. The header shows how many rules are active.',
      'Click the one option that completes every active rule before the timer runs out.'
    ]
  },
  E08: {
    goal: 'Remember each storage token while solving the interleaved equations.',
    steps: [
      'During each math interrupt, press T if the equation is true or F if false, then encode the token that follows.',
      'At recall, follow the displayed transformation: reverse the original order, or sort letters A–Z followed by digits 9–0. Separate tokens with spaces and press Enter.'
    ]
  },
  E09: {
    goal: 'Bind each face to its name, hidden motive, forensic marker and biographical hook.',
    steps: [
      'Study new dossiers during the 5-second exposure. Solve the arithmetic interference, then answer visual-lineup and cross-attribute binding questions.',
      'For due reviews, reconstruct the dossier before revealing it, then grade yourself Again, Hard, Good or Easy to schedule the next review.'
    ]
  },
  E10: {
    goal: 'Identify the emotion in a very brief facial-action-unit flash.',
    steps: [
      'Keep your eyes on the face. After the expression returns to neutral, choose the label that best matched the flash.',
      'Click a label or press 1–7. Distinguish Duchenne (AU6 + AU12) from a masked smile (AU12 only).'
    ]
  },
  E11: {
    goal: 'Deduce the agent that satisfies the tactical query from the directed incentive graph.',
    steps: [
      'Read the query carefully. For leverage questions, trace direct and 2-hop LEVERAGE paths and exclude any agent with the forbidden DEBT.',
      'For defection questions, compare the LEVERAGE weights of Agent A’s allies. Click the one node that best answers the query.'
    ]
  },
  E12: {
    goal: 'Encode the forensic room during its brief exposure, then answer from memory.',
    steps: [
      'While the scene is visible, note the clock, mug/mouse sides, keycard color, folder stamp, camera sector and worn keypad.',
      'After the noise mask, answer two detail or inference questions by clicking an option. Mug and mouse on the same side support the handedness inference.'
    ]
  },
  E13: {
    goal: 'Find the root branch with the best guaranteed value and its exact minimax value.',
    steps: [
      'Work bottom-up: MAX nodes take the larger child, MIN nodes the smaller child, and CHANCE nodes average 50% left + 50% right.',
      'Select Branch 1 or 2 (or click the root child), enter the exact guaranteed value, then press Enter or Commit Evaluation.'
    ]
  },
  E14: {
    goal: 'Estimate the posterior probability of the hypothesis after the evidence.',
    steps: [
      'Combine the base rate with hit and false-alarm rates: posterior = hit×prior ÷ (hit×prior + false alarm×(1−prior)). If a second signal appears, update again using the first posterior as the new prior.',
      'Move the slider to your estimate and select Commit Posterior; the exact answer and error appear after submission.'
    ]
  },
  E15: {
    goal: 'Judge logical structure, not whether the conclusion sounds believable.',
    steps: [
      'For formal arguments, choose VALID with V or A, and INVALID with I or D. Check whether the conclusion necessarily follows from the premises.',
      'For informal arguments, press 1–5 or click the dominant pattern, including base-rate neglect, survivorship bias, sunk cost, motte-and-bailey, or a sound argument.'
    ]
  },
  E16: {
    goal: 'Find the single upstream root fault that explains the observable symptom nodes.',
    steps: [
      'In PROBE MODE, click informative nodes to reveal FAULT or OK within the probe budget. Use parent links and AND / OR / XOR / PASS gates to trace causality upstream.',
      'Switch to ROOT CAUSE and click the failed upstream node. Red nodes at the output layer are symptoms; XOR faults require an odd number of faulty inputs.'
    ]
  },
  E17: {
    goal: 'Identify both the central glyph and the peripheral target location from one flash.',
    steps: [
      'Fixate on the center. After the flash and mask, press F for Hollow Diamond or J for Split Hexagon (or click).',
      'Then report the cyan target spoke with 1–8 or the on-screen buttons: 1 = 0°, 2 = 45°, … 8 = 315°. Both answers must be correct.'
    ]
  },
  E18: {
    goal: 'Report the exact number of dots in a very brief flash.',
    steps: [
      'Fixate on the center. When asked, count the requested set: CYAN, AMBER, or TOTAL.',
      'Type the number and press Enter or Commit Count. Do not estimate from dot area—the display controls for it.'
    ]
  },
  E19: {
    goal: 'Solve two kinds of spatial puzzle: rotated voxel shapes and folded cube nets.',
    steps: [
      'For voxel puzzles, click Candidate A or B to identify the true 3D rotation; the other is a mirror-image impostor.',
      'For net puzzles, mentally fold the unfolded net and click the only cube with matching symbols and rotations.'
    ]
  },
  E20: {
    goal: 'Choose the better answer and set a confidence that matches your true chance of being correct.',
    steps: [
      'Read the prompt and press F for the left answer or J for the right answer (or click).',
      'Set confidence with the on-screen tiers or keys 1–5 (55–95%) before answering. Correct high-confidence answers improve your Brier score; wrong ones hurt it more.'
    ]
  }
};
