import { CalendarClock, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { PageContainer } from '../components/common/PageContainer';
import { Card } from '../components/ui/Card';
import { fetchResidentActivities } from '../services/activityService';
import { formatShortDate } from '../utils/financialYear';

const STATUS_BADGE = {
  PLANNED: 'bg-slate-100 text-slate-700',
  ONGOING: 'bg-sky-50 text-sky-700',
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  CANCELLED: 'bg-rose-50 text-rose-700',
};

export function SocietyActivitiesPage() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchResidentActivities({ page: 1, limit: 20 });
      setActivities(res?.data?.activities || []);
    } catch (err) {
      setError(err?.message || 'Unable to load society activities.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadActivities();
    });
    return () => {
      active = false;
    };
  }, [loadActivities]);

  return (
    <PageContainer
      title="Society Activities"
      description="Approved upcoming and recent events organized by the society committee."
      actions={
        <button
          type="button"
          onClick={loadActivities}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      }
    >
      {error && (
        <ErrorMessage
          title="Unable to load activities"
          message={error}
          onRetry={loadActivities}
        />
      )}

      {loading ? (
        <Card>
          <LoadingSpinner label="Loading society activities..." />
        </Card>
      ) : activities.length === 0 ? (
        <Card>
          <EmptyState
            title="No approved society activities yet"
            description="Approved society meetings and community events will appear here."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activities.map((a) => (
            <Card key={a.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">{a.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>
                      {formatShortDate(a.activityDate)} • FY {a.financialYear}
                    </span>
                  </p>
                </div>
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0 ${
                    STATUS_BADGE[a.status] || 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {a.status}
                </span>
              </div>
              {a.description && (
                <p className="text-xs text-slate-600 mt-3 leading-relaxed">{a.description}</p>
              )}
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
