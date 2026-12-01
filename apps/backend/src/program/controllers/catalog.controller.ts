import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../shared';
import { CatalogService } from '../services/catalog.service';

/**
 * Каталог упражнений: выбрать и скопировать в программу. Данные общие, поэтому
 * путь вне `/program` — web не шлёт сюда `X-Client-Id` в кабинете тренера.
 */
@ApiTags('program')
@ApiBearerAuth()
@Roles('client', 'coach')
@Controller('exercise-catalog')
export class CatalogController {
  constructor(private catalog: CatalogService) {}

  /** Видимые упражнения, по мышцам и порядку. */
  @Get()
  list() {
    return this.catalog.listVisible();
  }
}
