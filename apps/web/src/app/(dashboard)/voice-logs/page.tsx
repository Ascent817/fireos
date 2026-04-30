'use client';

/**
 * Voice Logs page — the primary interface for recording and reviewing voice logs.
 *
 * This is a Client Component because it needs:
 *   - MediaRecorder API (browser-only)
 *   - Polling for transcription status
 *   - Dynamic list refresh after confirm
 *
 * The page manages three panels:
 *   1. "Record New" section — category picker + VoiceRecorder widget
 *   2. Active confirm panel — TranscriptConfirm once upload succeeds
 *   3. Voice log list — filterable, shows status badges
 */

import { useCallback, useEffect, useState } from 'react';
import { VoiceRecorder } from '@/components/voice/voice-recorder';
import { TranscriptConfirm } from '@/components/voice/transcript-confirm';

// ─── Types ────────────────────────────────────────────────────────────────────

interface VoiceLogSummary {
  id: string;
  category: string;
  priority: string;
  status: string;
  redactedTranscript: string | null;
  editedTranscript: string | null;
  phiDetected: boolean;
  audioDurationSec: number | null;
  confirmedAt: string | null;
  recordedAt: string;
  user: { firstName: string; lastName: string; badgeNumber: string | null };
  apparatus: { unitDesignator: string } | null;
}

type CategoryOption = {
  value: string;
  label: string;
};

const CATEGORY_OPTIONS: CategoryOption[] = [
  { value: 'APPARATUS_CHECK', label: 'Apparatus Check' },
  { value: 'MAINTENANCE_ISSUE', label: 'Maintenance Issue' },
  { value: 'SHIFT_MEMO', label: 'Shift Memo' },
  { value: 'SAFETY_CONCERN', label: 'Safety Concern' },
  { value: 'INVENTORY_NOTE', label: 'Inventory Note' },
  { value: 'GENERAL', label: 'General' },
];

