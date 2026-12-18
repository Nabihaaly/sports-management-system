import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';

import { ChatService } from './chat.service';
import { ChatMessageDto } from './dto/chat-message.dto';

// Logged-in users (any role) can talk to the assistant.
@Controller('chat')
@UseGuards(AuthGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post()
  ask(@Session() session: UserSession, @Body() body: ChatMessageDto) {
    return this.chat.ask({
      message: body.message.trim(),
      userId: session.user.id,
      role: String((session.user as { role?: string }).role ?? 'PLAYER'),
    });
  }
}
