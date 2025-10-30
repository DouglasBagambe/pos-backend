export interface NotificationPayload {
  type: 'info' | 'warning' | 'error' | 'success';
  title: string;
  message: string;
  data?: any;
  persistent?: boolean;
  expiresAt?: Date;
}

export interface ExportJobStatus {
  jobId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  startedAt: Date;
  completedAt?: Date;
  error?: string;
  downloadUrl?: string;
}

export interface WebSocketSession {
  sessionId: string;
  userId: number;
  userEmail: string;
  roles: string[];
  connectedAt: Date;
  lastActivity: Date;
  ipAddress: string;
  userAgent: string;
}



export interface QueuedMessage {
  id: string;
  userId: number;
  event: string;
  data: any;
  timestamp: Date;
  priority: 'low' | 'normal' | 'high' | 'critical';
  expiresAt?: Date;
  attempts: number;
  maxAttempts: number;
  lastAttempt?: Date;
  acknowledged?: boolean;
}

export interface DeliveryOptions {
  priority?: 'low' | 'normal' | 'high' | 'critical';
  persistent?: boolean;
  requireAck?: boolean;
  maxAttempts?: number;
  retryDelay?: number;
  expiresIn?: number; // seconds
  fallbackMethods?: ('email' | 'push' | 'sms')[];
}

export interface DeliveryResult {
  messageId: string;
  delivered: boolean;
  queuedForLater: boolean;
  acknowledgedByClient: boolean;
  fallbackUsed: boolean;
  deliveryTime?: Date;
  error?: string;
}