import type { Book } from '../types/book'
import BookStatusBadge from './BookStatusBadge'

const actionStyle =
  'min-h-11 rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-60'

function BookListItem({
  book,
  disabled,
  confirmingDelete,
  deleting,
  error,
  onEdit,
  onDelete,
  onConfirmDelete,
  onCancelDelete,
}: {
  book: Book
  disabled: boolean
  confirmingDelete: boolean
  deleting: boolean
  error?: string
  onEdit: () => void
  onDelete: () => void
  onConfirmDelete: () => void
  onCancelDelete: () => void
}) {
  return (
    <li className="flex flex-col items-start gap-3 py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <h2 className="text-lg leading-snug font-semibold wrap-anywhere">
          {book.title}
        </h2>
        <p className="mt-1 text-sm leading-relaxed wrap-anywhere text-stone-600">
          {book.author}
        </p>
      </div>
      <div className="flex max-w-full flex-col items-start gap-3 sm:items-end">
        <BookStatusBadge status={book.status} />
        {confirmingDelete ? (
          <div className="max-w-sm sm:text-right">
            <p className="text-sm wrap-anywhere">
              Delete “{book.title}”? This cannot be undone.
            </p>
            <div className="mt-2 flex flex-wrap gap-2 sm:justify-end">
              <button
                type="button"
                disabled={disabled}
                onClick={onConfirmDelete}
                className={`${actionStyle} bg-red-800 text-white hover:bg-red-900`}
              >
                {deleting ? 'Deleting…' : 'Delete book'}
              </button>
              <button
                type="button"
                autoFocus
                disabled={disabled}
                onClick={onCancelDelete}
                className={`${actionStyle} border border-stone-400 hover:bg-stone-100`}
              >
                Cancel
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-2 text-sm text-red-800">
                {error}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              id={`edit-book-${book.id}`}
              type="button"
              aria-label={`Edit ${book.title}`}
              disabled={disabled}
              onClick={onEdit}
              className={`${actionStyle} border border-stone-400 hover:bg-stone-100`}
            >
              Edit
            </button>
            <button
              id={`delete-book-${book.id}`}
              type="button"
              aria-label={`Delete ${book.title}`}
              disabled={disabled}
              onClick={onDelete}
              className={`${actionStyle} text-red-800 hover:bg-red-50`}
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </li>
  )
}

export default BookListItem
