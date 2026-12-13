import { AdminTab, CustomRoleDef, StaffUser, UserRole } from '../types';

/** Every admin section except staff/user management (Super Admin only). */
export const ASSIGNABLE_ADMIN_TABS: AdminTab[] = [
  'overview',
  'news',
  'ads',
  'ad_proposals',
  'n8n',
  'comments',
  'settings',
  'export'
];

export const ROLE_ALLOWED_TABS: Record<UserRole, AdminTab[]> = {
  super_admin: [
    'overview',
    'news',
        'ads',
    'ad_proposals',
      'n8n',
    'comments',
    'user_management',
    'settings',
    'export'
  ],
  // Agent Admin: full site power like Super Admin, except staff/user
  // management, which stays Super Admin only.
  agent_admin: [
    'overview',
    'news',
        'ads',
    'ad_proposals',
      'n8n',
    'comments',
    'settings',
    'export'
  ],
  editor: ['overview', 'news', 'n8n', 'comments'],
  reporter: ['overview', 'news'],
  ad_manager: ['overview', 'ads', 'ad_proposals']
};

export const ROLE_CAN_PUBLISH: Record<UserRole, boolean> = {
  super_admin: true,
  agent_admin: true,
  editor: true,
  reporter: false,
  ad_manager: false
};

export interface AdminPermissions {
  allowedTabs: AdminTab[];
  canPublish: boolean;
}

export function getBuiltInPermissions(role: UserRole): AdminPermissions {
  return {
    allowedTabs: [...ROLE_ALLOWED_TABS[role]],
    canPublish: ROLE_CAN_PUBLISH[role]
  };
}

export function canAccessAdminTab(role: UserRole | undefined, tab: AdminTab): boolean {
  if (!role) return false;
  return ROLE_ALLOWED_TABS[role].includes(tab);
}

export function normalizeCustomRoleName(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

const RESERVED_CUSTOM_ROLE_NAMES = new Set([
  'super admin',
  'super_admin',
  'agent admin',
  'agent_admin',
  'এজেন্ট অ্যাডমিন',
  'editor',
  'reporter',
  'ad manager',
  'ad_manager',
  'custom role'
]);

export function isReservedCustomRoleName(name: string): boolean {
  return RESERVED_CUSTOM_ROLE_NAMES.has(normalizeCustomRoleName(name));
}

/**
 * Validate an untrusted custom-role definition (settings JSON, backup
 * import). Unknown tabs and 'user_management' are always stripped, so a
 * custom role can never reach staff management.
 */
export function sanitizeCustomRoleDef(value: unknown): CustomRoleDef | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<CustomRoleDef>;
  if (typeof raw.name !== 'string') return null;
  const name = raw.name.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!name) return null;
  const rawTabs = Array.isArray(raw.tabs) ? raw.tabs : [];
  return {
    name,
    tabs: ASSIGNABLE_ADMIN_TABS.filter((tab) => rawTabs.includes(tab)),
    canPublish: raw.canPublish === true
  };
}

export function sanitizeCustomRoles(value: unknown): CustomRoleDef[] {
  if (!Array.isArray(value)) return [];
  const byName = new Map<string, CustomRoleDef>();
  for (const item of value) {
    const def = sanitizeCustomRoleDef(item);
    if (def) byName.set(normalizeCustomRoleName(def.name), def);
  }
  return [...byName.values()];
}

export function findCustomRoleDef(
  defs: CustomRoleDef[] | undefined,
  name: string
): CustomRoleDef | null {
  const target = normalizeCustomRoleName(name);
  return sanitizeCustomRoles(defs).find((def) => normalizeCustomRoleName(def.name) === target) || null;
}

export function upsertCustomRoleDef(
  defs: CustomRoleDef[] | undefined,
  def: CustomRoleDef
): CustomRoleDef[] {
  const clean = sanitizeCustomRoleDef(def);
  const existing = sanitizeCustomRoles(defs);
  if (!clean) return existing;
  const target = normalizeCustomRoleName(clean.name);
  const index = existing.findIndex((item) => normalizeCustomRoleName(item.name) === target);
  if (index === -1) return [...existing, clean];
  return existing.map((item, i) => (i === index ? clean : item));
}

export function mapStaffRoleToUserRole(roleName: string): UserRole {
  const normalized = normalizeCustomRoleName(roleName);
  if (normalized === 'super admin' || normalized === 'super_admin') return 'super_admin';
  if (
    normalized === 'এজেন্ট অ্যাডমিন' ||
    normalized === 'agent admin' ||
    normalized === 'agent_admin'
  )
    return 'agent_admin';
  if (normalized === 'editor') return 'editor';
  if (normalized === 'ad manager' || normalized === 'ad_manager') return 'ad_manager';
  return 'reporter';
}

export interface ResolvedStaffPermissions extends AdminPermissions {
  role: UserRole;
  roleLabel: string;
  isCustomRole: boolean;
}

/**
 * Resolve a staff row to effective permissions. Custom rows use their
 * owner-defined definition when one exists; a custom name with no
 * definition (or a reserved built-in name used as a custom title) falls
 * back to Reporter powers and can never become Super Admin.
 */
export function resolveStaffPermissions(
  staff: StaffUser,
  customRoles: CustomRoleDef[] | undefined
): ResolvedStaffPermissions {
  if (staff.is_custom_role) {
    const def = findCustomRoleDef(customRoles, staff.role);
    if (def) {
      return {
        role: 'reporter',
        roleLabel: def.name,
        isCustomRole: true,
        allowedTabs: [...def.tabs],
        canPublish: def.canPublish
      };
    }
    return {
      role: 'reporter',
      roleLabel: staff.role,
      isCustomRole: true,
      ...getBuiltInPermissions('reporter')
    };
  }

  const role = mapStaffRoleToUserRole(staff.role);
  return {
    role,
    roleLabel: role === 'agent_admin' ? 'Agent Admin' : staff.role,
    isCustomRole: false,
    ...getBuiltInPermissions(role)
  };
}
