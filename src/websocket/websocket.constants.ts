export enum WebSocketEvents {
  CONNECTED = 'connected',
  DISCONNECTED = 'disconnected',
  AUTH_ERROR = 'auth_error',
  ERROR = 'error',
  PING = 'ping',
  PONG = 'pong',
  EXPORT_UPDATE = 'export_update',
  EXPORT_STATUS = 'export_status',
  NOTIFICATION = 'notification',
  SERVER_SHUTDOWN = 'server_shutdown',
}

export enum WebSocketRooms {
  USER_PREFIX = 'user_',
  ROLE_PREFIX = 'role_',
  EXPORT_UPDATES_PREFIX = 'export_updates_',
}

export enum UserPermissions {
  SEND_MESSAGES = 'send_messages',
  VIEW_EXPORTS = 'view_exports',
  ADMIN_ACCESS = 'admin_access',
}
