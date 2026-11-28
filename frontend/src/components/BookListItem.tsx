import type { Book } from '../types/book'
import BookStatusBadge from './BookStatusBadge'

function BookListItem({ book }: { book: Book }) {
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
      <BookStatusBadge status={book.status} />
    </li>
  )
}

export default BookListItem
