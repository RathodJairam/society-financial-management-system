import { Building2, Mail, Phone, UserCircle, Users } from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { PageContainer } from '../components/common/PageContainer';
import { Card } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import { formatShortDate } from '../utils/financialYear';

export function ResidentProfilePage() {
  const { user } = useAuth();
  const family = user?.family || null;

  return (
    <PageContainer
      title="My Profile"
      description="Your personal account details and linked flat / family information."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card
          title="Account Information"
          subtitle="Read-only profile details (contact ADMIN to request changes)"
        >
          <dl className="space-y-3.5 text-sm">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2.5">
              <dt className="flex items-center gap-2 text-slate-500">
                <UserCircle className="w-4 h-4" />
                <span>Full Name</span>
              </dt>
              <dd className="font-semibold text-slate-900 text-right">{user?.fullName || '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2.5">
              <dt className="flex items-center gap-2 text-slate-500">
                <Mail className="w-4 h-4" />
                <span>Email</span>
              </dt>
              <dd className="font-medium text-slate-800 text-right">{user?.email || '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2.5">
              <dt className="flex items-center gap-2 text-slate-500">
                <Phone className="w-4 h-4" />
                <span>Phone</span>
              </dt>
              <dd className="font-medium text-slate-800 text-right">{user?.phone || '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2.5">
              <dt className="text-slate-500">Role</dt>
              <dd className="inline-flex rounded-full bg-navy-100 px-2.5 py-0.5 text-xs font-semibold text-navy-900">
                {user?.role}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Last Login</dt>
              <dd className="text-xs text-slate-600">{formatShortDate(user?.lastLoginAt)}</dd>
            </div>
          </dl>
        </Card>

        <Card title="Linked Flat & Family" subtitle="Registered housing unit details">
          {!family ? (
            <EmptyState
              title="No family linked yet"
              description="Your account is not linked to an active family record. Ask the Society Administrator to link your user account to your flat."
            />
          ) : (
            <dl className="space-y-3.5 text-sm">
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2.5">
                <dt className="flex items-center gap-2 text-slate-500">
                  <Building2 className="w-4 h-4" />
                  <span>Flat</span>
                </dt>
                <dd className="font-bold text-slate-900">
                  {family.wing}-{family.flatNumber} ({family.flatType})
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">Floor</dt>
                <dd className="font-medium text-slate-800">{family.floorNumber}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2.5">
                <dt className="flex items-center gap-2 text-slate-500">
                  <Users className="w-4 h-4" />
                  <span>Family Head</span>
                </dt>
                <dd className="font-medium text-slate-800">{family.headName}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">Resident Type</dt>
                <dd className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  {family.residentType}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">Members</dt>
                <dd className="font-medium text-slate-800">{family.memberCount}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Move-in Date</dt>
                <dd className="text-xs text-slate-600">{formatShortDate(family.moveInDate)}</dd>
              </div>
            </dl>
          )}
        </Card>
      </div>
    </PageContainer>
  );
}
