import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class AdminLoginDto {
  @ApiProperty() @IsString() @Length(1, 40) login: string;
  @ApiProperty() @IsString() @Length(1, 200) password: string;
}

export class CreateAdminDto {
  @ApiProperty({ example: 'anna' })
  @Matches(/^[a-zA-Z0-9._-]{3,40}$/)
  login: string;

  @ApiProperty({ minLength: 10 }) @IsString() @Length(10, 200) password: string;
}

export class CreateCoachDto {
  @ApiProperty({ example: 'Иван Петров' })
  @IsString()
  @Length(1, 80)
  name: string;
}

export class UpdateCoachDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 80) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() disabled?: boolean;

  @ApiPropertyOptional({ nullable: true, description: 'null — по умолчанию' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(1000)
  aiDailyLimit?: number | null;
}

export class AssignCoachDto {
  @ApiProperty({ nullable: true })
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  coachId: string | null;
}

export class UpdateClientDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() disabled?: boolean;
  @ApiPropertyOptional({ description: 'Pro: анализы по фото' })
  @IsOptional()
  @IsBoolean()
  pro?: boolean;
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(80)
  name?: string | null;
}

export class PromptDto {
  @ApiProperty() @IsString() @Length(20, 20000) text: string;
}

/** Упражнение каталога. Мышцу и единицу проверяет сервис каталога. */
export class CreateCatalogDto {
  @ApiProperty() @IsString() @Length(1, 120) name: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  short?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  aliases?: string[];

  @ApiProperty({ example: 'chest' }) @IsString() muscle: string;
  @ApiProperty({ example: 'reps' }) @IsString() unit: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() perSide?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() weighted?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(50)
  step?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  targetSets?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  repsMin?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  repsMax?: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(300, { each: true })
  tips?: string[];

  @ApiPropertyOptional({ type: [String], description: '«Как делать» по шагам' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  howTo?: string[];

  @ApiPropertyOptional() @IsOptional() @IsBoolean() hidden?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) position?: number;
}

export class UpdateCatalogDto extends PartialType(CreateCatalogDto) {}
