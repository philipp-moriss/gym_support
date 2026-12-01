import { useQuery } from '@tanstack/react-query'
import { useActivities } from '@/entities/activity'
import { dayNotesQuery, useEntries } from '@/entities/entry'
import { useProgram } from '@/entities/program'
import { useScopedRoutes } from '@/shared/config'
import { PageState } from '@/shared/ui'
import { JournalList } from '@/widgets/journal-list'

export function JournalPage() {
  const program = useProgram()
  const journal = useEntries()
  const activities = useActivities()
  // Заметки дней — дополнение: без них дневник всё равно показываем.
  const dayNotes = useQuery(dayNotesQuery())
  const { clientId, journalBack } = useScopedRoutes()
  if (
    (program.isError && !program.data) ||
    (journal.isError && !journal.data) ||
    (activities.isError && !activities.data)
  )
    return (
      <PageState
        error
        onRetry={() =>
          void Promise.all([
            program.refetch(),
            journal.refetch(),
            activities.refetch(),
          ])
        }
      />
    )
  if (!program.data || !journal.data || !activities.data) return <PageState />
  return (
    <JournalList
      entries={journal.entries}
      activities={activities.data}
      dayNotes={dayNotes.data ?? []}
      exercises={program.data.exercises}
      back={journalBack}
      readOnly={!!clientId}
    />
  )
}
