import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Shield, UserCheck } from 'lucide-react';
import { authService, extractApiError, type UserProfile } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormField, TextInput } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

export function SettingsPage() {
  const { logout } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const loadProfile = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await authService.me();
      setProfile(data);
    } catch (err) {
      setLoadError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
  }, []);

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('Validation error', 'New password and confirmation do not match.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmPasswordChange = async () => {
    setSavingPassword(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setConfirmOpen(false);
      toast.success('Password updated', 'Your administrator password has been changed.');
    } catch (err) {
      toast.error('Update failed', extractApiError(err));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="Administration"
        title="Settings"
        description="Manage your administrator profile, password security, and active session."
      />

      {loading ? (
        <LoadingState message="Loading administrator profile..." />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={loadProfile} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader
              title="Administrator Profile"
              subtitle="Loaded from protected /api/auth/me endpoint"
              action={<UserCheck className="h-4 w-4 text-blue-600" />}
            />
            <CardContent className="space-y-4 text-sm">
              <div>
                <div className="text-xs text-slate-500">Full Name</div>
                <div className="font-semibold text-slate-900 mt-0.5">{profile?.fullName}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Email</div>
                <div className="font-medium text-slate-800 mt-0.5">{profile?.email}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1">Roles</div>
                <div className="flex gap-2">
                  {profile?.roles.map((r) => (
                    <StatusBadge key={r} status={r} />
                  ))}
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500 inline-flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-emerald-600" />
                  Single-user JWT authentication active
                </span>
                <Button variant="secondary" size="sm" onClick={() => void logout({ reason: 'manual' })}>
                  Sign Out
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title="Change Password"
              subtitle="Secured with ASP.NET Core Identity PBKDF2 hashing"
              action={<KeyRound className="h-4 w-4 text-slate-500" />}
            />
            <CardContent>
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <FormField label="Current Password" htmlFor="current-pwd" required>
                  <TextInput
                    id="current-pwd"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </FormField>

                <FormField
                  label="New Password"
                  htmlFor="new-pwd"
                  required
                  hint="Minimum 8 characters with uppercase, lowercase, and a digit."
                >
                  <TextInput
                    id="new-pwd"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </FormField>

                <FormField label="Confirm New Password" htmlFor="confirm-pwd" required>
                  <TextInput
                    id="confirm-pwd"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </FormField>

                <div className="flex justify-end">
                  <Button type="submit" size="md">
                    Update Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm password change"
        message="Are you sure you want to update your administrator password?"
        confirmLabel="Update Password"
        onConfirm={handleConfirmPasswordChange}
        onCancel={() => setConfirmOpen(false)}
        loading={savingPassword}
      />
    </div>
  );
}
