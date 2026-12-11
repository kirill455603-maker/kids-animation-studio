// Compile-only regression checks for the studio's TypeScript settings.
// A relaxed compiler that accepts any invalid assignment fails TS2578.
type TimingFixture = { readonly durationFrames: number; readonly label?: string };
const valid: TimingFixture = {durationFrames: 30};
void valid;

// @ts-expect-error durationFrames cannot be a string
const invalidDuration: TimingFixture = {durationFrames: '30'};
void invalidDuration;

// @ts-expect-error optional does not mean explicit undefined
const invalidLabel: TimingFixture = {durationFrames: 30, label: undefined};
void invalidLabel;

const frames: number[] = [];
// @ts-expect-error unchecked indexed access may return undefined
const firstFrame: number = frames[0];
void firstFrame;

// @ts-expect-error strictNullChecks forbids null as a number
const nullFrame: number = null;
void nullFrame;

export {};
