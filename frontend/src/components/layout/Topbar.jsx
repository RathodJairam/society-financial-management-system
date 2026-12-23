import { Bell, CheckCheck, LogOut, Menu } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  fetchNotifications,
  fetchUnreadCount,
  markNotificationRead,
} from '../../services/notificationService';
import { NAV_ITEMS } from '../../utils/navigation';

function getInitials(name) {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function formatShortTimestamp(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function Topbar({ onOpenMenu }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, role, logout } = useAuth();

  const [unreadCount, setUnreadCount] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [recentItems, setRecentItems] = useState([]);
  const [dropdownLoading, setDropdownLoading] = useState(false);
  const [dropdownError, setDropdownError] = useState('');
  const dropdownRef = useRef(null);

  const currentNav = NAV_ITEMS.find((item) => item.path === pathname);
  const pageTitle = currentNav ? currentNav.label : 'Society Financial System';

  const loadUnreadCount = useCallback(async () => {
    try {
      const res = await fetchUnreadCount();
      setUnreadCount(Number(res?.data?.unreadCount || 0));
    } catch {
      // Non-blocking badge fetch
    }
  }, []);

  const loadRecentNotifications = useCallback(async () => {
    setDropdownLoading(true);
    setDropdownError('');
    try {
      const res = await fetchNotifications({ page: 1, limit: 5 });
      setRecentItems(res?.data?.notifications || []);
      setUnreadCount(Number(res?.data?.unreadCount || 0));
    } catch (err) {
      setDropdownError(err?.message || 'Unable to load notifications.');
    } finally {
      setDropdownLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadUnreadCount();
    });
    const onUpdated = () => loadUnreadCount();
    window.addEventListener('notifications-updated', onUpdated);
    return () => {
      active = false;
      window.removeEventListener('notifications-updated', onUpdated);
    };
  }, [loadUnreadCount, pathname]);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    function handleEscape(e) {
      if (e.key === 'Escape') setDropdownOpen(false);
    }
    if (dropdownOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [dropdownOpen]);

  function toggleDropdown() {
    const next = !dropdownOpen;
    setDropdownOpen(next);
    if (next) {
      loadRecentNotifications();
    }
  }

  async function handleItemClick(item) {
    if (!item.isRead) {
      try {
        await markNotificationRead(item.id);
        setRecentItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
        window.dispatchEvent(new Event('notifications-updated'));
      } catch {
        // Keep dropdown usable even if mark-read fails
      }
    }
  }

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <p className="text-sm font-semibold text-slate-900">{pageTitle}</p>
          <p className="text-xs text-slate-500 hidden sm:block">
            Housing Society Financial & Expense Management
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Notification Bell & Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={toggleDropdown}
            aria-label="Notifications"
            aria-expanded={dropdownOpen}
            className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {dropdownOpen && (
            <div className="fixed left-3 right-3 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 rounded-xl border border-slate-200 bg-white shadow-lg z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50">
                <span className="text-xs font-semibold text-slate-800">
                  Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ''}
                </span>
                <Link
                  to="/notifications"
                  onClick={() => setDropdownOpen(false)}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  View all
                </Link>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {dropdownLoading ? (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">
                    Loading notifications…
                  </p>
                ) : dropdownError ? (
                  <div className="px-4 py-4 text-center space-y-2">
                    <p className="text-xs text-rose-600">{dropdownError}</p>
                    <button
                      type="button"
                      onClick={loadRecentNotifications}
                      className="text-xs font-semibold text-blue-700 hover:underline"
                    >
                      Retry
                    </button>
                  </div>
                ) : recentItems.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">
                    You have no notifications yet.
                  </p>
                ) : (
                  recentItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                        item.isRead ? 'bg-white' : 'bg-blue-50/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900 line-clamp-1">
                          {item.title}
                        </p>
                        <span className="shrink-0 text-[10px] font-medium uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {item.type}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">{item.message}</p>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                        <span>{formatShortTimestamp(item.createdAt)}</span>
                        {item.isRead ? (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <CheckCheck className="w-3 h-3" /> Read
                          </span>
                        ) : (
                          <span className="font-semibold text-blue-700">Unread · Tap to mark read</span>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-center">
                <Link
                  to="/notifications"
                  onClick={() => setDropdownOpen(false)}
                  className="text-xs font-semibold text-slate-700 hover:text-slate-900"
                >
                  Open Notifications & Announcements →
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 pr-2 sm:pr-3 border-r border-slate-200">
          <div className="w-8 h-8 rounded-full bg-navy-800 text-white text-xs font-semibold flex items-center justify-center">
            {getInitials(user?.fullName)}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-semibold text-slate-800 leading-none">
              {user?.fullName || 'Authenticated User'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">{role}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
