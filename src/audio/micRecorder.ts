export const PREFERRED_AUDIO_MIMES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
] as const;

/**
 * Picks the first supported recording MIME type from PREFERRED_AUDIO_MIMES,
 * or returns '' to let the browser choose its default container.
 */
export function selectSupportedAudioMimeType(
  isTypeSupported?: (mime: string) => boolean,
): string {
  const checker =
    isTypeSupported ??
    ((mime: string) =>
      typeof MediaRecorder !== 'undefined' &&
      typeof MediaRecorder.isTypeSupported === 'function' &&
      MediaRecorder.isTypeSupported(mime));

  for (const mime of PREFERRED_AUDIO_MIMES) {
    try {
      if (checker(mime)) return mime;
    } catch {
      // Ignore checker errors and try next candidate.
    }
  }
  return '';
}

/**
 * Formats a millisecond duration as `m:ss` (e.g. 65400 -> "1:05").
 */
export function formatDurationMs(ms: number): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalSec = Math.floor(safeMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export interface MicRecorderControllerDeps {
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
}

export interface MicRecorderStartOptions {
  deviceId?: string;
  onLevel?: (level01: number) => void;
}

export interface MicRecordingResult {
  bytes: Uint8Array;
  mimeType: string;
  durationMs: number;
}

function translateMicError(err: unknown): Error {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: unknown }).name)
      : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return new Error(
      'Microphone permission denied. Allow microphone access in your browser settings and try again.',
    );
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return new Error('No microphone detected. Connect or select a microphone and try again.');
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return new Error('Microphone is busy or unavailable in another application.');
  }
  if (err instanceof Error) {
    return err;
  }
  return new Error('Unable to start microphone recording.');
}

/**
 * Isolated offline browser microphone recorder wrapping MediaRecorder + Web Audio AnalyserNode
 * with guaranteed MediaStreamTrack teardown on stop, error, or dispose.
 */
export class MicRecorderController {
  private readonly getUserMediaFn?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private levelRafId: number | null = null;
  private chunks: Blob[] = [];
  private mimeType = 'audio/webm';
  private startedAt = 0;
  private accumulatedMs = 0;
  private isPaused = false;

  constructor(deps: MicRecorderControllerDeps = {}) {
    this.getUserMediaFn = deps.getUserMedia;
  }

  /**
   * Test helper to attach a synthetic MediaStream so dispose() teardown can be verified cleanly.
   */
  attachStreamForTest(stream: MediaStream): void {
    this.stream = stream;
  }

  async start(opts: MicRecorderStartOptions = {}): Promise<void> {
    this.dispose();

    const getUserMedia =
      this.getUserMediaFn ??
      (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia
        ? (c: MediaStreamConstraints) => navigator.mediaDevices.getUserMedia(c)
        : null);

    if (!getUserMedia) {
      throw new Error('Microphone recording is not supported in this browser or context.');
    }

    const audioConstraints: MediaTrackConstraints | boolean = opts.deviceId
      ? { deviceId: { exact: opts.deviceId } }
      : true;

    let stream: MediaStream;
    try {
      stream = await getUserMedia({ audio: audioConstraints });
    } catch (err) {
      this.dispose();
      throw translateMicError(err);
    }

    this.stream = stream;
    this.chunks = [];
    this.accumulatedMs = 0;
    this.isPaused = false;

    if (typeof MediaRecorder === 'undefined') {
      this.dispose();
      throw new Error('MediaRecorder is not supported in this browser.');
    }

    const selectedMime = selectSupportedAudioMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = selectedMime
        ? new MediaRecorder(stream, { mimeType: selectedMime })
        : new MediaRecorder(stream);
    } catch (err) {
      this.dispose();
      throw translateMicError(err);
    }

    this.recorder = recorder;
    this.mimeType = recorder.mimeType || selectedMime || 'audio/webm';

    recorder.ondataavailable = (ev: BlobEvent) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };

    // Optional live RMS audio level metering via Web Audio API
    if (opts.onLevel && typeof AudioContext !== 'undefined') {
      try {
        const ctx = new AudioContext();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        this.audioCtx = ctx;
        this.analyser = analyser;

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!this.analyser) return;
          this.analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i += 1) {
            const norm = (data[i]! - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / Math.max(1, data.length));
          opts.onLevel?.(Math.min(1, rms * 2.5));
          if (typeof requestAnimationFrame === 'function') {
            this.levelRafId = requestAnimationFrame(tick);
          }
        };
        if (typeof requestAnimationFrame === 'function') {
          this.levelRafId = requestAnimationFrame(tick);
        }
      } catch {
        // Metering is best-effort; recording proceeds even if AudioContext fails.
      }
    }

    this.startedAt = Date.now();
    recorder.start(250);
  }

  pause(): void {
    if (!this.recorder || this.recorder.state !== 'recording') return;
    this.accumulatedMs += Math.max(0, Date.now() - this.startedAt);
    this.isPaused = true;
    this.recorder.pause();
  }

  resume(): void {
    if (!this.recorder || this.recorder.state !== 'paused') return;
    this.startedAt = Date.now();
    this.isPaused = false;
    this.recorder.resume();
  }

  getElapsedMs(): number {
    if (!this.recorder) return this.accumulatedMs;
    if (this.isPaused) return this.accumulatedMs;
    return this.accumulatedMs + Math.max(0, Date.now() - this.startedAt);
  }

  async stop(): Promise<MicRecordingResult> {
    const recorder = this.recorder;
    if (!recorder) {
      this.dispose();
      return { bytes: new Uint8Array(), mimeType: this.mimeType, durationMs: 0 };
    }

    const durationMs = this.getElapsedMs();
    const mimeType = recorder.mimeType || this.mimeType || 'audio/webm';

    const blob = await new Promise<Blob>((resolve) => {
      if (recorder.state === 'inactive') {
        resolve(new Blob(this.chunks, { type: mimeType }));
        return;
      }
      recorder.onstop = () => {
        resolve(new Blob(this.chunks, { type: mimeType }));
      };
      recorder.stop();
    });

    const bytes = new Uint8Array(await blob.arrayBuffer());
    this.dispose();
    return { bytes, mimeType, durationMs };
  }

  /**
   * Releases all OS microphone tracks, cancels metering RAF, and closes AudioContext.
   */
  dispose(): void {
    if (this.levelRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.levelRafId);
    }
    this.levelRafId = null;

    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.onstop = null;
        this.recorder.ondataavailable = null;
        this.recorder.stop();
      } catch {
        // Ignore stop errors during teardown.
      }
    }
    this.recorder = null;

    if (this.stream) {
      try {
        for (const track of this.stream.getTracks()) {
          track.stop();
        }
      } catch {
        // Ignore track teardown errors.
      }
      this.stream = null;
    }

    this.analyser = null;
    if (this.audioCtx) {
      try {
        void this.audioCtx.close();
      } catch {
        // Ignore AudioContext close errors.
      }
      this.audioCtx = null;
    }

    this.chunks = [];
    this.isPaused = false;
  }
}
