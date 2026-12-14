import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  BadRequestException,
  type PipeTransform,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  AdminOnly,
  BARCODES,
  EXERCISE_CATALOG,
  PROMPTS,
  type AiSlot,
  type Barcodes,
  type ExerciseCatalog,
  type Prompts,
} from '../../shared';
import {
  AdminLoginDto,
  AssignCoachDto,
  BarcodeQueryDto,
  CreateAdminDto,
  CreateCatalogDto,
  CreateCoachDto,
  PromptDto,
  UpdateBarcodeDto,
  UpdateCatalogDto,
  UpdateClientDto,
  UpdateCoachDto,
} from '../dto/admin.dto';
import { AdminRoute, type AdminUser } from '../guards/admin.guard';
import { AdminPanelService } from '../services/admin-panel.service';
import { AdminsService } from '../services/admins.service';

/** Штрихкод в пути — 8–14 цифр. */
class ParseCodePipe implements PipeTransform<string, string> {
  transform(value: string) {
    if (!/^\d{8,14}$/.test(value))
      throw new BadRequestException('Штрихкод — от 8 до 14 цифр');
    return value;
  }
}

@ApiTags('admin')
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private admins: AdminsService) {}

  /** 5 неверных паролей подряд — блокировка на 15 минут; плюс лимит по IP. */
  @AdminOnly()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: AdminLoginDto) {
    return this.admins.login(dto.login, dto.password);
  }

  @AdminRoute()
  @Get('me')
  me(@Req() req: Request & { admin: AdminUser }) {
    return req.admin;
  }
}

@ApiTags('admin')
@AdminRoute()
@Controller('admin')
export class AdminController {
  constructor(
    private panel: AdminPanelService,
    private admins: AdminsService,
    @Inject(PROMPTS) private prompts: Prompts,
    @Inject(EXERCISE_CATALOG) private catalog: ExerciseCatalog,
    @Inject(BARCODES) private barcodes: Barcodes,
  ) {}

  @Get('coaches')
  coaches() {
    return this.panel.coaches();
  }

  /** Новый тренер: код входа в ответе один раз. */
  @Post('coaches')
  createCoach(@Body() dto: CreateCoachDto) {
    return this.panel.createCoach(dto.name);
  }

  @Patch('coaches/:id')
  updateCoach(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCoachDto,
  ) {
    return this.panel.updateCoach(id, dto);
  }

  /** Новый код тренеру: старый перестаёт работать, все его сессии закрываются. */
  @Post('coaches/:id/code')
  @HttpCode(200)
  resetCode(@Param('id', ParseUUIDPipe) id: string) {
    return this.panel.resetCode(id, 'coach');
  }

  @Get('clients')
  clients() {
    return this.panel.clients();
  }

  @Patch('clients/:id')
  updateClient(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClientDto,
  ) {
    return this.panel.updateClient(id, dto);
  }

  /** Новый код клиенту, который потерял свой: старый перестаёт работать. */
  @Post('clients/:id/code')
  @HttpCode(200)
  resetClientCode(@Param('id', ParseUUIDPipe) id: string) {
    return this.panel.resetCode(id, 'client');
  }

  @Put('clients/:id/coach')
  @HttpCode(204)
  assign(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AssignCoachDto) {
    return this.panel.assign(id, dto.coachId);
  }

  @Get('prompts')
  promptList() {
    return this.prompts.list();
  }

  @Put('prompts/:slot')
  updatePrompt(@Param('slot') slot: AiSlot, @Body() dto: PromptDto) {
    return this.prompts.update(slot, dto.text);
  }

  /** Вернуть встроенный текст промпта. */
  @Delete('prompts/:slot')
  resetPrompt(@Param('slot') slot: AiSlot) {
    return this.prompts.reset(slot);
  }

  /** Каталог упражнений целиком, со скрытыми. */
  @Get('catalog')
  catalogList() {
    return this.catalog.listAll();
  }

  @Post('catalog')
  createCatalog(@Body() dto: CreateCatalogDto) {
    return this.catalog.create(dto);
  }

  /** Правка и «скрыть» (`hidden: true`); удаления нет. */
  @Patch('catalog/:id')
  updateCatalog(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCatalogDto,
  ) {
    return this.catalog.update(id, dto);
  }

  /** Общая база штрихкодов: поиск по коду или названию, фильтр по источнику. */
  @Get('barcodes')
  barcodeList(@Query() query: BarcodeQueryDto) {
    return this.barcodes.list(query);
  }

  /** Исправить ошибку в составе, названии или порции. */
  @Patch('barcodes/:code')
  updateBarcode(
    @Param('code', new ParseCodePipe()) code: string,
    @Body() dto: UpdateBarcodeDto,
  ) {
    return this.barcodes.update(code, dto);
  }

  /** Удалить запись: следующий скан снова спросит Open Food Facts. */
  @Delete('barcodes/:code')
  @HttpCode(204)
  removeBarcode(@Param('code', new ParseCodePipe()) code: string) {
    return this.barcodes.remove(code);
  }

  @Get('ai/stats')
  aiStats() {
    return this.panel.aiStats();
  }

  @Get('admins')
  adminList() {
    return this.admins.list();
  }

  @Post('admins')
  createAdmin(@Body() dto: CreateAdminDto) {
    return this.admins.create(dto.login, dto.password);
  }
}
