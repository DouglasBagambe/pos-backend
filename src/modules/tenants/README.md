1. User signs up → Created with UserRole.OWNER
2. Owner creates a Tenant
3. Automatically becomes Membership of their Tenant
4. Gets appropriate roles/permissions
```

**Super Admin Adding Owner:**
```
1. SUPER_ADMIN creates User with UserRole.OWNER
2. Owner logs in and creates their Tenant
3. Becomes Membership automatically
```

**Adding Memberships:**
```
1. User must exist in users table first
2. Tenant OWNER/ADMIN invites user
3. Membership record created linking User → Tenant
4. Assigned roles with specific permissions
```

### **4. RBAC Chain:**
```
User (UserRole - global) 
  ↓
  Has multiple Memberships
    ↓
    Membership (per tenant)
      ↓
      Has multiple Roles
        ↓
        Each Role has multiple Permissions (PermissionEnum)
