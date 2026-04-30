'use client';

/**
 * VoiceRecorder — PWA MediaRecorder-based audio capture component.
 *
 * Flow:
 *   idle → (click mic) → requesting permission → recording → (click stop / auto-stop)
 *   → uploading to BFF → processing (waiting for ASR) → calls onTranscribed(id)
 *
 * The component intentionally stays simple:
 *   - No waveform visualisation (adds bundle weight, deferred to Phase 3)
 *   - 5-minute auto-stop to prevent accidental runaway recordings
 *   - Selects the best supported codec automatically (WebM/Opus → Ogg/Opus → fallback)
 */

import { useCallback, useEffect, useRef, useState } from 'react';

/** Maximum recording duration before automatic stop */
const MAX_RECORD_SECONDS = 5 * 60; // 5 minutes

type RecorderState = 'idle' | 'requesting' | 'recording' | 'uploading';

interface VoiceRecorderProps {
  /** VoiceLog category to attach to the upload */
  category: string;
  /** Optional apparatus to associate the log with */
  apparatusId?: string;
  /** Called with the new VoiceLog ID once upload succeeds */
  onUploaded: (voiceLogId: string) => void;
  /** Called when an error occurs */
  onError: (message: string) => void;
}

/** Pick the best MIME type the browser supports */
function getBestMimeType(): string {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/ogg',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60)
    .toString()
    .padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function VoiceRecorder({ category, apparatusId, onUploaded, onError }: VoiceRecorderProps) {
  const [state, setState] = useState<RecorderState>('idle');
  const [duration, setDuration] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-stop safety valve
  useEffect(() => {
    if (state === 'recording' && duration >= MAX_RECORD_SECONDS) {
      void stopRecording();
    }
  });

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const startRecording = useCallback(async () => {
    if (state !== 'idle') return;
    setState('requesting');

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    } catch {
      setState('idle');
      onError('Microphone access denied. Please allow microphone permission and try again.');
      return;
    }

    const mimeType = getBestMimeType();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    mediaRecorderRef.current = recorder;
    chunksRef.current = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      // Stop all microphone tracks to release the browser indicator
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      void uploadAudio(blob, recorder.mimeType || 'audio/webm');
    };

    recorder.start(500); // flush chunks every 500ms
    setState('recording');
    setDuration(0);

    timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopRecording = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
      setState('uploading');
    }
  }, []);

  const uploadAudio = useCallback(
    async (blob: Blob, mimeType: string) => {
      const ext = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'mp4' : 'webm';

      const formData = new FormData();
      formData.append('audio', blob, `recording.${ext}`);
      formData.append('category', category);
      if (apparatusId) formData.append('apparatusId', apparatusId);

      try {
        const res = await fetch('/api/voice-logs', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          const errorBody = (await res.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          throw new Error(errorBody.error?.message ?? `Upload failed (${res.status})`);
        }

        const body = (await res.json()) as { id?: string; data?: { id?: string } };
        const id = body.id ?? body.data?.id;

        if (!id) throw new Error('Server did not return a voice log ID');

        setState('idle');
        setDuration(0);
        onUploaded(id);
      } catch (err) {
        setState('idle');
        setDuration(0);
        onError(err instanceof Error ? err.message : 'Upload failed — please try again');
      }
    },
    [category, apparatusId, onUploaded, onError],
  );

  // ─── Render ────────────────────────────────────────────────────────────────

  const isRecording = state === 'recording';
  const isBusy = state === 'uploading' || state === 'requesting';

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Mic button */}
      <button
        type="button"
        onClick={isRecording ? stopRecording : startRecording}
        disabled={isBusy}
        aria-label={isRecording ? 'Stop recording' : 'Start recording'}
        className={[
          'relative flex h-20 w-20 items-center justify-center rounded-full shadow-lg',
          'transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-offset-2',
          isRecording
            ? 'bg-red-600 hover:bg-red-700 focus:ring-red-400 animate-pulse'
            : isBusy
            ? 'bg-gray-400 cursor-not-allowed'
            : 'bg-orange-600 hover:bg-orange-700 focus:ring-orange-400 cursor-pointer',
        ].join(' ')}
      >
        {/* Mic icon */}
        <svg
          className="h-10 w-10 text-white"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z"
          />
        </svg>
      </button>

      {/* Status label */}
      <div className="text-center">
        {state === 'idle' && (
          <p className="text-sm font-medium text-gray-600">Tap to start recording</p>
        )}
        {state === 'requesting' && (
          <p className="text-sm font-medium text-gray-500">Requesting microphone…</p>
        )}
        {state === 'recording' && (
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
              <span className="font-mono text-lg font-semibold text-red-600">
                {formatDuration(duration)}
              </span>
            </div>
            <p className="text-xs text-gray-500">Tap to stop</p>
            <p className="text-xs text-gray-400">
              Max {formatDuration(MAX_RECORD_SECONDS)} recording
            </p>
          </div>
        )}
        {state === 'uploading' && (
          <div className="flex items-center gap-2">
            <svg
              className="h-4 w-4 animate-spin text-orange-600"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
            <p className="text-sm text-gray-600">Uploading…</p>
          </div>
        )}
      </div>
    </div>
  );
}