// ─── Status helpers ───────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDING: 'bg-gray-100 text-gray-600',
    TRANSCRIBING: 'bg-blue-50 text-blue-700',
    REVIEW: 'bg-amber-50 text-amber-700',
    CONFIRMED: 'bg-green-50 text-green-700',
    FAILED: 'bg-red-50 text-red-700',
  };
  const labels: Record<string, string> = {
    PENDING: 'Pending',
    TRANSCRIBING: 'Transcribing…',
    REVIEW: 'Awaiting review',
    CONFIRMED: 'Confirmed',
    FAILED: 'Failed',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] ?? 'bg-gray-100 text-gray-600'}`}
    >
      {labels[status] ?? status}
    </span>
  );
}

function PriorityDot({ priority }: { priority: string }) {
  const colors: Record<string, string> = {
    LOW: 'bg-gray-300',
    NORMAL: 'bg-blue-400',
    HIGH: 'bg-amber-400',
    CRITICAL: 'bg-red-500',
  };
  return (
    <span
      className={`inline-block h-2 w-2 rounded-full ${colors[priority] ?? 'bg-gray-300'}`}
      title={priority}
    />
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDurationLabel(secs: number | null) {
  if (!secs) return null;
  const m = Math.floor(secs / 60);
  const s = Math.round(secs % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function VoiceLogsPage() {
  const [logs, setLogs] = useState<VoiceLogSummary[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(true);
  const [logsError, setLogsError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState('GENERAL');
  const [filterStatus, setFilterStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [pendingConfirmId, setPendingConfirmId] = useState<string | null>(null);
  const [recorderError, setRecorderError] = useState<string | null>(null);

  // ─── Fetch Logs ─────────────────────────────────────────────────────────────

  const fetchLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    setLogsError(null);
    try {
      const params = new URLSearchParams();
      if (filterStatus) params.set('status', filterStatus);
      if (searchQuery) params.set('search', searchQuery);

      const res = await fetch(`/api/voice-logs?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const body = (await res.json()) as { data?: VoiceLogSummary[] } & { data: VoiceLogSummary[] };
      // API wraps in TransformInterceptor: { data: { data: [...], meta: {...} } }
      const innerData = (body.data as unknown as { data?: VoiceLogSummary[] })?.data ?? body.data ?? [];
      setLogs(Array.isArray(innerData) ? innerData : []);
    } catch {
      setLogsError('Could not load voice logs');
    } finally {
      setIsLoadingLogs(false);
    }
  }, [filterStatus, searchQuery]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  // ─── Handlers ───────────────────────────────────────────────────────────────

  const handleUploaded = useCallback((id: string) => {
    setRecorderError(null);
    setPendingConfirmId(id);
  }, []);

  const handleConfirmed = useCallback(() => {
    setPendingConfirmId(null);
    void fetchLogs(); // Refresh the list
  }, [fetchLogs]);

  const handleDismiss = useCallback(() => {
    setPendingConfirmId(null);
    void fetchLogs();
  }, [fetchLogs]);

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Voice Logs</h1>
        <p className="mt-1 text-sm text-gray-500">
          Record, transcribe, and confirm shift notes, apparatus checks, and maintenance issues.
        </p>
      </div>

      {/* ── Record New ────────────────────────────────────────────────────── */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-base font-semibold text-gray-900">Record new log</h2>

        {/* Category picker */}
        <div className="mb-6">
          <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-2">
            Category
          </label>
          <select
            id="category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full max-w-xs rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Recorder widget */}
        <VoiceRecorder
          category={selectedCategory}
          onUploaded={handleUploaded}
          onError={setRecorderError}
        />

        {recorderError && (
          <p className="mt-4 text-center text-sm text-red-600">{recorderError}</p>
        )}

        <p className="mt-4 text-center text-xs text-gray-400">
          Your recording is transcribed by Deepgram Nova-2.{' '}
          <span className="font-medium text-amber-600">
            PHI is automatically detected and redacted before storage.
          </span>{' '}
          You will review the redacted transcript before it is saved.
        </p>
      </div>

      {/* ── Transcript Confirm (appears after upload) ──────────────────── */}
      {pendingConfirmId && (
        <TranscriptConfirm
          voiceLogId={pendingConfirmId}
          onConfirmed={handleConfirmed}
          onDismiss={handleDismiss}
        />
      )}

      {/* ── Log List ──────────────────────────────────────────────────────── */}
      <div>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="text-base font-semibold text-gray-900">Station logs</h2>

          {/* Filters */}
          <div className="ml-auto flex gap-2">
            <input
              type="search"
              placeholder="Search confirmed transcripts…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-52 rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            >
              <option value="">All statuses</option>
              <option value="REVIEW">Awaiting review</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>
        </div>

        {/* List */}
        {isLoadingLogs ? (
          <div className="flex items-center justify-center py-12 text-gray-400">
            <svg className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className="ml-2 text-sm">Loading logs…</span>
          </div>
        ) : logsError ? (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{logsError}</div>
        ) : logs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 py-16 text-center">
            <svg
              className="mx-auto h-10 w-10 text-gray-300"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
            </svg>
            <p className="mt-3 text-sm font-medium text-gray-500">No voice logs yet</p>
            <p className="mt-1 text-xs text-gray-400">
              Record your first voice log using the microphone above
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white shadow-sm">
            {logs.map((log) => (
              <div key={log.id} className="px-5 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    {/* Meta row */}
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <PriorityDot priority={log.priority} />
                      <span className="text-xs font-medium text-gray-600">
                        {CATEGORY_OPTIONS.find((c) => c.value === log.category)?.label ??
                          log.category}
                      </span>
                      {log.apparatus && (
                        <span className="text-xs text-gray-400">
                          · {log.apparatus.unitDesignator}
                        </span>
                      )}
                      <StatusBadge status={log.status} />
                      {log.phiDetected && (
                        <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">
                          PHI redacted
                        </span>
                      )}
                    </div>

                    {/* Transcript */}
                    <p className="text-sm text-gray-800 line-clamp-2">
                      {log.editedTranscript ??
                        log.redactedTranscript ?? (
                          <span className="italic text-gray-400">
                            {log.status === 'PENDING' || log.status === 'TRANSCRIBING'
                              ? 'Transcribing…'
                              : log.status === 'FAILED'
                              ? 'Transcription failed'
                              : 'No transcript'}
                          </span>
                        )}
                    </p>

                    {/* Footer */}
                    <div className="mt-2 flex items-center gap-3 text-xs text-gray-400">
                      <span>
                        {log.user.firstName} {log.user.lastName}
                        {log.user.badgeNumber && ` · Badge ${log.user.badgeNumber}`}
                      </span>
                      <span>·</span>
                      <span>{formatDate(log.recordedAt)}</span>
                      {log.audioDurationSec && (
                        <>
                          <span>·</span>
                          <span>{formatDurationLabel(log.audioDurationSec)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Review action for REVIEW-status logs */}
                  {log.status === 'REVIEW' && !pendingConfirmId && (
                    <button
                      type="button"
                      onClick={() => setPendingConfirmId(log.id)}
                      className="flex-shrink-0 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                    >
                      Review
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
