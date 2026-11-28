import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProgramModule } from '../program';
import { JOURNAL } from '../shared';
import { JournalController } from './controllers/journal.controller';
import { Activity } from './entities/activity.entity';
import { Drafts } from './entities/drafts.entity';
import { Entry } from './entities/entry.entity';
import { ActivitiesService } from './services/activities.service';
import { DraftsService } from './services/drafts.service';
import { EntriesService } from './services/entries.service';

/** Дневник: записи тренировок, импорт и черновики правок. */
@Module({
  imports: [TypeOrmModule.forFeature([Entry, Drafts, Activity]), ProgramModule],
  controllers: [JournalController],
  providers: [
    EntriesService,
    DraftsService,
    ActivitiesService,
    { provide: JOURNAL, useExisting: EntriesService },
  ],
  exports: [JOURNAL],
})
export class JournalModule {}
