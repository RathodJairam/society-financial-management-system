import {
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  FolderOpen,
  LayoutDashboard,
  Lightbulb,
  PiggyBank,
  Receipt,
  Sparkles,
  UserCircle,
  Users,
  Wallet,
} from 'lucide-react';
import { ADMIN_AND_COMMITTEE_ROLES, ALL_ROLES, ROLES } from './roles';

export const NAV_ITEMS = [
  {
    label: 'Dashboard',
    path: '/',
    icon: LayoutDashboard,
    allowedRoles: ADMIN_AND_COMMITTEE_ROLES,
  },
  {
    label: 'Users',
    path: '/users',
    icon: Users,
    allowedRoles: [ROLES.ADMIN],
  },
  {
    label: 'Flats & Families',
    path: '/flats-families',
    icon: Building2,
    allowedRoles: ADMIN_AND_COMMITTEE_ROLES,
  },
  {
    label: 'Maintenance',
    path: '/maintenance',
    icon: Wallet,
    allowedRoles: ADMIN_AND_COMMITTEE_ROLES,
  },
  {
    label: 'Expenses',
    path: '/expenses',
    icon: Receipt,
    allowedRoles: ADMIN_AND_COMMITTEE_ROLES,
  },
  {
    label: 'Activities',
    path: '/activities',
    icon: CalendarClock,
    allowedRoles: ADMIN_AND_COMMITTEE_ROLES,
  },
  {
    label: 'Budgets',
    path: '/budgets',
    icon: PiggyBank,
    allowedRoles: ADMIN_AND_COMMITTEE_ROLES,
  },
  {
    label: 'Reports',
    path: '/reports',
    icon: BarChart3,
    allowedRoles: ADMIN_AND_COMMITTEE_ROLES,
  },
  {
    label: 'AI Predictions',
    path: '/predictions',
    icon: Sparkles,
    allowedRoles: ADMIN_AND_COMMITTEE_ROLES,
  },
  {
    label: 'Financial Intelligence',
    path: '/intelligence',
    icon: Lightbulb,
    allowedRoles: ADMIN_AND_COMMITTEE_ROLES,
  },
  {
    label: 'My Maintenance',
    path: '/my-maintenance',
    icon: Wallet,
    allowedRoles: [ROLES.RESIDENT],
  },
  {
    label: 'Society Activities',
    path: '/society-activities',
    icon: CalendarClock,
    allowedRoles: [ROLES.RESIDENT],
  },
  {
    label: 'My Profile',
    path: '/profile',
    icon: UserCircle,
    allowedRoles: [ROLES.RESIDENT],
  },
  {
    label: 'Documents',
    path: '/documents',
    icon: FolderOpen,
    allowedRoles: ALL_ROLES,
  },
  {
    label: 'Notifications',
    path: '/notifications',
    icon: Bell,
    allowedRoles: ALL_ROLES,
  },
];

export function getNavItemsForRole(role) {
  if (!role) return [];
  return NAV_ITEMS.filter((item) => item.allowedRoles.includes(role));
}
