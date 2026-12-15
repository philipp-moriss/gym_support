import { BadRequestException } from '@nestjs/common';

/** Программ на аккаунт, не больше. */
export const MAX_PROGRAMS = 10;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Программа снова активна: старт цикла сдвигается на целые недели паузы,
 * чтобы продолжить с той недели, где ушёл.
 */
export const resumeStartDate = (
  startDate: string,
  pausedAt: Date,
  now: Date,
): string => {
  const weeks = Math.floor((now.getTime() - pausedAt.getTime()) / WEEK_MS);
  if (weeks <= 0) return startDate;
  const d = new Date(`${startDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
};

/** Название программы: без лишних пробелов, 1–60 символов. */
export const normalizeTitle = (raw: string): string => {
  const title = raw.trim().replace(/\s+/g, ' ');
  if (!title || title.length > 60)
    throw new BadRequestException('Название программы — от 1 до 60 символов');
  return title;
};
