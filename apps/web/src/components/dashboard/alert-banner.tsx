interface AlertBannerProps {
  outOfServiceCount: number;
  expiringAssetsCount: number;
}

export default function AlertBanner({ outOfServiceCount, expiringAssetsCount }: AlertBannerProps) {
  const alerts: string[] = [];
  if (outOfServiceCount > 0)
    alerts.push(`${outOfServiceCount} apparatus out of service`);
  if (expiringAssetsCount > 0)
    alerts.push(`${expiringAssetsCount} asset${expiringAssetsCount > 1 ? 's' : ''} due for inspection within 30 days`);

  if (alerts.length === 0) return null;

  return (
    <div className="rounded-md bg-red-50 border border-red-200 p-4">
      <div className="flex items-start gap-3">
        <svg
          className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5"
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
            clipRule="evenodd"
          />
        </svg>
        <div>
          <h3 className="text-sm font-semibold text-red-800">Attention Required</h3>
          <ul className="mt-1 space-y-0.5">
            {alerts.map((alert) => (
              <li key={alert} className="text-sm text-red-700">
                {alert}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
