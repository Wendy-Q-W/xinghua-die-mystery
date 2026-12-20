export const RAIN_MELODY = ['eaves', 'pagoda', 'letter', 'pagoda'] as const;
export type RainNote = (typeof RAIN_MELODY)[number];

/** Old saves omit this optional side story. It never gates the main mystery. */
export function readMelodyStep(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= RAIN_MELODY.length
    ? value : 0;
}

export function advanceMelody(step: number, note: RainNote): number {
  return step < RAIN_MELODY.length && RAIN_MELODY[step] === note ? step + 1 : step;
}
