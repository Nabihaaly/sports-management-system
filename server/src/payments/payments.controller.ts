import { Body, Controller, Get, Headers, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AllowAnonymous, AuthGuard, Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import type { Request } from 'express';
import { Role } from '@prisma/client';
import { Roles } from 'src/common/decorators/role.decorators';
import { RolesGuard } from 'src/common/guards/role.guards';
import { PaymentsService } from './payments.service';

// Player routes
@Controller('payments')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.PLAYER)
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  // POST /payments/checkout  { bookingIds: string[], usePoints?: boolean } → { paymentId, url }
  @Post('checkout')
  startCheckout(
    @Session() session: UserSession,
    @Body() body: { bookingIds: string[]; usePoints?: boolean },
  ) {
    return this.payments.startCheckout(session.user.id, body?.bookingIds, body?.usePoints === true);
  }

  // POST /payments/checkout-share  { bookingId: string, usePoints?: boolean } → { paymentId, url }
  // Pays the logged-in player's own share of a split booking.
  @Post('checkout-share')
  startShareCheckout(
    @Session() session: UserSession,
    @Body() body: { bookingId: string; usePoints?: boolean },
  ) {
    return this.payments.startShareCheckout(session.user.id, body?.bookingId, body?.usePoints === true);
  }

  // GET /payments/:id → { status: PENDING | PAID | FAILED | NEEDS_REFUND, ... }
  @Get(':id')
  getStatus(@Session() session: UserSession, @Param('id') id: string) {
    return this.payments.getStatus(session.user.id, id);
  }
}

// Safepay → our server. No login; the signature proves it is Safepay.
// main.ts keeps this route's body as raw bytes.
@Controller('payments')
export class PaymentsWebhookController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('webhook')
  @AllowAnonymous()
  @HttpCode(200)
  webhook(@Req() req: Request, @Headers('x-sfpy-signature') signature?: string) {
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    return this.payments.handleWebhook(raw, signature);
  }
}
