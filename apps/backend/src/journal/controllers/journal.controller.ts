import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CoachAccess,
  CurrentUser,
  PROGRAM,
  type AuthUser,
  type ProgramAccess,
} from '../../shared';
import {
  ClearJournalDto,
  CreateActivityDto,
  CreateEntryDto,
  DayNoteDto,
  DraftsDto,
  ImportEntriesDto,
  ParseJournalTextDto,
  UpdateActivityDto,
  UpdateEntryDto,
} from '../dto/journal.dto';
import { ActivitiesService } from '../services/activities.service';
import { DayNotesService } from '../services/day-notes.service';
import { DraftsService } from '../services/drafts.service';
import { EntriesService } from '../services/entries.service';
import { JournalImportService } from '../services/journal-import.service';

@ApiTags('journal')
@ApiBearerAuth()
@Controller('journal')
export class JournalController {
  constructor(
    private entries: EntriesService,
    private drafts: DraftsService,
    private activities: ActivitiesService,
    private textImport: JournalImportService,
    private dayNotes: DayNotesService,
    @Inject(PROGRAM) private program: ProgramAccess,
  ) {}

  /** Все записи, новые сверху. Тренер может читать дневник своего клиента. */
  @CoachAccess('read')
  @Get('entries')
  list(@CurrentUser() user: AuthUser) {
    return this.entries.list(user.id);
  }

  @Post('entries')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateEntryDto) {
    return this.entries.create(user.id, dto);
  }

  /** Загрузка из Excel или старой версии: `{ added, skipped }`. */
  @Post('entries/import')
  @HttpCode(200)
  import(@CurrentUser() user: AuthUser, @Body() dto: ImportEntriesDto) {
    return this.entries.import(user.id, dto.entries);
  }

  /**
   * Сделанные тренировки текстом → записи через ИИ, ничего не сохраняет.
   * Сохраняют потом `entries/import` после превью. Тренеру закрыто, как и
   * запись в дневник. `{ entries, unparsed, dropped, left }`.
   */
  @Post('import/parse')
  @HttpCode(200)
  parseText(@CurrentUser() user: AuthUser, @Body() dto: ParseJournalTextDto) {
    return this.textImport.parse(user.id, dto.text, dto.today);
  }

  /** Исправить запись. */
  @Patch('entries/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEntryDto,
  ) {
    return this.entries.update(user.id, id, dto);
  }

  @Delete('entries/:id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.entries.remove(user.id, id);
  }

  /**
   * Полный сброс дневника: записи, кардио, заметки дней и черновики, а цикл
   * всех программ — снова с недели 1 (`date` — сегодня у клиента).
   * Упражнения и расписание остаются.
   */
  @Delete()
  @HttpCode(204)
  async clear(@CurrentUser() user: AuthUser, @Body() dto: ClearJournalDto) {
    await this.entries.removeAll(user.id);
    await this.activities.removeAll(user.id);
    await this.dayNotes.removeAll(user.id);
    await this.drafts.clear(user.id);
    await this.program.resetCycles(user.id, dto.date);
  }

  /** Заметки к тренировкам по дням, новые сверху. Тренер может читать. */
  @CoachAccess('read')
  @Get('day-notes')
  listDayNotes(@CurrentUser() user: AuthUser) {
    return this.dayNotes.list(user.id);
  }

  /** Заметка дня из «Завершить тренировку». Пустой текст удаляет: `{ note: null }`. */
  @Put('day-notes')
  async putDayNote(@CurrentUser() user: AuthUser, @Body() dto: DayNoteDto) {
    return { note: await this.dayNotes.put(user.id, dto.date, dto.text) };
  }

  @Get('drafts')
  getDrafts(@CurrentUser() user: AuthUser) {
    return this.drafts.get(user.id);
  }

  @Put('drafts')
  putDrafts(@CurrentUser() user: AuthUser, @Body() dto: DraftsDto) {
    return this.drafts.put(user.id, dto.date, dto.items);
  }

  /** Доп. тренировки (бассейн, велик), новые сверху. Тренер может читать. */
  @CoachAccess('read')
  @Get('activities')
  listActivities(@CurrentUser() user: AuthUser) {
    return this.activities.list(user.id);
  }

  @Post('activities')
  createActivity(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateActivityDto,
  ) {
    return this.activities.create(user.id, dto);
  }

  @Patch('activities/:id')
  updateActivity(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateActivityDto,
  ) {
    return this.activities.update(user.id, id, dto);
  }

  @Delete('activities/:id')
  @HttpCode(204)
  removeActivity(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.activities.remove(user.id, id);
  }
}
