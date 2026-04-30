'use client';

/**
 * TranscriptConfirm — the visual confirmation step in the voice pipeline.
 *
 * After Deepgram transcribes the audio and our PHI detector redacts sensitive
 * information, the user sees this component. They can:
 *   (a) Confirm the auto-generated redacted transcript as the final record, or
 *   (b) Edit the transcript (correct ASR errors) then confirm.
 *
 * The confirmed transcript (or edited version) becomes the authoritative record
 * once PATCH /voice-logs/:id/confirm is called.
 *
 * Design note: we show the REDACTED transcript only — users never see the
 * raw ASR output, even before confirmation. The raw version is admin-only.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

interface VoiceLogPollResult {
  id: string;
  status: string;
  redactedTranscript: string | null;
  phiDetected: boolean;
  confidence: number | null;
  audioDurationSec: number | null;
}

interface TranscriptConfirmProps {
  /** ID of the voice log to monitor and confirm */
  voiceLogId: string;
  /** Called when the user successfully confirms the transcript */
  onConfirmed: () => void;
  /** Called to dismiss / cancel */
  onDismiss: () => void;
}

type PanelState = 'polling' | 'review' | 'confirming' | 'done' | 'failed';

const POLL_INTERVAL_MS = 2000;
const MAX_POLL_ATTEMPTS = 60; // 2 min max wait

