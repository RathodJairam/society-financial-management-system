export const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  TREASURER: 'TREASURER',
  COMMITTEE_MEMBER: 'COMMITTEE_MEMBER',
  RESIDENT: 'RESIDENT',
});

export const ADMIN_AND_COMMITTEE_ROLES = [
  ROLES.ADMIN,
  ROLES.TREASURER,
  ROLES.COMMITTEE_MEMBER,
];

export const ALL_ROLES = [
  ROLES.ADMIN,
  ROLES.TREASURER,
  ROLES.COMMITTEE_MEMBER,
  ROLES.RESIDENT,
];

export function getDefaultRouteForRole(role) {
  if (role === ROLES.RESIDENT) {
    return '/my-maintenance';
  }
  return '/';
}
