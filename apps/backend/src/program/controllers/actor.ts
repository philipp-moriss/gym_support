import type { AuthUser, ProgramActor } from '../../shared';

/** Тренер от имени клиента: его правки попадают в журнал правок клиента. */
export const actorOf = (user: AuthUser): ProgramActor | undefined =>
  user.actorId ? { id: user.actorId, source: 'manual' } : undefined;
