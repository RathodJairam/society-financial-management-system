import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Megaphone,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { PageContainer } from '../components/common/PageContainer';
import { Toast } from '../components/common/Toast';
import { NotificationFilters } from '../components/notifications/NotificationFilters';
import { NotificationPreferences } from '../components/notifications/NotificationPreferences';
import { Card } from '../components/ui/Card';
import { useAuth } from '../hooks/useAuth';
import {
  createAnnouncement,
  fetchAnnouncements,
  fetchNotificationDeliveryStatus,
  fetchNotificationPreferences,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  sendTestNotification,
  updateNotificationPreferences,
} from '../services/notificationService';
import { ROLES } from '../utils/roles';

const TARGET_ROLE_OPTIONS = [
  { value: 'ALL', label: 'All Society Users' },
  { value: ROLES.RESIDENT, label: 'Residents Only' },
  { value: ROLES.COMMITTEE_MEMBER, label: 'Committee Members Only' },
  { value: ROLES.TREASURER, label: 'Treasurers Only' },
  { value: ROLES.ADMIN, label: 'Admins Only' },
];

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationsPage() {
  const { role } = useAuth();
  const canPublish = role === ROLES.ADMIN || role === ROLES.TREASURER;

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [notifPage, setNotifPage] = useState(1);
  const [notifPagination, setNotifPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [notifLoading, setNotifLoading] = useState(true);
  const [notifError, setNotifError] = useState('');

  const [preferences, setPreferences] = useState({
    inAppEnabled: true,
    emailEnabled: true,
    maintenanceReminders: true,
  });
  const [prefsLoading, setPrefsLoading] = useState(true);
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [deliveryStatus, setDeliveryStatus] = useState(null);
  const [sendingTest, setSendingTest] = useState(false);

  const [announcements, setAnnouncements] = useState([]);
  const [annPage, setAnnPage] = useState(1);
  const [annPagination, setAnnPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [annLoading, setAnnLoading] = useState(true);
  const [annError, setAnnError] = useState('');

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetRole, setTargetRole] = useState('ALL');
  const [publishing, setPublishing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [toast, setToast] = useState(null);

  const loadNotifications = useCallback(async (page, onlyUnread, category) => {
    setNotifLoading(true);
    setNotifError('');
    try {
      const res = await fetchNotifications({ page, limit: 10, unreadOnly: onlyUnread, category });
      const data = res?.data;
      setNotifications(data?.notifications || []);
      setUnreadCount(Number(data?.unreadCount || 0));
      setNotifPagination(data?.pagination || { page, limit: 10, total: 0, totalPages: 0 });
    } catch (err) {
      setNotifError(err?.message || 'Failed to load notifications.');
    } finally {
      setNotifLoading(false);
    }
  }, []);

  const loadPreferences = useCallback(async () => {
    setPrefsLoading(true);
    try {
      const [prefRes, delivRes] = await Promise.all([
        fetchNotificationPreferences(),
        canPublish ? fetchNotificationDeliveryStatus().catch(() => null) : Promise.resolve(null),
      ]);
      if (prefRes?.data) setPreferences(prefRes.data);
      if (delivRes?.data) setDeliveryStatus(delivRes.data);
    } catch {
      // Keep default preference toggles if fetch fails
    } finally {
      setPrefsLoading(false);
    }
  }, [canPublish]);

  const loadAnnouncements = useCallback(async (page) => {
    setAnnLoading(true);
    setAnnError('');
    try {
      const res = await fetchAnnouncements({ page, limit: 10 });
      const data = res?.data;
      setAnnouncements(data?.announcements || []);
      setAnnPagination(data?.pagination || { page, limit: 10, total: 0, totalPages: 0 });
    } catch (err) {
      setAnnError(err?.message || 'Failed to load announcements.');
    } finally {
      setAnnLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadNotifications(notifPage, unreadOnly, categoryFilter);
    });
    return () => {
      active = false;
    };
  }, [notifPage, unreadOnly, categoryFilter, loadNotifications]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadPreferences();
    });
    return () => {
      active = false;
    };
  }, [loadPreferences]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAnnouncements(annPage);
    });
    return () => {
      active = false;
    };
  }, [annPage, loadAnnouncements]);

  async function handleSavePreferences() {
    setPrefsSaving(true);
    try {
      const res = await updateNotificationPreferences({
        inAppEnabled: preferences.inAppEnabled,
        emailEnabled: preferences.emailEnabled,
        maintenanceReminders: preferences.maintenanceReminders,
      });
      if (res?.data) setPreferences(res.data);
      setToast({ type: 'success', message: 'Notification preferences saved.' });
    } catch (err) {
      setToast({ type: 'error', message: err?.message || 'Failed to save preferences.' });
    } finally {
      setPrefsSaving(false);
    }
  }

  async function handleSendTestAlert() {
    setSendingTest(true);
    try {
      await sendTestNotification();
      setToast({ type: 'success', message: 'Test system notification sent.' });
      await loadNotifications(1, unreadOnly, categoryFilter);
      setNotifPage(1);
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      setToast({ type: 'error', message: err?.message || 'Failed to send test alert.' });
    } finally {
      setSendingTest(false);
    }
  }

  async function handleMarkOne(id) {
    setBusyId(id);
    try {
      await markNotificationRead(id);
      await loadNotifications(notifPage, unreadOnly, categoryFilter);
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      setToast({ type: 'error', message: err?.message || 'Failed to mark notification as read.' });
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAll() {
    setMarkingAll(true);
    try {
      const res = await markAllNotificationsRead();
      setToast({
        type: 'success',
        message: `Marked ${res?.data?.updatedCount ?? 0} notification(s) as read.`,
      });
      await loadNotifications(notifPage, unreadOnly, categoryFilter);
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      setToast({ type: 'error', message: err?.message || 'Failed to mark all as read.' });
    } finally {
      setMarkingAll(false);
    }
  }

  async function handlePublishAnnouncement(e) {
    e.preventDefault();
    if (!canPublish || publishing) return;

    if (!title.trim() || title.trim().length > 150) {
      setToast({ type: 'error', message: 'Title is required (max 150 characters).' });
      return;
    }
    if (!message.trim()) {
      setToast({ type: 'error', message: 'Announcement message is required.' });
      return;
    }

    setPublishing(true);
    try {
      const res = await createAnnouncement({
        title: title.trim(),
        message: message.trim(),
        targetRole,
      });
      setTitle('');
      setMessage('');
      setTargetRole('ALL');
      setToast({
        type: 'success',
        message: `Announcement published (${res?.data?.notificationsCreated ?? 0} user notification(s) sent).`,
      });
      setAnnPage(1);
      setNotifPage(1);
      await Promise.all([
        loadAnnouncements(1),
        loadNotifications(1, unreadOnly),
      ]);
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      setToast({ type: 'error', message: err?.message || 'Failed to publish announcement.' });
    } finally {
      setPublishing(false);
    }
  }

  return (
    <PageContainer
      title="Notifications & Announcements"
      description="View your personal notifications and role-appropriate society announcements."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadNotifications(notifPage, unreadOnly);
              loadAnnouncements(annPage);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAll}
              disabled={markingAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {markingAll ? 'Marking…' : `Mark All Read (${unreadCount})`}
            </button>
          )}
        </div>
      }
    >
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Personal Notifications */}
        <div className="lg:col-span-7 space-y-4">
          <Card
            title={`My Notifications (${unreadCount} unread)`}
            subtitle="Only your own notifications are shown here, newest first."
          >
            <div className="mb-4">
              <NotificationFilters
                category={categoryFilter}
                unreadOnly={unreadOnly}
                onCategoryChange={(cat) => {
                  setCategoryFilter(cat);
                  setNotifPage(1);
                }}
                onUnreadOnlyChange={(checked) => {
                  setUnreadOnly(checked);
                  setNotifPage(1);
                }}
              />
            </div>

            {notifError ? (
              <ErrorMessage
                message={notifError}
                onRetry={() => loadNotifications(notifPage, unreadOnly, categoryFilter)}
              />
            ) : notifLoading ? (
              <LoadingSpinner label="Loading your notifications…" />
            ) : notifications.length === 0 ? (
              <EmptyState
                icon={Bell}
                title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
                description={
                  unreadOnly
                    ? 'All your notifications have been marked as read.'
                    : 'Maintenance reminders, payment confirmations, and society notices will appear here.'
                }
              />
            ) : (
              <div className="space-y-3">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      n.isRead
                        ? 'border-slate-200 bg-white'
                        : 'border-blue-200 bg-blue-50/40'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                            {n.type}
                          </span>
                          {!n.isRead && (
                            <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                              Unread
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">{n.message}</p>
                        <p className="text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                      </div>

                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkOne(n.id)}
                          disabled={busyId === n.id}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {busyId === n.id ? 'Saving…' : 'Mark Read'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {notifPagination.totalPages > 1 && (
                  <div className="pt-2 flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Page {notifPagination.page} of {notifPagination.totalPages} ({notifPagination.total} total)
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={notifPage <= 1}
                        onClick={() => setNotifPage((p) => p - 1)}
                        className="rounded border border-slate-200 px-3 py-1 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={notifPage >= notifPagination.totalPages}
                        onClick={() => setNotifPage((p) => p + 1)}
                        className="rounded border border-slate-200 px-3 py-1 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>

        {/* Announcements + Composer */}
        <div className="lg:col-span-5 space-y-6">
          {canPublish && (
            <Card
              title="Publish Announcement"
              subtitle="Send a notice to all society users or a specific role."
            >
              <form onSubmit={handlePublishAnnouncement} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Water Tank Maintenance Schedule"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Target Audience
                  </label>
                  <select
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:border-blue-600 focus:outline-none"
                  >
                    {TARGET_ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Message
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write clear details for the selected audience…"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={publishing}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {publishing ? 'Publishing…' : 'Publish Announcement'}
                </button>
              </form>
            </Card>
          )}

          <Card
            title="Society Announcements"
            subtitle="Active announcements visible to your role."
          >
            {annError ? (
              <ErrorMessage message={annError} onRetry={() => loadAnnouncements(annPage)} />
            ) : annLoading ? (
              <LoadingSpinner label="Loading announcements…" />
            ) : announcements.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="No announcements"
                description="There are no active announcements for your role right now."
              />
            ) : (
              <div className="space-y-3">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{a.title}</h3>
                      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {a.targetRole}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{a.message}</p>
                    <p className="text-[11px] text-slate-500">
                      Posted by {a.createdByName} · {formatDateTime(a.createdAt)}
                    </p>
                  </div>
                ))}

                {annPagination.totalPages > 1 && (
                  <div className="pt-2 flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Page {annPagination.page} of {annPagination.totalPages}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={annPage <= 1}
                        onClick={() => setAnnPage((p) => p - 1)}
                        className="rounded border border-slate-200 px-3 py-1 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={annPage >= annPagination.totalPages}
                        onClick={() => setAnnPage((p) => p + 1)}
                        className="rounded border border-slate-200 px-3 py-1 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>

      <div className="mt-6">
        <NotificationPreferences
          preferences={preferences}
          loading={prefsLoading}
          saving={prefsSaving}
          deliveryStatus={deliveryStatus}
          canViewDelivery={canPublish}
          isAdmin={role === ROLES.ADMIN}
          sendingTest={sendingTest}
          onToggle={(field, value) => setPreferences((prev) => ({ ...prev, [field]: value }))}
          onSave={handleSavePreferences}
          onSendTest={handleSendTestAlert}
        />
      </div>
    </PageContainer>
  );
}
