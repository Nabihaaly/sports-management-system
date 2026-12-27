import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { raw } from 'express';


async function bootstrap() {
  const app = await NestFactory.create(AppModule,{
    bodyParser: false, // Required for Better Auth
  });

  // Safepay webhook: keep the body as raw bytes so its signature can be checked.
  app.use('/payments/webhook', raw({ type: '*/*' }));

    app.enableCors({
    // The deployed frontend's address comes from .env (CLIENT_URL).
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });


  // project description
  // app.setGlobalPrefix('api'); // sets a global prefix for all routes, e.g., /api/users
  
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,       // strips unknown fields
    forbidNonWhitelisted: true, // throws error on unknown fields
    transform: true,       // auto-transforms types
  }));

  await app.listen(process.env.PORT ?? 3001);
  
}
bootstrap().catch((error) => {
  console.error('Error starting the application:', error);
  process.exit(1);
});
