import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Milk, Lock, Mail } from 'lucide-react';
import { post } from '../../utils/apihandler';
import { CRM_ENDPOINTS } from '../../constants/api';
import { ADMIN_USER_KEY, TOKEN_KEY } from '../../utils/constants';

interface LoginResponse {
  token?: string;
  accessToken?: string;
  admin?: { email: string; name?: string };
}

export function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('ops@morningpail.in');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await post<LoginResponse>(
        CRM_ENDPOINTS.AUTH_LOGIN,
        {
          email: email.trim(),
          password,
        },
        { timeout: 60000 },
      );
      const token = res.token || res.accessToken;
      if (!token) {
        throw new Error('No token returned from server');
      }
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(
        ADMIN_USER_KEY,
        JSON.stringify(res.admin || { email: email.trim() }),
      );
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Invalid credentials or server unavailable.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-fresh-blue text-white shadow-xs">
            <Milk className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-ink">MorningPail Admin</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Sign in to manage daily milk deliveries
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-error/20 bg-error-container px-3.5 py-2.5 text-xs font-medium text-on-error-container">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ops@morningpail.in"
                required
                className="w-full rounded-lg border border-border bg-surface py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-outline focus:border-fresh-blue focus:outline-none focus:ring-2 focus:ring-fresh-blue/20"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className="w-full rounded-lg border border-border bg-surface py-2.5 pl-9 pr-10 text-sm text-ink placeholder:text-outline focus:border-fresh-blue focus:outline-none focus:ring-2 focus:ring-fresh-blue/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-ink"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white transition hover:bg-fresh-blue disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>

          {loading && (
            <p className="text-center text-xs font-medium text-ink-muted">
              Server is waking up, please wait
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
