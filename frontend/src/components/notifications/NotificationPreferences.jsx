import { BellRing, Mail, Save, Send, ShieldCheck } from 'lucide-react';
import { Card } from '../ui/Card';

export function NotificationPreferences({
  preferences,
  loading,
  saving,
  deliveryStatus,
  canViewDelivery,
  isAdmin,
  sendingTest,
  onToggle,
  onSave,
  onSendTest,
}) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <BellRing className="h-5 w-5 text-navy-700" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Notification Preferences
            </h2>
            <p className="text-xs text-slate-500">
              Configure your in-app, email, and maintenance reminder delivery settings
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            disabled={sendingTest}
            onClick={onSendTest}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer self-start sm:self-auto"
          >
            <Send className="h-3.5 w-3.5" />
            {sendingTest ? 'Sending…' : 'Send Test Alert'}
          </button>
        )}
      </div>

      {loading ? (
        <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(preferences.inAppEnabled)}
                onChange={(e) => onToggle('inAppEnabled', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-navy-700"
              />
              <div className="text-xs">
                <p className="font-semibold text-slate-900">In-App Notifications</p>
                <p className="mt-0.5 text-slate-600">
                  Receive alerts in the topbar bell and notification centre.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(preferences.emailEnabled)}
                onChange={(e) => onToggle('emailEnabled', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-navy-700"
              />
              <div className="text-xs">
                <p className="font-semibold text-slate-900 flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-navy-600" />
                  Email Notifications
                </p>
                <p className="mt-0.5 text-slate-600">
                  Receive SMTP email alerts when SMTP is configured.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(preferences.maintenanceReminders)}
                onChange={(e) => onToggle('maintenanceReminders', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-navy-700"
              />
              <div className="text-xs">
                <p className="font-semibold text-slate-900">Maintenance Reminders</p>
                <p className="mt-0.5 text-slate-600">
                  Receive pre-due (5th–10th) and overdue (11th+) payment reminders.
                </p>
              </div>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Critical security & mandatory system alerts remain enabled.
            </span>

            <button
              type="button"
              disabled={saving}
              onClick={onSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving…' : 'Save Preferences'}
            </button>
          </div>

          {canViewDelivery && deliveryStatus && (
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center gap-4">
              <span className="font-semibold text-slate-900">Email Delivery Summary:</span>
              <span>Sent: <strong className="text-emerald-700">{deliveryStatus.SENT || 0}</strong></span>
              <span>Pending: <strong className="text-amber-700">{deliveryStatus.PENDING || 0}</strong></span>
              <span>Failed: <strong className="text-rose-700">{deliveryStatus.FAILED || 0}</strong></span>
              <span>Skipped: <strong className="text-slate-800">{deliveryStatus.SKIPPED || 0}</strong></span>
              <span>In-App Only: <strong className="text-slate-800">{deliveryStatus.NOT_REQUIRED || 0}</strong></span>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
