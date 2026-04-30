import LoginForm from './login-form';

export const metadata = { title: 'Sign In — FireOS' };

export default function LoginPage({
  searchParams: _searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  return (
    <div className="flex min-h-full flex-col justify-center py-12 sm:px-6 lg:px-8 bg-gray-900">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        {/* Logo / Brand */}
        <div className="flex justify-center">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-orange-600 flex items-center justify-center">
              <svg
                className="h-8 w-8 text-white"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.362 5.214A8.252 8.252 0 0 1 12 21 8.25 8.25 0 0 1 6.038 7.047 8.287 8.287 0 0 0 9 9.601a8.983 8.983 0 0 1 3.361-6.867 8.21 8.21 0 0 0 3 2.48Z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 18a3.75 3.75 0 0 0 .495-7.468 5.99 5.99 0 0 0-1.925 3.547 5.975 5.975 0 0 1-2.133-1.001A3.75 3.75 0 0 0 12 18Z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">FireOS</h1>
              <p className="text-xs text-gray-400 leading-tight">Station Management Platform</p>
            </div>
          </div>
        </div>

        <h2 className="mt-8 text-center text-xl font-semibold leading-9 tracking-tight text-white">
          Sign in to your station
        </h2>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-[480px]">
        <div className="bg-white px-6 py-10 shadow sm:rounded-lg sm:px-12">
          <LoginForm />
        </div>

        <p className="mt-6 text-center text-sm text-gray-500">
          Having trouble?{' '}
          <a href="mailto:support@fireos.gov" className="font-semibold text-orange-600 hover:text-orange-500">
            Contact your station admin
          </a>
        </p>
      </div>
    </div>
  );
}
