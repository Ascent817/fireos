'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

type Step = 'credentials' | 'mfa';

export default function LoginForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [step, setStep] = useState<Step>('credentials');
  const [sessionToken, setSessionToken] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Credentials step
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // MFA step
  const [totpCode, setTotpCode] = useState('');

  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        const json = (await res.json()) as {
          requiresMfa?: boolean;
          sessionToken?: string;
          error?: string;
        };

        if (!res.ok) {
          setError(json.error ?? 'Invalid credentials');
          return;
        }

        if (json.requiresMfa && json.sessionToken) {
          setSessionToken(json.sessionToken);
          setStep('mfa');
        } else {
          // MFA not required — already authenticated
          router.push('/station');
          router.refresh();
        }
      } catch {
        setError('Unable to connect to the server. Please try again.');
      }
    });
  }

  async function handleMfaSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const res = await fetch('/api/auth/mfa/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionToken, totpCode }),
        });

        const json = (await res.json()) as { error?: string };

        if (!res.ok) {
          setError(json.error ?? 'Invalid MFA code');
          setTotpCode('');
          return;
        }

        router.push('/station');
        router.refresh();
      } catch {
        setError('Unable to verify MFA. Please try again.');
      }
    });
  }

  if (step === 'mfa') {
    return (
      <form onSubmit={handleMfaSubmit} className="space-y-6">
        <div className="text-center">
          <div className="mx-auto w-14 h-14 bg-orange-100 rounded-full flex items-center justify-center mb-4">
            <svg className="w-7 h-7 text-orange-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 0 0 6 3.75v16.5a2.25 2.25 0 0 0 2.25 2.25h7.5A2.25 2.25 0 0 0 18 20.25V3.75a2.25 2.25 0 0 0-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 8.25h3m-3 3h3m-3 3h3" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Authenticator Code</h3>
          <p className="mt-1 text-sm text-gray-500">
            Enter the 6-digit code from your authenticator app
          </p>
        </div>

        {error && (
          <div className="rounded-md bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="totp" className="label">
            Verification code
          </label>
          <input
            id="totp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder="000000"
            value={totpCode}
            onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
            className="input mt-2 text-center text-2xl tracking-[0.5em] font-mono"
            autoFocus
            required
          />
        </div>

        <button type="submit" className="btn-primary w-full" disabled={isPending || totpCode.length !== 6}>
          {isPending ? 'Verifying...' : 'Verify'}
        </button>

        <button
          type="button"
          className="w-full text-sm text-gray-500 hover:text-gray-700"
          onClick={() => { setStep('credentials'); setError(null); setTotpCode(''); }}
        >
          Back to sign in
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleCredentialsSubmit} className="space-y-6">
      {error && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">
          {error}
        </div>
      )}

      <div>
        <label htmlFor="email" className="label">
          Email address
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input mt-2"
          required
        />
      </div>

      <div>
        <label htmlFor="password" className="label">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="input mt-2"
          required
        />
      </div>

      <button type="submit" className="btn-primary w-full" disabled={isPending}>
        {isPending ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  );
}
