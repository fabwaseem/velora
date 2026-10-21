export interface MailJob {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface NotificationJob {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export const QUEUES = {
  mail: 'mail',
  notifications: 'notifications',
  reservations: 'reservations',
  images: 'images',
} as const;
