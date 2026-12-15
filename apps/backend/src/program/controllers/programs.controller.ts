import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CoachAccess, CurrentUser, type AuthUser } from '../../shared';
import {
  CreateProgramDto,
  ProgramDayDto,
  RenameProgramDto,
} from '../dto/program.dto';
import { ProgramsService } from '../services/programs.service';
import { actorOf } from './actor';

/** Программы клиента. Тренер от имени клиента может всё, кроме «на сегодня». */
@ApiTags('programs')
@ApiBearerAuth()
@CoachAccess('write')
@Controller('programs')
export class ProgramsController {
  constructor(private programs: ProgramsService) {}

  /** `{ programs: [{ id, title, active, exercises, createdAt }], today }`. */
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.programs.list(user.id);
  }

  /** Новая неактивная программа из шаблона (`empty` — пустая). */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateProgramDto) {
    return this.programs.create(user.id, dto, actorOf(user));
  }

  /**
   * Программа на сегодня; `programId: null` или активная — убрать. Только
   * сам клиент. Ответ — `{ today: { date, programId } | null }`.
   */
  @Put('today')
  today(@CurrentUser() user: AuthUser, @Body() dto: ProgramDayDto) {
    if (user.actorId)
      throw new ForbiddenException('Программу на день выбирает сам клиент');
    return this.programs.setToday(user.id, dto.date, dto.programId);
  }

  @Patch(':id')
  rename(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: RenameProgramDto,
  ) {
    return this.programs.rename(user.id, id, dto.title, actorOf(user));
  }

  /** Сделать активной; ответ — программа целиком, как `GET /program`. */
  @Post(':id/activate')
  @HttpCode(200)
  activate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.programs.activate(user.id, id, actorOf(user));
  }

  /** Активную удалить нельзя — 409. */
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.programs.remove(user.id, id, actorOf(user));
  }
}
