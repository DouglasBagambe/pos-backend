import {
  MembershipPermissionsEnum,
  MembershipRoleEnum,
  MembershipRoleEnumPermissions,
} from 'src/commons/shared/enums/tenants.enums';

/**
 * 🧾 Permissions Seed
 * Uses MembershipPermissionsEnum to generate all system permissions.
 */
export const permissions = Object.values(MembershipPermissionsEnum).map(
  (name) => ({
    name,
    description: `${name
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())}`,
  }),
);

/**
 * 🧱 Roles Seed
 * Uses RolePermissions to map each UserRole to its default permissions.
 */
export const roles = Object.entries(MembershipRoleEnumPermissions).map(
  ([role, perms]) => ({
    name: role as MembershipRoleEnum,
    description: `${role.replace(/_/g, ' ').toLowerCase()} role`,
    permissions: perms,
  }),
);
