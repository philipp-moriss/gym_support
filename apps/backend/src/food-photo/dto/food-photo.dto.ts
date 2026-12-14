import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBase64,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export class FoodPhotoDto {
  @ApiProperty({
    description:
      'Фото в base64 без префикса data:. Клиент сжимает до ~1024 px; не больше ~3 МБ.',
  })
  @IsString()
  @MaxLength(4_000_000)
  @IsBase64()
  image: string;

  @ApiProperty({ enum: PHOTO_TYPES })
  @IsIn(PHOTO_TYPES)
  mimeType: (typeof PHOTO_TYPES)[number];

  @ApiPropertyOptional({
    description: 'Подсказка: «без сахара», «порция больше», «это гречка»',
  })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  hint?: string;
}

export class NutritionLabelDto {
  @ApiProperty({
    description:
      'Фото таблицы пищевой ценности — base64 без префикса data:, сжатое клиентом.',
  })
  @IsString()
  @MaxLength(4_000_000)
  @IsBase64()
  image: string;

  @ApiProperty({ enum: PHOTO_TYPES })
  @IsIn(PHOTO_TYPES)
  mimeType: (typeof PHOTO_TYPES)[number];

  @ApiPropertyOptional({
    description: 'Название, если уже известно (из Open Food Facts или формы)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;
}

export class ProductCheckDto {
  @ApiProperty({
    description:
      'Фото продукта или нескольких — base64 без префикса data:, сжатое клиентом.',
  })
  @IsString()
  @MaxLength(4_000_000)
  @IsBase64()
  image: string;

  @ApiProperty({ enum: PHOTO_TYPES })
  @IsIn(PHOTO_TYPES)
  mimeType: (typeof PHOTO_TYPES)[number];

  @ApiPropertyOptional({
    description: 'Заметка или вопрос: «где больше белка?», «худею»',
  })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}
