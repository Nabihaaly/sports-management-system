import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

// The LLM can take a while; don't let a request hang forever.
const CHATBOT_TIMEOUT_MS = 60_000;

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  // Forwards the message to the Python chatbot. userId and role come from
  // the login session (never from the browser).
  async ask(params: { message: string; userId: string; role: string }) {
    const url = process.env.CHATBOT_URL;
    const key = process.env.CHATBOT_INTERNAL_KEY;

    if (!url || !key) {
      this.logger.error('CHATBOT_URL or CHATBOT_INTERNAL_KEY is not set');
      throw new ServiceUnavailableException(
        'The assistant is not available right now.',
      );
    }

    let response: Response;

    try {
      response = await fetch(`${url}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Key': key,
        },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(CHATBOT_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.error(`Chatbot unreachable: ${String(error)}`);
      throw new ServiceUnavailableException(
        'The assistant is not available right now. Please try again later.',
      );
    }

    if (!response.ok) {
      this.logger.error(`Chatbot returned ${response.status}`);
      throw new ServiceUnavailableException(
        'The assistant could not answer right now. Please try again.',
      );
    }

    const data = (await response.json()) as { answer?: string };

    return { answer: data.answer ?? '' };
  }
}
