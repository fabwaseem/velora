import { Inject, Injectable, Logger } from '@nestjs/common';

import {
  EMAIL_PROVIDER,
  type EmailProvider,
} from '../../infra/mail/email-provider.js';
import { SettingsService } from './settings.service.js';

interface OrderMailData {
  orderNumber: string;
  email: string;
  totalCents: number;
  paymentMethod: string;
}

function render(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? '');
}

function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * Transactional order emails, driven by the admin-managed email settings
 * (sender identity, subjects, admin notifications). Best-effort by design:
 * a mail failure must never fail checkout or an admin action, so every
 * send is wrapped and logged.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(EMAIL_PROVIDER) private readonly mail: EmailProvider,
    private readonly settings: SettingsService,
  ) {}

  private async send(to: string, subject: string, text: string): Promise<void> {
    try {
      const { email, storeName } = await this.settings.getSettings();
      const from = email.fromEmail
        ? `${email.fromName || storeName} <${email.fromEmail}>`
        : undefined;
      await this.mail.send({
        to,
        subject,
        text,
        html: `<p>${text.replace(/\n/g, '<br/>')}</p>`,
        ...(from ? { from } : {}),
      });
    } catch (err) {
      this.logger.warn(
        `Email to ${to} failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async orderPlaced(order: OrderMailData): Promise<void> {
    const settings = await this.settings.getSettings().catch(() => null);
    if (!settings) return;
    const vars = {
      orderNumber: order.orderNumber,
      total: money(order.totalCents),
      storeName: settings.storeName,
    };
    const methodLine =
      order.paymentMethod === 'bank'
        ? 'You chose Direct Bank Deposit. Your order will ship as soon as our team verifies your transfer — you can upload your payment proof any time from your account order page.'
        : order.paymentMethod === 'cod'
          ? 'You chose Cash on Delivery. Please keep the exact amount ready when your order arrives.'
          : 'Your payment was completed at checkout.';
    await this.send(
      order.email,
      render(settings.email.orderConfirmationSubject, vars),
      `Thank you for your order ${order.orderNumber} (${vars.total}).\n\n${methodLine}\n\n— ${settings.storeName}`,
    );
    if (settings.email.notifyOnOrder && settings.email.adminNotifyEmail) {
      await this.send(
        settings.email.adminNotifyEmail,
        `New order ${order.orderNumber} — ${vars.total}`,
        `A new order was placed.\n\nOrder: ${order.orderNumber}\nCustomer: ${order.email}\nTotal: ${vars.total}\nPayment method: ${order.paymentMethod}`,
      );
    }
  }

  async paymentReviewed(
    order: OrderMailData,
    approved: boolean,
    note?: string,
  ): Promise<void> {
    const settings = await this.settings.getSettings().catch(() => null);
    if (!settings) return;
    const vars = {
      orderNumber: order.orderNumber,
      total: money(order.totalCents),
      storeName: settings.storeName,
    };
    if (approved) {
      await this.send(
        order.email,
        render(settings.email.paymentApprovedSubject, vars),
        `Good news — we have verified your bank transfer for order ${order.orderNumber}. Your order is now being prepared and will ship shortly.\n\n— ${settings.storeName}`,
      );
    } else {
      await this.send(
        order.email,
        render(settings.email.paymentRejectedSubject, vars),
        `We could not verify the payment for order ${order.orderNumber}.${note ? `\n\nNote from our team: ${note}` : ''}\n\nPlease check the transfer details and upload a new proof from your account order page, or contact support.\n\n— ${settings.storeName}`,
      );
    }
  }
}
