import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';

// Small wrapper around Safepay's REST API (no SDK needed).
// All keys come from server/.env — they never reach the browser.
//
//   SAFEPAY_ENV=sandbox            (or production)
//   SAFEPAY_PUBLIC_KEY=...         Developers → API
//   SAFEPAY_SECRET_KEY=...         Developers → API
//   SAFEPAY_WEBHOOK_SECRET=...     Developers → Endpoints → View shared secret
@Injectable()
export class SafepayClient {
  private readonly logger = new Logger(SafepayClient.name);

  private get env() {
    return process.env.SAFEPAY_ENV === 'production' ? 'production' : 'sandbox';
  }

  private get apiHost() {
    return this.env === 'production'
      ? 'https://api.getsafepay.com'
      : 'https://sandbox.api.getsafepay.com';
  }

  private get checkoutHost() {
    return this.env === 'production'
      ? 'https://getsafepay.com/embedded/'
      : 'https://sandbox.api.getsafepay.com/embedded/';
  }

  private key(name: string) {
    const value = process.env[name];
    if (!value) {
      throw new InternalServerErrorException(
        `Online payment is not set up: ${name} is missing in server/.env`,
      );
    }
    return value;
  }

  private async call(method: 'GET' | 'POST', path: string, body?: unknown) {
    const res = await fetch(`${this.apiHost}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-SFPY-MERCHANT-SECRET': this.key('SAFEPAY_SECRET_KEY'),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      this.logger.error(`Safepay ${method} ${path} failed: ${res.status} ${JSON.stringify(data)}`);
      throw new InternalServerErrorException('Could not reach the payment provider. Please try again.');
    }
    return data;
  }

  // 1. Create a payment session. amountPKR is in rupees; Safepay wants paisa.
  async createSession(amountPKR: number, orderId: string): Promise<string> {
    const data = await this.call('POST', '/order/payments/v3/', {
      merchant_api_key: this.key('SAFEPAY_PUBLIC_KEY'),
      intent: 'CYBERSOURCE',
      mode: 'payment',
      currency: 'PKR',
      amount: Math.round(amountPKR * 100),
      metadata: { source: 'hosted', order_id: orderId },
    });
    const tracker = data?.data?.tracker?.token;
    if (!tracker) throw new InternalServerErrorException('Payment provider did not return a tracker');
    return tracker;
  }

  // 2. Short-lived token that lets the shopper open the checkout page (1 hour).
  async createCheckoutToken(): Promise<string> {
    const data = await this.call('POST', '/client/passport/v1/token');
    if (typeof data?.data !== 'string') {
      throw new InternalServerErrorException('Payment provider did not return a checkout token');
    }
    return data.data;
  }

  // 3. The hosted checkout page address the shopper is sent to.
  checkoutUrl(params: { tracker: string; tbt: string; redirectUrl: string; cancelUrl: string }) {
    const q = new URLSearchParams({
      environment: this.env,
      tracker: params.tracker,
      tbt: params.tbt,
      source: 'hosted',
      redirect_url: params.redirectUrl,
      cancel_url: params.cancelUrl,
    });
    return `${this.checkoutHost}?${q.toString()}`;
  }

  // Ask Safepay directly whether a payment is finished (backup for the webhook).
  async isPaid(tracker: string): Promise<boolean> {
    const data = await this.call('GET', `/reporter/api/v1/payments/${encodeURIComponent(tracker)}`);
    const state = data?.data?.tracker?.state ?? data?.data?.state ?? data?.tracker?.state;
    return state === 'TRACKER_ENDED';
  }

  // Webhook signature: HMAC-SHA512 of the raw body with the webhook secret.
  verifyWebhook(rawBody: Buffer, signature: string | undefined): boolean {
    if (!signature || !rawBody?.length) return false;
    const expected = createHmac('sha512', this.key('SAFEPAY_WEBHOOK_SECRET'))
      .update(rawBody)
      .digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(signature.trim());
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
