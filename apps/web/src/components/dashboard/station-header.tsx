import { formatDateTime } from '@/lib/utils';

interface StationHeaderProps {
  station: {
    id: string;
    name: string;
    stationNumber: string;
  };
}

export default function StationHeader({ station }: StationHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{station.name}</h1>
        <p className="mt-1 text-sm text-gray-500">
          Station #{station.stationNumber} &bull; Last updated: {formatDateTime(new Date().toISOString())}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-sm font-medium text-green-700 ring-1 ring-green-600/20">
          <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
          Live
        </span>
      </div>
    </div>
  );
}
