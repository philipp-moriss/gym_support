import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai';
import { ProgramModule } from '../program';
import { JOURNAL } from '../shared';
import { JournalController } from './controllers/journal.controller';
import { Activity } from './entities/activity.entity';
import { DayNote } from './entities/day-note.entity';
import { Drafts } from './entities/drafts.entity';
import { Entry } from './entities/entry.entity';
import { ActivitiesService } from './services/activities.service';
import { DayNotesService } from './services/day-notes.service';
import { DraftsService } from './services/drafts.service';
import { EntriesService } from './services/entries.service';
import { JournalImportService } from './services/journal-import.service';

/** Дневник: записи тренировок, заметки дней, импорт и черновики правок. */
@Module({
  imports: [
    TypeOrmModule.forFeature([Entry, Drafts, Activity, DayNote]),
    ProgramModule,
    AiModule,
  ],
  controllers: [JournalController],
  providers: [
    EntriesService,
    DraftsService,
    ActivitiesService,
    DayNotesService,
    JournalImportService,
    { provide: JOURNAL, useExisting: EntriesService },
  ],
  exports: [JOURNAL],
})
export class JournalModule {}
