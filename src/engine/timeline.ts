/** Frame-based timeline independent of any renderer or wall clock. */
export interface TimelineEvent {
  readonly id: string;
  readonly trackId: string;
  readonly startFrame: number;
  readonly endFrame: number;
}
export interface CompiledTimeline {
  readonly durationFrames: number;
  readonly events: readonly TimelineEvent[];
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9]/.test(value) && !/[^a-z0-9_-]/.test(value);
}
function compareString(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
function compareFrame(a: number, b: number): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Validate and snapshot exclusive tracks. Intervals are [startFrame, endFrame). */
export function compileTimeline(durationFrames: number, events: readonly TimelineEvent[]): CompiledTimeline {
  if (!Number.isSafeInteger(durationFrames) || durationFrames <= 0) {
    throw new RangeError('Timeline duration must be a positive safe integer');
  }
  if (!Array.isArray(events as unknown)) throw new RangeError('Expected an array of events');
  const seen = new Set<string>();
  const ordered: TimelineEvent[] = [];
  for (const event of events) {
    if (!event || !isId(event.id) || !isId(event.trackId)
      || !Number.isSafeInteger(event.startFrame) || !Number.isSafeInteger(event.endFrame)
      || event.startFrame < 0 || event.startFrame >= event.endFrame
      || event.endFrame > durationFrames) {
      throw new RangeError('Invalid event identifier or frame interval');
    }
    if (seen.has(event.id)) throw new RangeError('Duplicate event id: '+event.id);
    seen.add(event.id);
    ordered.push(Object.freeze({id:event.id,trackId:event.trackId,startFrame:event.startFrame,endFrame:event.endFrame}));
  }
  ordered.sort((a,b)=>compareString(a.trackId,b.trackId)
    || compareFrame(a.startFrame,b.startFrame) || compareString(a.id,b.id));
  let previous: TimelineEvent | undefined;
  for (const event of ordered) {
    if (previous && previous.trackId === event.trackId && previous.endFrame > event.startFrame) {
      throw new RangeError('Overlapping events on track: '+event.trackId);
    }
    previous = event;
  }
  return Object.freeze({durationFrames,events:Object.freeze(ordered)});
}

/** Active events for a scene-local frame, in deterministic track order. */
export function eventsAtFrame(timeline: CompiledTimeline, frame: number): readonly TimelineEvent[] {
  if (!Number.isSafeInteger(frame) || frame < 0 || frame >= timeline.durationFrames) {
    throw new RangeError('Frame outside timeline');
  }
  return timeline.events.filter(event=>event.startFrame <= frame && frame < event.endFrame);
}
