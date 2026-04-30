import { cn, getStatusColorClass, formatDate, isInspectionUrgent } from '@/lib/utils';

const APPARATUS_ICONS: Record<string, string> = {
  ENGINE: '🚒',
  TRUCK_LADDER: '🪜',
  RESCUE: '🚑',
  AMBULANCE: '🚑',
  BATTALION: '🚗',
  BRUSH: '🚜',
  HAZMAT: '☣️',
  OTHER: '🚘',
};

interface Apparatus {
  id: string;
  unitDesignator: string;
  type: string;
  status: string;
  nextInspection: string | null;
}

export default function ApparatusGrid({ apparatus }: { apparatus: Apparatus[] }) {
  if (apparatus.length === 0) {
    return (
      <div className="card p-6 text-center">
        <p className="text-sm text-gray-500">No apparatus registered for this station.</p>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="px-4 py-3 border-b border-gray-100">
        <h2 className="text-sm font-semibold text-gray-900">Apparatus Status</h2>
      </div>
      <ul className="divide-y divide-gray-100">
        {apparatus.map((unit) => {
          const urgent = isInspectionUrgent(unit.nextInspection);
          return (
            <li key={unit.id} className="flex items-center gap-4 px-4 py-3">
              {/* Type icon */}
              <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-xl flex-shrink-0">
                {APPARATUS_ICONS[unit.type] ?? '🚘'}
              </div>

              {/* Designator + type */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">
                  {unit.unitDesignator}
                </p>
                <p className="text-xs text-gray-400 capitalize">
                  {unit.type.replace('_', ' ').toLowerCase()}
                </p>
              </div>

              {/* Inspection due */}
              <div className="text-right text-xs hidden sm:block">
                <p className="text-gray-400">Next inspection</p>
                <p className={cn('font-medium', urgent ? 'text-orange-600' : 'text-gray-600')}>
                  {unit.nextInspection ? formatDate(unit.nextInspection) : '—'}
                  {urgent && ' ⚠️'}
                </p>
              </div>

              {/* Status badge */}
              <span
                className={cn(
                  'status-badge',
                  getStatusColorClass(unit.status),
                )}
              >
                {unit.status.replace('_', ' ')}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
