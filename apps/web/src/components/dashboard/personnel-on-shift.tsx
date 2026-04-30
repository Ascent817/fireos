const RANK_ABBREV: Record<string, string> = {
  FIREFIGHTER: 'FF',
  ENGINEER: 'ENG',
  CAPTAIN: 'CAPT',
  BATTALION_CHIEF: 'BC',
  CHIEF: 'CHIEF',
};

interface Personnel {
  id: string;
  firstName: string;
  lastName: string;
  rank: string;
  role: string;
}

export default function PersonnelOnShift({ personnel }: { personnel: Personnel[] }) {
  return (
    <div className="card">
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-900">Personnel on Shift</h2>
        <span className="text-xs text-gray-400">{personnel.length} on duty</span>
      </div>

      {personnel.length === 0 ? (
        <div className="px-4 py-6 text-center">
          <p className="text-sm text-gray-400">No active shift</p>
        </div>
      ) : (
        <ul className="divide-y divide-gray-100">
          {personnel.map((person) => (
            <li key={person.id} className="flex items-center gap-3 px-4 py-2.5">
              {/* Avatar initial */}
              <div className="h-8 w-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                <span className="text-xs font-semibold text-orange-700">
                  {person.firstName[0]}{person.lastName[0]}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {person.firstName} {person.lastName}
                </p>
              </div>
              <span className="text-xs font-medium text-gray-500 bg-gray-100 rounded px-1.5 py-0.5 flex-shrink-0">
                {RANK_ABBREV[person.rank] ?? person.rank}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
