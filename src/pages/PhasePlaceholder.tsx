import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge, PublicIdBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { getDisplayName } from '@/lib/format';

export function PhasePlaceholder({
  title,
  phase,
  description,
}: {
  title: string;
  phase: string;
  description: string;
}) {
  const { user, refreshSession, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const updated = await refreshSession();
      if (updated) {
        showToast(`Session active for ${updated.publicId}`, 'success');
      } else {
        showToast('No active session found.', 'info');
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      showToast('Logged out successfully.', 'success');
      navigate('/login');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-light px-4 py-12">
      <Card className="w-full max-w-xl space-y-5">
        <div className="space-y-2 text-center">
          <div className="flex items-center justify-center gap-2">
            <Badge tone="green">{phase}</Badge>
            {user && <PublicIdBadge publicId={user.publicId} />}
          </div>
          <h1 className="text-2xl font-semibold text-brand-deep">{title}</h1>
          <p className="text-sm text-slate-600">{description}</p>
        </div>

        {/* Active Session Test Card */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Session (GET /auth/session)
            </span>
            <Badge tone={user ? 'green' : 'neutral'}>
              {user ? 'Authenticated' : 'Signed Out'}
            </Badge>
          </div>

          {user ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-white p-2.5 border border-slate-100">
                  <span className="block text-slate-400">Name</span>
                  <span className="font-semibold text-slate-800">{getDisplayName(user)}</span>
                </div>
                <div className="rounded-lg bg-white p-2.5 border border-slate-100">
                  <span className="block text-slate-400">Public ID</span>
                  <span className="font-mono font-semibold text-brand-primary">
                    {user.publicId}
                  </span>
                </div>
                <div className="rounded-lg bg-white p-2.5 border border-slate-100">
                  <span className="block text-slate-400">Role / Status</span>
                  <span className="font-semibold text-slate-800">
                    {user.role} • {user.status}
                  </span>
                </div>
                <div className="rounded-lg bg-white p-2.5 border border-slate-100">
                  <span className="block text-slate-400">Contact</span>
                  <span className="truncate block font-medium text-slate-700">
                    {user.email || user.phone || '—'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  isLoading={isRefreshing}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={handleRefresh}
                >
                  Refresh Session
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  isLoading={isLoggingOut}
                  leftIcon={<LogOut className="h-3.5 w-3.5" />}
                  onClick={handleLogout}
                >
                  Log Out
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span>Sign in or register to inspect your live session token and publicId.</span>
              <div className="flex gap-2">
                <Link
                  to="/login"
                  className="rounded-lg bg-brand-primary px-3 py-1.5 font-medium text-white"
                >
                  Sign In
                </Link>
                <Link
                  to="/get-started"
                  className="rounded-lg border border-brand-primary/30 bg-white px-3 py-1.5 font-medium text-brand-primary"
                >
                  Get Started
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Route Quick Links */}
        <div className="flex flex-wrap justify-center gap-2 pt-1 text-xs">
          <Link to="/" className="rounded-lg bg-brand-primary px-3 py-1.5 font-medium text-white">
            Marketplace Home
          </Link>
          <Link
            to="/get-started"
            className="rounded-lg border border-brand-primary/30 px-3 py-1.5 font-medium text-brand-primary"
          >
            Get Started
          </Link>
          <Link
            to="/login"
            className="rounded-lg border border-brand-primary/30 px-3 py-1.5 font-medium text-brand-primary"
          >
            Login
          </Link>
          <Link
            to="/cart"
            className="rounded-lg border border-brand-primary/30 px-3 py-1.5 font-medium text-brand-primary"
          >
            Cart
          </Link>
          <Link
            to="/buyer"
            className="rounded-lg border border-brand-primary/30 px-3 py-1.5 font-medium text-brand-primary"
          >
            Buyer Portal
          </Link>
          <Link
            to="/admin"
            className="rounded-lg border border-brand-primary/30 px-3 py-1.5 font-medium text-brand-primary"
          >
            Admin Portal
          </Link>
          <Link
            to="/aggregator"
            className="rounded-lg border border-brand-primary/30 px-3 py-1.5 font-medium text-brand-primary"
          >
            Aggregator
          </Link>
        </div>
      </Card>
    </div>
  );
}
