import BookListItem from './components/BookListItem'
import { useEffect, useRef, useState } from 'react'
import { useIsMutating } from '@tanstack/react-query'
import AddBookForm from './components/AddBookForm'
import Header from './components/Header'
import DeleteBookDialog from './components/DeleteBookDialog'
import { useBooks } from './hooks/useBooks'
import { useDeleteBook } from './hooks/useDeleteBook'
import type { Book } from './types/book'

function App() {
  const { data: books, isPending, isError, isFetching, refetch } = useBooks()
  const [editing, setEditing] = useState<Book>()
  const [editDirty, setEditDirty] = useState(false)
  const [addFormVersion, setAddFormVersion] = useState(0)
  const [adding, setAdding] = useState(false)
  const [deletingId, setDeletingId] = useState<number>()
  const [message, setMessage] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const focusTarget = useRef<string>(undefined)
  const deletion = useDeleteBook()
  const busy = useIsMutating({ mutationKey: ['book-write'] }) > 0
  const deletingBook = books?.find((book) => book.id === deletingId)
  const visibleBooks = books?.filter(
    (book) => statusFilter === 'all' || book.status === statusFilter,
  )

  useEffect(() => {
    if (focusTarget.current) {
      const target =
        document.getElementById(focusTarget.current) ??
        document.getElementById('status-filter')
      target?.focus()
      focusTarget.current = undefined
    }
  })

  function canSwitchEdit() {
    return (
      !busy && (!editDirty || window.confirm('Discard your unsaved changes?'))
    )
  }

  function resetEdit() {
    setEditing(undefined)
    setEditDirty(false)
  }

  async function confirmDelete() {
    if (busy || deletingId === undefined) return
    try {
      await deletion.mutateAsync(deletingId)
      setDeletingId(undefined)
      setMessage('Book deleted.')
      focusTarget.current = 'add-book-trigger'
    } catch {
      // Keep the confirmation open so the user can retry.
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 text-[#1d1d1f] sm:px-8 sm:py-16">
      <Header
        disabled={busy}
        onAddBook={() => {
          if (busy || (editing && !canSwitchEdit())) return
          if (editing) resetEdit()
          setAdding(true)
          setDeletingId(undefined)
          deletion.reset()
          setMessage('')
        }}
      />

      <main>
        <AddBookForm
          key={addFormVersion}
          open={adding}
          disabled={busy}
          onClose={(saved) => {
            focusTarget.current = 'add-book-trigger'
            setMessage(saved ? 'Book added.' : '')
            setAdding(false)
            if (saved) setAddFormVersion((version) => version + 1)
          }}
        />
        {editing && (
          <AddBookForm
            key={editing.id}
            book={editing}
            open
            disabled={busy}
            onDirtyChange={setEditDirty}
            onClose={(saved) => {
              focusTarget.current = `edit-book-${editing.id}`
              setMessage(saved ? 'Book updated.' : '')
              resetEdit()
            }}
          />
        )}
        {deletingBook && (
          <DeleteBookDialog
            key={deletingBook.id}
            book={deletingBook}
            pending={busy}
            error={
              deletion.isError
                ? deletion.error instanceof TypeError
                  ? "Couldn't delete your book. Check your connection and try again."
                  : deletion.error.message
                : undefined
            }
            onConfirm={() => void confirmDelete()}
            onCancel={() => {
              if (busy) return
              setDeletingId(undefined)
              deletion.reset()
              focusTarget.current = `delete-book-${deletingBook.id}`
            }}
          />
        )}
        <p
          aria-live="polite"
          className={message ? 'mb-6 text-sm text-emerald-800' : 'sr-only'}
        >
          {message}
        </p>

        <div className="mb-5 flex flex-wrap items-center gap-3">
          <label htmlFor="status-filter" className="text-sm font-medium">
            Status
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            disabled={busy}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60"
          >
            <option value="all">All books</option>
            <option value="reading">Reading</option>
            <option value="want_to_read">Want to read</option>
            <option value="finished">Finished</option>
          </select>
        </div>

        <section
          aria-label="Your books"
          className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-[0_2px_12px_rgb(0_0_0/0.03)]"
        >
          {isPending && (
            <div
              role="status"
              className="flex min-h-64 items-center justify-center gap-3 text-stone-600"
            >
              <span
                aria-hidden="true"
                className="size-5 animate-spin rounded-full border-2 border-stone-300 border-t-blue-700 motion-reduce:animate-none"
              />
              Loading your books…
            </div>
          )}

          {isError && (
            <div
              role="alert"
              className="flex min-h-32 flex-wrap items-center justify-between gap-4 p-6 sm:p-8"
            >
              <div>
                <p className="font-medium">Couldn't load your books</p>
                {books !== undefined && (
                  <p className="mt-1 text-sm text-stone-600">
                    Showing your last loaded books.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isFetching}
                className="min-h-11 rounded-full bg-blue-700 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60"
              >
                {isFetching ? 'Retrying…' : 'Retry'}
              </button>
            </div>
          )}

          {books?.length === 0 && (
            <div
              role="status"
              className="flex min-h-64 flex-col items-center justify-center gap-2 p-6 text-center"
            >
              <h2 className="text-xl font-semibold tracking-tight">
                Your bookshelf is empty.
              </h2>
              <p className="text-stone-600">
                Your books will appear here once added.
              </p>
            </div>
          )}

          {books !== undefined &&
            books.length > 0 &&
            visibleBooks?.length === 0 && (
              <div
                role="status"
                className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center"
              >
                <h2 className="text-xl font-semibold tracking-tight">
                  No books with this status.
                </h2>
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className="min-h-11 rounded-full bg-blue-50 px-5 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
                >
                  Show all books
                </button>
              </div>
            )}

          {visibleBooks !== undefined && visibleBooks.length > 0 && (
            <ul aria-label="Books" className="divide-y divide-black/5">
              {visibleBooks.map((book) => (
                <BookListItem
                  key={book.id}
                  book={book}
                  disabled={busy}
                  onEdit={() => {
                    if (editing?.id === book.id || !canSwitchEdit()) return
                    setAdding(false)
                    setEditDirty(false)
                    setEditing(book)
                    setDeletingId(undefined)
                    deletion.reset()
                    setMessage('')
                  }}
                  onDelete={() => {
                    if (busy) return
                    setDeletingId(book.id)
                    deletion.reset()
                    setMessage('')
                  }}
                />
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}

export default App
