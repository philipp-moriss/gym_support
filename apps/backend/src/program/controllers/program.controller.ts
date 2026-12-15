import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CoachAccess, CurrentUser, type AuthUser } from '../../shared';
import {
  ApplyImportDto,
  ApplyTemplateDto,
  BasesDto,
  ParseImportDto,
  CreateExerciseDto,
  ReorderDto,
  UpdateExerciseDto,
  UpdateSettingsDto,
} from '../dto/program.dto';
import { ProgramImportService } from '../services/program-import.service';
import { ProgramService } from '../services/program.service';
import { actorOf } from './actor';

const ProgramIdQuery = () =>
  ApiQuery({
    name: 'programId',
    required: false,
    description: 'Своя программа; без него — активная',
  });

@ApiTags('program')
@ApiBearerAuth()
@CoachAccess('write')
@Controller('program')
export class ProgramController {
  constructor(
    private program: ProgramService,
    private importer: ProgramImportService,
  ) {}

  /**
   * Тренировки текстом → черновик через ИИ, ничего не сохраняет. Лимит в
   * сутки — на того, кто разбирает (клиент или тренер). `{ workouts,
   * unparsed, dropped, left }`.
   */
  @Post('import/parse')
  @HttpCode(200)
  parseImport(@CurrentUser() user: AuthUser, @Body() dto: ParseImportDto) {
    return this.importer.parse(user.id, user.actorId ?? user.id, dto.text);
  }

  /** Черновик после превью — в программу (добавляется, ничего не удаляет). */
  @ProgramIdQuery()
  @Post('import')
  @HttpCode(200)
  applyImport(
    @CurrentUser() user: AuthUser,
    @Body() dto: ApplyImportDto,
    @Query('programId') programId?: string,
  ) {
    return this.program.applyImport(
      user.id,
      dto.workouts,
      actorOf(user),
      programId,
    );
  }

  /** Упражнения (по порядку), настройки цикла и какая это программа. */
  @ProgramIdQuery()
  @Get()
  get(@CurrentUser() user: AuthUser, @Query('programId') programId?: string) {
    return this.program.get(user.id, programId);
  }

  /** Заполнить пустую программу шаблоном (онбординг на «Сегодня»). */
  @ProgramIdQuery()
  @Post('template')
  @HttpCode(200)
  applyTemplate(
    @CurrentUser() user: AuthUser,
    @Body() dto: ApplyTemplateDto,
    @Query('programId') programId?: string,
  ) {
    return this.program.applyTemplate(
      user.id,
      dto.template,
      actorOf(user),
      programId,
    );
  }

  @ProgramIdQuery()
  @Patch('settings')
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateSettingsDto,
    @Query('programId') programId?: string,
  ) {
    return this.program.updateSettings(user.id, dto, actorOf(user), programId);
  }

  @ProgramIdQuery()
  @Post('exercises')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateExerciseDto,
    @Query('programId') programId?: string,
  ) {
    return this.program.createExercise(user.id, dto, actorOf(user), programId);
  }

  @ProgramIdQuery()
  @Put('exercises/order')
  reorder(
    @CurrentUser() user: AuthUser,
    @Body() dto: ReorderDto,
    @Query('programId') programId?: string,
  ) {
    return this.program.reorder(user.id, dto.ids, programId);
  }

  @ProgramIdQuery()
  @Patch('exercises/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateExerciseDto,
    @Query('programId') programId?: string,
  ) {
    return this.program.updateExercise(
      user.id,
      id,
      dto,
      actorOf(user),
      programId,
    );
  }

  @ProgramIdQuery()
  @Delete('exercises/:id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('programId') programId?: string,
  ) {
    return this.program.deleteExercise(user.id, id, actorOf(user), programId);
  }

  @ProgramIdQuery()
  @Post('bases')
  @HttpCode(200)
  setBases(
    @CurrentUser() user: AuthUser,
    @Body() dto: BasesDto,
    @Query('programId') programId?: string,
  ) {
    return this.program.setBases(user.id, dto.bases, actorOf(user), programId);
  }
}

/**
 * Правки программы тренером — для самого клиента. Тренеру от имени клиента
 * недоступно: «просмотрено» отмечает только клиент.
 */
@ApiTags('program')
@ApiBearerAuth()
@Controller('program/changes')
export class ProgramChangesController {
  constructor(private program: ProgramService) {}

  @ApiQuery({ name: 'unseen', required: false, type: Boolean })
  @Get()
  list(@CurrentUser() user: AuthUser, @Query('unseen') unseen?: string) {
    return unseen === 'true'
      ? this.program.unseenChanges(user.id)
      : this.program.listChanges(user.id);
  }

  @Post('seen')
  @HttpCode(204)
  seen(@CurrentUser() user: AuthUser) {
    return this.program.markChangesSeen(user.id);
  }
}
