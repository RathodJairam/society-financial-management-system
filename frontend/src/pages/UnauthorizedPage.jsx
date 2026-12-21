import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageContainer } from '../components/common/PageContainer';
import { Card } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import { getDefaultRouteForRole } from '../utils/roles';

export function UnauthorizedPage() {
  const { role } = useAuth();
  const homePath = getDefaultRouteForRole(role);

  return (
    <PageContainer title="Access Restricted">
      <Card>
        <div className="flex flex-col items-center justify-center text-center py-10 px-4">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            You do not have permission to view this page
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md">
            Your current role (<span className="font-medium text-slate-700">{role}</span>) does not
            have access to this module.
          </p>
          <Link
            to={homePath}
            className="mt-5 inline-flex items-center rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 transition-colors"
          >
            Return to Home
          </Link>
        </div>
      </Card>
    </PageContainer>
  );
}
