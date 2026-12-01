import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DayNote } from '../entities/day-note.entity';

@Injectable()
export class DayNotesService {
  constructor(@InjectRepository(DayNote) private repo: Repository<DayNote>) {}

  /** Заметки дней, новые сверху. */
  list(userId: string) {
    return this.repo.find({ where: { userId }, order: { date: 'DESC' } });
  }

  /** Записать заметку дня; пустой текст — удалить. Вернёт заметку или null. */
  async put(userId: string, date: string, text: string) {
    const clean = text.trim();
    if (!clean) {
      await this.repo.delete({ userId, date });
      return null;
    }
    await this.repo.upsert({ userId, date, text: clean }, ['userId', 'date']);
    return this.repo.findOneByOrFail({ userId, date });
  }

  removeAll(userId: string) {
    return this.repo.delete({ userId });
  }
}
