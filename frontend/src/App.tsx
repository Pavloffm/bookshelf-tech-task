import BookListItem from './components/BookListItem'
import { useEffect, useRef, useState } from 'react'
import { useIsMutating } from '@tanstack/react-query'
import AddBookForm from './components/AddBookForm'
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
    <main className="mx-auto max-w-4xl px-5 py-12 text-stone-900 sm:px-8 sm:py-20">
      <header className="mb-10">
        <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">
          My bookshelf
        </h1>
      </header>

      <AddBookForm
        key={`${formVersion}-${editing?.id ?? 'add'}`}
        book={editing}
        initiallyOpen={adding}
        disabled={busy}
        onDirtyChange={setDirty}
        onAddOpen={() => {
          setDeletingId(undefined)
          deletion.reset()
          setMessage('')
        }}
        onEditClose={(saved) => {
          focusTarget.current = `edit-book-${editing?.id}`
          setMessage(saved ? 'Book updated.' : '')
          resetForm()
        }}
        onSwitchToAdd={() => {
          if (!canSwitch()) return
          resetForm()
          setAdding(true)
          setMessage('')
        }}
      />
      <p
        aria-live="polite"
        className={message ? 'mb-6 text-sm text-emerald-800' : 'sr-only'}
      >
        {message}
      </p>

      <section
        aria-label="Your books"
        className="min-h-64 border-t border-stone-300"
      >
        {isPending && (
          <div
            role="status"
            className="flex min-h-64 items-center justify-center gap-3 text-stone-600"
          >
            <span
              aria-hidden="true"
              className="size-5 animate-spin rounded-full border-2 border-stone-300 border-t-emerald-800 motion-reduce:animate-none"
            />
            Loading your books…
          </div>
        )}

        {isError && (
          <div
            role="alert"
            className="flex min-h-32 flex-wrap items-center justify-between gap-4 py-6"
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
              className="min-h-11 rounded-md bg-emerald-800 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-60"
            >
              {isFetching ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        )}

        {books?.length === 0 && (
          <div
            role="status"
            className="flex min-h-64 flex-col items-center justify-center gap-2 text-center"
          >
            <h2 className="font-serif text-2xl">Your bookshelf is empty.</h2>
            <p className="text-stone-600">
              Your books will appear here once added.
            </p>
          </div>
        )}

        {books !== undefined && books.length > 0 && (
          <ul aria-label="Books" className="divide-y divide-stone-200">
            {books.map((book) => (
              <BookListItem
                key={book.id}
                book={book}
                disabled={busy}
                confirmingDelete={deletingId === book.id}
                deleting={deletion.isPending && deletingId === book.id}
                error={
                  deletingId === book.id && deletion.isError
                    ? deletion.error instanceof TypeError
                      ? "Couldn't delete your book. Check your connection and try again."
                      : deletion.error.message
                    : undefined
                }
                onEdit={() => {
                  if (editing?.id === book.id || !canSwitch()) return
                  setDirty(false)
                  setEditing(book)
                  setDeletingId(undefined)
                  deletion.reset()
                  setMessage('')
                }}
                onDelete={() => {
                  if (!canSwitch()) return
                  resetForm()
                  setDeletingId(book.id)
                  deletion.reset()
                  setMessage('')
                }}
                onConfirmDelete={() => void confirmDelete()}
                onCancelDelete={() => {
                  setDeletingId(undefined)
                  deletion.reset()
                  focusTarget.current = `delete-book-${book.id}`
                }}
              />
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

export default App
