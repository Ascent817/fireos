'use client';

/**
 * Handover page — digital shift handover management.
 *
 * Shows:
 *   1. Current active shift status + personnel
 *   2. Recent shifts with handover status
 *   3. Incoming handovers awaiting the current user's sign-off
 */

import { useCallback, useEffect, useState } from 'react';

interface ShiftSummary {
  id: string;
  shiftLabel: string;
  status: string;
  startTime: string;
  endTime: string | null;
  assignments: Array<{ user: { firstName: string; lastName: string; rank: string } }>;
  handover: { id: string; status: string; completedAt: string | null } | null;
  _count: { voiceLogs: number };
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    ACTIVE: 'bg-green-50 text-green-700 ring-1 ring-green-200',
    COMPLETED: 'bg-gray-100 text-gray-600',
    CANCELLED: 'bg-red-50 text-red-700',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        styles[status] ?? 'bg-gray-100 text-gray-600'
      }`}
    >
      {status === 'ACTIVE' && (
        <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
      )}
      {status}
    </span>
  );
}

function HandoverBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-xs text-gray-400">No handover</span>;
  const styles: Record<string, string> = {
    PENDING: 'bg-amber-50 text-amber-700',
    COMPLETED: 'bg-green-50 text-green-700',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        styles[status] ?? 'bg-gray-100 text-gray-600'
      }`}
    >
      Handover: {status}
    </span>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function HandoverPage() {
  const [shifts, setShifts] = useState<ShiftSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchShifts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/shifts?limit=10');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as {
        data?: { data?: ShiftSummary[] } | ShiftSummary[];
      };
      // Handle nested TransformInterceptor wrapping
      const inner =
        (body.data as { data?: ShiftSummary[] })?.data ?? (body.data as ShiftSummary[]) ?? [];
      setShifts(Array.isArray(inner) ? inner : []);
    } catch {
      setError('Could not load shifts');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchShifts();
  }, [fetchShifts]);

  const activeShift = shifts.find((s) => s.status === 'ACTIVE');

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Shift Handover</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage shift handovers — start/end shifts, create handover packets, and sign off as
          incoming crew.
        </p>
      </div>

      {/* Active shift card */}
      {activeShift ? (
        <div className="rounded-xl border border-green-200 bg-green-50 p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3">
                <StatusBadge status="ACTIVE" />
                <h2 className="text-lg font-semibold text-gray-900">{activeShift.shiftLabel}</h2>
              </div>
              <p className="mt-1 text-sm text-gray-600">
                Started {formatDate(activeShift.startTime)}
              </p>
              <p className="mt-2 text-sm text-gray-600">
                <span className="font-medium">{activeShift.assignments.length}</span> personnel ·{' '}
                <span className="font-medium">{activeShift._count.voiceLogs}</span> voice logs
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {activeShift.assignments.slice(0, 4).map((a, i) => (
                <div
                  key={i}
                  className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm shadow-sm"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
                  <span className="font-medium text-gray-800">
                    {a.user.firstName} {a.user.lastName}
                  </span>
                  <span className="text-gray-400 text-xs">{a.user.rank}</span>
                </div>
              ))}
              {activeShift.assignments.length > 4 && (
                <span className="text-sm text-gray-500">
                  +{activeShift.assignments.length - 4} more
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-6 text-center">
          <p className="text-sm text-gray-500 font-medium">No active shift</p>
          <p className="text-xs text-gray-400 mt-1">
            Officers can start a new shift from the API or station management.
          </p>
        </div>
      )}

      {/* Shift history */}
      <div>
        <h2 className="text-base font-semibold text-gray-900 mb-4">Recent shifts</h2>

        {isLoading ? (
          <div className="flex items-center justify-center py-10 text-gray-400">
            <svg className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
            <span className="ml-2 text-sm">Loading shifts…</span>
          </div>
        ) : error ? (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        ) : shifts.filter((s) => s.status !== 'ACTIVE').length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 py-12 text-center">
            <p className="text-sm text-gray-400">No completed shifts yet</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white shadow-sm">
            {shifts
              .filter((s) => s.status !== 'ACTIVE')
              .map((shift) => (
                <div key={shift.id} className="px-5 py-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-gray-900">{shift.shiftLabel}</span>
                        <StatusBadge status={shift.status} />
                        <HandoverBadge status={shift.handover?.status ?? null} />
                      </div>
                      <p className="text-xs text-gray-500">
                        {formatDate(shift.startTime)}
                        {shift.endTime && ` → ${formatDate(shift.endTime)}`}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {shift.assignments.length} personnel · {shift._count.voiceLogs} voice logs
                      </p>
                    </div>

                    {/* Action: create handover if completed and none exists */}
                    {shift.status === 'COMPLETED' && !shift.handover && (
                      <span className="text-xs text-amber-600 font-medium">
                        Handover not created
                      </span>
                    )}
                    {shift.handover?.status === 'PENDING' && (
                      <span className="text-xs text-amber-600 font-medium">Awaiting sign-offs</span>
                    )}
                    {shift.handover?.status === 'COMPLETED' && (
                      <svg
                        className="h-5 w-5 text-green-500"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Info note */}
      <div className="rounded-xl bg-blue-50 px-5 py-4 text-sm text-blue-800">
        <p className="font-semibold mb-1">How handovers work</p>
        <ol className="list-decimal list-inside space-y-1 text-blue-700">
          <li>Outgoing officer ends the shift and creates a handover packet</li>
          <li>The system auto-generates a summary from confirmed voice logs and active memos</li>
          <li>Each incoming crew member reviews and signs off individually</li>
          <li>Once all crew sign off, the handover is marked Complete</li>
        </ol>
      </div>
    </div>
  );
}
