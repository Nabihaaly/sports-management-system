import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { LiveController } from './live.controller';
import { LiveService } from './live.service';

@Module({
  imports: [PrismaModule],
  controllers: [LiveController],
  providers: [LiveService],
})
export class LiveModule {}
