import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BodyWeight } from '../entities/body-weight.entity';

/** Вес тела по дням: список, запись (перезапись за тот же день), удаление. */
@Injectable()
export class BodyWeightService {
  constructor(
    @InjectRepository(BodyWeight) private weights: Repository<BodyWeight>,
  ) {}

  /** Все взвешивания, старые сверху. */
  async list(userId: string) {
    const rows = await this.weights.find({
      where: { userId },
      order: { date: 'ASC' },
    });
    return rows.map(({ date, kg }) => ({ date, kg }));
  }

  async set(userId: string, date: string, kg: number) {
    await this.weights.upsert(
      { userId, date, kg: Math.round(kg * 10) / 10 },
      { conflictPaths: ['userId', 'date'] },
    );
    return { date, kg: Math.round(kg * 10) / 10 };
  }

  async remove(userId: string, date: string) {
    const { affected } = await this.weights.delete({ userId, date });
    if (!affected) throw new NotFoundException();
  }
}
