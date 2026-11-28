import { useEffect, useRef } from 'react'
import type { Book } from '../types/book'

const buttonStyle =
  'min-h-11 rounded-full px-5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60'

function DeleteBookDialog({
  book,
  pending,
  error,
  onConfirm,
  onCancel,
}: {
  book: Book
  pending: boolean
  error?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const modal = dialog.current!
    const previousOverflow = document.body.style.overflow
    modal.showModal()
    cancelButton.current?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      modal.close()
      document.body.style.overflow = previousOverflow
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="delete-book-heading"
      aria-describedby="delete-book-description"
      onCancel={(event) => {
        event.preventDefault()
        if (!pending) onCancel()
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-black/5 bg-white p-6 text-[#1d1d1f] shadow-[0_24px_80px_rgb(0_0_0/0.2)] backdrop:bg-black/30 sm:p-8"
    >
      <h2
        id="delete-book-heading"
        className="text-2xl font-semibold tracking-tight wrap-anywhere"
      >
        Delete “{book.title}”?
      </h2>
      <p
        id="delete-book-description"
        className="mt-3 text-sm leading-relaxed text-zinc-600"
      >
        This removes it from your bookshelf. This cannot be undone.
      </p>
      <div className="mt-3 min-h-10">
        {error && (
          <p role="alert" className="text-sm leading-5 text-red-800">
            {error}
          </p>
        )}
      </div>
      <div className="mt-3 flex flex-wrap justify-end gap-3 border-t border-black/5 pt-4">
        <button
          ref={cancelButton}
          type="button"
          disabled={pending}
          onClick={onCancel}
          className={`${buttonStyle} bg-zinc-100 text-zinc-700 hover:bg-zinc-200`}
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={onConfirm}
          className={`${buttonStyle} min-w-32 bg-red-700 text-white hover:bg-red-800`}
        >
          {pending ? 'Deleting…' : 'Delete book'}
        </button>
      </div>
    </dialog>
  )
}

export default DeleteBookDialog
