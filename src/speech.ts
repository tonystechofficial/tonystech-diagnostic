// Dictation through the browser's Web Speech API (Chrome, Edge, Safari; not Firefox).
// The browser's own speech service turns the voice into text; this site never gets audio.

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type RecognitionCtor = new () => Recognition;

const ctor = (): RecognitionCtor | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export const speechSupported = () => !!ctor();

export interface Dictation {
  start(): void;
  stop(): void;
}

/** onText gets everything said since start(): final words, then the words still being heard. */
export function createDictation(on: {
  text(final: string, interim: string): void;
  state(listening: boolean): void;
  error(code: string): void;
}): Dictation {
  const Ctor = ctor()!;
  const rec = new Ctor();
  rec.lang = "fr-FR";
  rec.continuous = true;
  rec.interimResults = true;
  let final = "";
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      const said = r[0].transcript.trim();
      if (!said) continue;
      if (r.isFinal) final += (final ? " " : "") + said;
      else interim += (interim ? " " : "") + said;
    }
    on.text(final, interim);
  };
  rec.onerror = (e) => on.error(e.error);
  rec.onend = () => on.state(false);
  return {
    start() {
      final = "";
      rec.start();
      on.state(true);
    },
    stop() {
      rec.stop();
    },
  };
}
