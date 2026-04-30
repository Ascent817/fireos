import { requireAuth } from '@/lib/auth';
import { stationsApi, memosApi, assetsApi } from '@/lib/api-client';
import ApparatusGrid from '@/components/dashboard/apparatus-grid';
import MemosList from '@/components/dashboard/memos-list';
import StationHeader from '@/components/dashboard/station-header';
import PersonnelOnShift from '@/components/dashboard/personnel-on-shift';
import AlertBanner from '@/components/dashboard/alert-banner';

export const metadata = { title: 'Station Dashboard — FireOS' };

export default async function StationPage() {
  const { user, token } = await requireAuth();

  if (!user.stationId) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">You are not assigned to a station.</p>
        <p className="text-sm text-gray-400 mt-1">Contact your system administrator.</p>
      </div>
    );
  }

  // Fetch all dashboard data in parallel on the server
  const [dashboard, memos, expiringAssets] = await Promise.all([
    stationsApi.getDashboard(user.stationId, token),
    memosApi.list(token),
    assetsApi.listExpiring(token),
  ]);

  const hasAlerts = expiringAssets.length > 0 || dashboard.apparatus.some((a) => a.status === 'OUT_OF_SERVICE');

  return (
    <div className="space-y-6">
      <StationHeader station={dashboard.station} />

      {hasAlerts && (
        <AlertBanner
          outOfServiceCount={dashboard.apparatus.filter((a) => a.status === 'OUT_OF_SERVICE').length}
          expiringAssetsCount={expiringAssets.length}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Apparatus Status — full width on mobile, 2/3 on desktop */}
        <div className="lg:col-span-2">
          <ApparatusGrid apparatus={dashboard.apparatus} />
        </div>

        {/* Sidebar: Personnel + Quick Stats */}
        <div className="space-y-6">
          <PersonnelOnShift personnel={dashboard.personnelOnShift} />

          {/* Quick Stats */}
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Quick Stats</h3>
            <dl className="space-y-2">
              <div className="flex justify-between text-sm">
                <dt className="text-gray-500">Active Memos</dt>
                <dd className="font-medium text-gray-900">{dashboard.activeMemosCount}</dd>
              </div>
              <div className="flex justify-between text-sm">
                <dt className="text-gray-500">Assets Due Inspection</dt>
                <dd className={`font-medium ${expiringAssets.length > 0 ? 'text-orange-600' : 'text-gray-900'}`}>
                  {expiringAssets.length}
                </dd>
              </div>
              <div className="flex justify-between text-sm">
                <dt className="text-gray-500">Current Shift</dt>
                <dd className="font-medium text-gray-900">
                  {dashboard.currentShiftId ? 'Active' : 'None'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Station Memos */}
      <MemosList memos={memos} />
    </div>
  );
}
