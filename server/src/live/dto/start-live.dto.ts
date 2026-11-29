import { LiveVisibility } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class StartLiveDto {
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  title!: string;

  // FRIENDS (default) or PUBLIC
  @IsOptional()
  @IsEnum(LiveVisibility)
  visibility?: LiveVisibility;
}