export function TranscriptConfirm({ voiceLogId, onConfirmed, onDismiss }: TranscriptConfirmProps) {
  const [panelState, setPanelState] = useState<PanelState>('polling');
  const [voiceLog, setVoiceLog] = useState<VoiceLogPollResult | null>(null);
  const [editedText, setEditedText] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pollCountRef = useRef(0);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── Polling ─────────────────────────────────────────────────────────────

  const poll = useCallback(async () => {
    try {
      const res = await fetch(`/api/voice-logs/${voiceLogId}`);
      if (!res.ok) throw new Error(`Status ${res.status}`);

      const body = (await res.json()) as { data?: VoiceLogPollResult } & VoiceLogPollResult;
      const log: VoiceLogPollResult = body.data ?? body;

      if (log.status === 'REVIEW' || log.status === 'CONFIRMED') {
        setVoiceLog(log);
        setEditedText(log.redactedTranscript ?? '');
        setPanelState(log.status === 'CONFIRMED' ? 'done' : 'review');
        return; // stop polling
      }

      if (log.status === 'FAILED') {
        setPanelState('failed');
        return;
      }

      // Still PENDING or TRANSCRIBING — keep polling
      pollCountRef.current += 1;
      if (pollCountRef.current >= MAX_POLL_ATTEMPTS) {
        setPanelState('failed');
        setError('Transcription timed out — please try again');
        return;
      }

      pollTimerRef.current = setTimeout(() => void poll(), POLL_INTERVAL_MS);
    } catch {
      setPanelState('failed');
      setError('Could not check transcription status');
    }
  }, [voiceLogId]);

  useEffect(() => {
    void poll();
    return () => {
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    };
  }, [poll]);

  // ─── Confirmation ─────────────────────────────────────────────────────────

  const handleConfirm = useCallback(async () => {
    setPanelState('confirming');
    setError(null);

    try {
      const payload = isEditing && editedText !== voiceLog?.redactedTranscript
        ? { editedTranscript: editedText }
        : {};

      const res = await fetch(`/api/voice-logs/${voiceLogId}/confirm`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        throw new Error(body.error?.message ?? 'Confirmation failed');
      }

      setPanelState('done');
      onConfirmed();
    } catch (err) {
      setPanelState('review');
      setError(err instanceof Error ? err.message : 'Confirmation failed — please try again');
    }
  }, [voiceLogId, editedText, isEditing, voiceLog, onConfirmed]);

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
        <div className="flex items-center gap-3">
          {panelState === 'polling' && (
            <svg className="h-5 w-5 animate-spin text-orange-500" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          )}
          {(panelState === 'review' || panelState === 'confirming') && (
            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            </div>
          )}
          {panelState === 'done' && (
            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-green-100">
              <svg className="h-3.5 w-3.5 text-green-600" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
              </svg>
            </div>
          )}
          {panelState === 'failed' && (
            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-red-100">
              <svg className="h-3.5 w-3.5 text-red-600" viewBox="0 0 20 20" fill="currentColor">
                <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
              </svg>
            </div>
          )}
          <h3 className="font-semibold text-gray-900">
            {panelState === 'polling' && 'Transcribing audio…'}
            {panelState === 'review' && 'Review redacted transcript'}
            {panelState === 'confirming' && 'Saving…'}
            {panelState === 'done' && 'Voice log confirmed'}
            {panelState === 'failed' && 'Transcription failed'}
          </h3>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          aria-label="Dismiss"
        >
          <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
          </svg>
        </button>
      </div>

      {/* Body */}
      <div className="px-6 py-5">
        {/* Polling state */}
        {panelState === 'polling' && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <p className="text-sm text-gray-500">
              Sending audio to Deepgram Nova-2 for transcription…
            </p>
            <p className="text-xs text-gray-400">This usually takes 5–15 seconds</p>
          </div>
        )}

        {/* Review state */}
        {(panelState === 'review' || panelState === 'confirming') && voiceLog && (
          <div className="space-y-4">
            {/* PHI notice */}
            {voiceLog.phiDetected && (
              <div className="flex gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <svg className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                </svg>
                <span>
                  <strong>PHI detected and redacted.</strong> Sensitive information has been
                  replaced with placeholder tokens. Review the text below for accuracy.
                </span>
              </div>
            )}

            {/* Transcript */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700">
                  Redacted transcript
                  {voiceLog.confidence !== null && (
                    <span className="ml-2 text-xs font-normal text-gray-400">
                      ({Math.round((voiceLog.confidence ?? 0) * 100)}% confidence)
                    </span>
                  )}
                </label>
                <button
                  type="button"
                  onClick={() => setIsEditing((e) => !e)}
                  className="text-xs font-medium text-orange-600 hover:text-orange-500"
                >
                  {isEditing ? 'Cancel edit' : 'Edit transcript'}
                </button>
              </div>

              {isEditing ? (
                <textarea
                  value={editedText}
                  onChange={(e) => setEditedText(e.target.value)}
                  rows={6}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                  placeholder="Correct any transcription errors…"
                />
              ) : (
                <div className="min-h-[6rem] rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-800 whitespace-pre-wrap">
                  {editedText || (
                    <span className="italic text-gray-400">
                      No transcript generated (silent audio?)
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Meta */}
            {voiceLog.audioDurationSec !== null && (
              <p className="text-xs text-gray-400">
                Duration: {Math.round(voiceLog.audioDurationSec ?? 0)}s
              </p>
            )}

            {/* Error */}
            {error && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onDismiss}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => void handleConfirm()}
                disabled={panelState === 'confirming'}
                className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
              >
                {panelState === 'confirming' ? 'Confirming…' : 'Confirm & save'}
              </button>
            </div>
          </div>
        )}

        {/* Done */}
        {panelState === 'done' && (
          <div className="py-4 text-center">
            <p className="text-sm text-gray-600">
              Voice log saved to the station record.
            </p>
            <button
              type="button"
              onClick={onDismiss}
              className="mt-3 text-sm font-medium text-orange-600 hover:text-orange-500"
            >
              Close
            </button>
          </div>
        )}

        {/* Failed */}
        {panelState === 'failed' && (
          <div className="py-4 text-center">
            <p className="text-sm text-red-600">
              {error ?? 'Transcription failed. Please re-record and try again.'}
            </p>
            <button
              type="button"
              onClick={onDismiss}
              className="mt-3 text-sm font-medium text-gray-600 hover:text-gray-500"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
