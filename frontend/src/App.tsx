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
  const [dirty, setDirty] = useState(false)
  const [formVersion, setFormVersion] = useState(0)
  const [adding, setAdding] = useState(false)
  const [deletingId, setDeletingId] = useState<number>()
  const [message, setMessage] = useState('')
  const focusTarget = useRef<string>(undefined)
  const deletion = useDeleteBook()
  const busy = useIsMutating({ mutationKey: ['book-write'] }) > 0
  const deletingBook = books?.find((book) => book.id === deletingId)

  useEffect(() => {
    if (focusTarget.current) {
      document.getElementById(focusTarget.current)?.focus()
      focusTarget.current = undefined
    }
  })

  function canSwitch() {
    return !busy && (!dirty || window.confirm('Discard your unsaved changes?'))
  }

  function resetForm() {
    setEditing(undefined)
    setAdding(false)
    setDirty(false)
    setFormVersion((version) => version + 1)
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
          if (busy || (editing && !canSwitch())) return
          if (editing) resetForm()
          setAdding(true)
          setDeletingId(undefined)
          deletion.reset()
          setMessage('')
        }}
      />

      <main>
        <AddBookForm
          key={`${formVersion}-${editing?.id ?? 'add'}`}
          book={editing}
          open={adding || Boolean(editing)}
          disabled={busy}
          onDirtyChange={setDirty}
          onClose={(saved) => {
            focusTarget.current = editing
              ? `edit-book-${editing.id}`
              : 'add-book-trigger'
            setMessage(saved ? (editing ? 'Book updated.' : 'Book added.') : '')
            if (editing || saved) resetForm()
            else setAdding(false)
          }}
        />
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

          {books !== undefined && books.length > 0 && (
            <ul aria-label="Books" className="divide-y divide-black/5">
              {books.map((book) => (
                <BookListItem
                  key={book.id}
                  book={book}
                  disabled={busy}
                  onEdit={() => {
                    if (editing?.id === book.id || !canSwitch()) return
                    setDirty(false)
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
