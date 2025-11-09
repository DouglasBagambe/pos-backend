export enum UserStatus {
  PENDING = 'pending', // Awaiting admin approval
  APPROVED = 'approved', // Approved but not yet activated
  ACTIVE = 'active', // Active and can login
  SUSPENDED = 'suspended', // Temporarily suspended
  LOCKED = 'locked', // Locked due to failed login attempts
  INACTIVE = 'inactive', // Deactivated
}

export enum AuthProvider {
  LOCAL = 'local', // Email/password
  ACTIVE_DIRECTORY = 'active-directory', // Active Directory
  MICROSOFT = 'microsoft', // Microsoft SSO
  GOOGLE = 'google', // Google SSO
}

export enum UserRole {
  SUPER_ADMIN = 'superuser',
  OWNER = 'owner', // Tenant owner with full permissions
  MEMBER = 'member', // Tenant member with standard permissions
  ADMIN = 'admin', // User with elevated permissions
  FINANCE_AUDIT = 'viewer', // Can view tenant resources but not modify
}

export enum ActorType {
  USER = 'user',
  APP = 'app',
  SYSTEM = 'system',
}

export enum MfaMethod {
  TOTP = 'totp', // Time-based One-Time Password
  PUSH = 'push', // Push notification
  FIDO2 = 'fido2', // FIDO2/WebAuthn
}

export enum OtpMethod {
  EMAIL = 'email',
  SMS = 'sms',
  TOTP = 'totp',
  HARDWARE = 'hardware',
}
