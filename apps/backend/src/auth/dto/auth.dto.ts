import { ApiProperty } from '@nestjs/swagger';
import {
  Equals,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PROGRAM_TEMPLATES, type ProgramTemplate } from '../../shared';

export class RegisterDto {
  @ApiProperty({
    required: false,
    nullable: true,
    example: 'Филипп',
    description: 'Имя или псевдоним, необязательно; без него — логин.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string | null;

  @ApiProperty({ enum: PROGRAM_TEMPLATES, required: false, default: 'back' })
  @IsOptional()
  @IsIn(PROGRAM_TEMPLATES)
  template?: ProgramTemplate;

  /** Согласие с политикой конфиденциальности: без него аккаунт не создаём. */
  @ApiProperty({ example: true })
  @Equals(true, { message: 'Privacy policy must be accepted' })
  acceptPrivacy: true;
}

export class CodeLoginDto {
  @ApiProperty({ example: 'otter-4821' })
  @IsString()
  @Length(1, 40)
  login: string;

  /** 6 цифр у старых аккаунтов, 8 — у новых. */
  @ApiProperty({ example: '04291735' })
  @Matches(/^(\d{6}|\d{8})$/)
  code: string;
}

export class CodeOnlyLoginDto {
  @ApiProperty({ example: '04291735' })
  @Matches(/^\d{8}$/)
  code: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString()
  @Length(1, 200)
  refreshToken: string;
}

export class ChangeCodeDto {
  @ApiProperty({ example: '04291735' })
  @Matches(/^(\d{6}|\d{8})$/)
  currentCode: string;
}

export class DeleteAccountDto {
  @ApiProperty({ example: '04291735', description: 'Текущий код входа' })
  @Matches(/^(\d{6}|\d{8})$/)
  code: string;
}

export class UpdateMeDto {
  @ApiProperty({
    nullable: true,
    example: 'Филипп',
    description: 'Своё имя; пустое или null — убрать, останется логин.',
  })
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(80)
  name: string | null;
}
