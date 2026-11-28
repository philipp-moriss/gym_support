import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai';
import { PROGRAM, PROGRAM_SEEDER } from '../shared';
import {
  ProgramChangesController,
  ProgramController,
} from './controllers/program.controller';
import { Exercise } from './entities/exercise.entity';
import { ProgramChange } from './entities/program-change.entity';
import { ProgramSettings } from './entities/program-settings.entity';
import { ProgramImportService } from './services/program-import.service';
import { ProgramService } from './services/program.service';

/** Программа тренировок пользователя: свои упражнения, веса, расписание, журнал правок тренера. */
@Module({
  imports: [
    TypeOrmModule.forFeature([Exercise, ProgramSettings, ProgramChange]),
    AiModule,
  ],
  controllers: [ProgramChangesController, ProgramController],
  providers: [
    ProgramService,
    ProgramImportService,
    { provide: PROGRAM_SEEDER, useExisting: ProgramService },
    { provide: PROGRAM, useExisting: ProgramService },
  ],
  exports: [PROGRAM_SEEDER, PROGRAM],
})
export class ProgramModule {}
