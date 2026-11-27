// One microphone stream per call: waveform levels + per-utterance recording for replay.
// Browser-only. Speech recognition uses the mic separately; this is the proof-of-speech copy.

export interface Mic {
  levels(bars: number): number[];
  startRecording(): void;
  stopRecording(): Promise<Blob | null>;
  close(): void;
}

export async function openMic(): Promise<Mic> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 128;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const buf = new Uint8Array(analyser.frequencyBinCount);

  const canRecord = typeof MediaRecorder !== 'undefined';
  const mime = canRecord && MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
  let recorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];

  return {
    levels(bars) {
      analyser.getByteFrequencyData(buf);
      const step = Math.max(1, Math.floor(buf.length / bars));
      return Array.from({ length: bars }, (_, i) => {
        let sum = 0;
        for (let j = 0; j < step; j++) sum += buf[i * step + j] ?? 0;
        return sum / step / 255;
      });
    },
    startRecording() {
      if (!canRecord || recorder?.state === 'recording') return;
      chunks = [];
      try {
        recorder = new MediaRecorder(stream, { mimeType: mime });
      } catch {
        recorder = null;
        return;
      }
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.start();
    },
    stopRecording() {
      const r = recorder;
      recorder = null;
      if (!r || r.state !== 'recording') return Promise.resolve(null);
      return new Promise((resolve) => {
        r.onstop = () => resolve(chunks.length ? new Blob(chunks, { type: 'audio/webm' }) : null);
        r.stop();
      });
    },
    close() {
      try {
        recorder?.stop();
      } catch {
        /* ignore */
      }
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
    },
  };
}
