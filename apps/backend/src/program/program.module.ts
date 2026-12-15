import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai';
import { EXERCISE_CATALOG, PROGRAM, PROGRAM_SEEDER } from '../shared';
import { CatalogController } from './controllers/catalog.controller';
import {
  ProgramChangesController,
  ProgramController,
} from './controllers/program.controller';
import { CatalogExercise } from './entities/catalog-exercise.entity';
import { Exercise } from './entities/exercise.entity';
import { ProgramChange } from './entities/program-change.entity';
import { ProgramDay } from './entities/program-day.entity';
import { ProgramSettings } from './entities/program-settings.entity';
import { Program } from './entities/program.entity';
import { CatalogService } from './services/catalog.service';
import { ProgramImportService } from './services/program-import.service';
import { ProgramService } from './services/program.service';

/** Программа тренировок пользователя: свои упражнения, веса, расписание, журнал правок тренера, каталог. */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Exercise,
      ProgramSettings,
      ProgramChange,
      CatalogExercise,
      Program,
      ProgramDay,
    ]),
    AiModule,
  ],
  controllers: [ProgramChangesController, ProgramController, CatalogController],
  providers: [
    ProgramService,
    ProgramImportService,
    CatalogService,
    { provide: PROGRAM_SEEDER, useExisting: ProgramService },
    { provide: PROGRAM, useExisting: ProgramService },
    { provide: EXERCISE_CATALOG, useExisting: CatalogService },
  ],
  exports: [PROGRAM_SEEDER, PROGRAM, EXERCISE_CATALOG],
})
export class ProgramModule {}
