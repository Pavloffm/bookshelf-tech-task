import type { BookStatus } from '../types/book'

const statusLabels: Record<BookStatus, string> = {
  reading: 'Reading',
  want_to_read: 'Want to read',
  finished: 'Finished',
}

const statusStyles: Record<BookStatus, string> = {
  reading: 'bg-emerald-50 text-emerald-800',
  want_to_read: 'bg-amber-50 text-amber-900',
  finished: 'bg-zinc-100 text-zinc-600',
}

function BookStatusBadge({ status }: { status: BookStatus }) {
  return (
    <span
      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${statusStyles[status]}`}
    >
      {statusLabels[status]}
    </span>
  )
}

export default BookStatusBadge
