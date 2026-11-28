import type { Book } from '../types/book'
import BookStatusBadge from './BookStatusBadge'

const actionStyle =
  'min-h-11 rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60'

function BookListItem({
  book,
  disabled,
  onEdit,
  onDelete,
}: {
  book: Book
  disabled: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <li className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:px-8 sm:py-6">
      <div className="min-w-0">
        <h2 className="text-lg leading-snug font-semibold tracking-tight wrap-anywhere">
          {book.title}
        </h2>
        <p className="mt-1 text-sm leading-relaxed wrap-anywhere text-zinc-600">
          {book.author}
        </p>
      </div>
      <div className="flex w-full max-w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end sm:gap-5">
        <BookStatusBadge status={book.status} />
        <div className="flex flex-wrap gap-2">
          <button
            id={`edit-book-${book.id}`}
            type="button"
            aria-label={`Edit ${book.title}`}
            disabled={disabled}
            onClick={onEdit}
            className={`${actionStyle} bg-blue-50 text-blue-700 hover:bg-blue-100`}
          >
            Edit
          </button>
          <button
            id={`delete-book-${book.id}`}
            type="button"
            aria-label={`Delete ${book.title}`}
            aria-haspopup="dialog"
            disabled={disabled}
            onClick={onDelete}
            className={`${actionStyle} inline-flex items-center gap-2 text-zinc-600 hover:bg-red-50 hover:text-red-700 focus-visible:bg-red-50 focus-visible:text-red-700`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-4 shrink-0"
            >
              <path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6" />
            </svg>
            Delete
          </button>
        </div>
      </div>
    </li>
  )
}

export default BookListItem
