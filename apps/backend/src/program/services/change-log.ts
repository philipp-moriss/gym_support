import type { EntityManager } from 'typeorm';
import type { ProgramActor } from '../../shared';
import { ProgramChange } from '../entities/program-change.entity';
import type { FieldChange } from './changes';

/** Правки чужими руками — в журнал клиента, с программой и упражнением. */
export async function logChanges(
  m: EntityManager,
  userId: string,
  program: { id: string | null; title: string },
  actor: ProgramActor,
  exercise: { id: string; name: string } | null,
  fields: FieldChange[],
) {
  if (!fields.length) return;
  await m.insert(
    ProgramChange,
    fields.map((f) => ({
      ...f,
      userId,
      programId: program.id,
      program: program.title,
      actorId: actor.id,
      source: actor.source,
      reason: actor.reason?.trim() || null,
      exerciseId: exercise?.id ?? null,
      exercise: exercise?.name ?? null,
    })),
  );
}

/** Правки пишутся в журнал, только когда программу меняет не владелец. */
export const foreign = (
  userId: string,
  actor?: ProgramActor,
): actor is ProgramActor => !!actor && actor.id !== userId;
