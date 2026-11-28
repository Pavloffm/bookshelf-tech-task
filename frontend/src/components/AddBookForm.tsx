import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CreateBookError } from '../api/books'
import { useAddBook } from '../hooks/useAddBook'
import { useUpdateBook } from '../hooks/useUpdateBook'
import type { Book, CreateBookInput } from '../types/book'

const initialDraft: CreateBookInput = {
  title: '',
  author: '',
  status: 'want_to_read',
}

const inputStyle =
  'mt-2 min-h-12 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700'
const buttonStyle =
  'min-h-11 rounded-full px-5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60'

function AddBookForm({
  book,
  open,
  disabled = false,
  onDirtyChange,
  onClose,
}: {
  book?: Book
  open: boolean
  disabled?: boolean
  onDirtyChange?: (dirty: boolean) => void
  onClose: (saved: boolean) => void
}) {
  const [draft, setDraft] = useState<CreateBookInput>(book ?? initialDraft)
  const [fields, setFields] = useState<
    Partial<Record<keyof CreateBookInput, string>>
  >({})
  const dialog = useRef<HTMLDialogElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const mutation = useAddBook()
  const update = useUpdateBook()
  const activeMutation = book ? update : mutation
  const pending = disabled || activeMutation.isPending
  const dirty = book
    ? draft.status !== book.status
    : draft.title !== '' ||
      draft.author !== '' ||
      draft.status !== initialDraft.status

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  useEffect(() => {
    if (!open) return
    const modal = dialog.current!
    const previousOverflow = document.body.style.overflow
    modal.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      modal.close()
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  function close() {
    if (pending) return
    if (book && dirty && !window.confirm('Discard your unsaved changes?'))
      return
    onClose(false)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (book) {
      try {
        await update.mutateAsync({ id: book.id, status: draft.status })
        onClose(true)
      } catch {
        // The mutation error is rendered below without clearing the draft.
      }
      return
    }
    const input = {
      ...draft,
      title: draft.title.trim().replace(/\s+/gu, ' '),
      author: draft.author.trim().replace(/\s+/gu, ' '),
    }
    const errors: typeof fields = {}
    for (const field of ['title', 'author'] as const) {
      const limit = field === 'title' ? 200 : 100
      if (!input[field]) errors[field] = `Enter a ${field}.`
      else if (Array.from(input[field]).length > limit)
        errors[field] = `Use ${limit} characters or fewer.`
    }
    setFields(errors)
    mutation.reset()
    if (Object.keys(errors).length) {
      form.current
        ?.querySelector<HTMLInputElement>(`[name="${Object.keys(errors)[0]}"]`)
        ?.focus()
      return
    }
    try {
      await mutation.mutateAsync(input)
      setDraft(initialDraft)
      onClose(true)
    } catch (error) {
      if (error instanceof CreateBookError) setFields(error.fields)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="add-book-heading"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-black/5 bg-white p-6 text-[#1d1d1f] shadow-[0_24px_80px_rgb(0_0_0/0.2)] backdrop:bg-black/30 sm:p-8"
    >
      {open && (
        <form
          ref={form}
          id="add-book-form"
          aria-labelledby="add-book-heading"
          noValidate
          onSubmit={(event) => void submit(event)}
          className="space-y-6"
        >
          <h2
            id="add-book-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            {book ? 'Edit book' : 'Add a book'}
          </h2>
          {book && (
            <div className="mt-5 min-w-0">
              <p className="font-semibold wrap-anywhere">{book.title}</p>
              <p className="mt-1 text-sm wrap-anywhere text-stone-600">
                {book.author}
              </p>
            </div>
          )}
          <fieldset disabled={pending} className="mt-5 space-y-5">
            {!book &&
              (['title', 'author'] as const).map((field) => (
                <div key={field}>
                  <label
                    htmlFor={`book-${field}`}
                    className="text-sm font-medium"
                  >
                    {field === 'title' ? 'Title' : 'Author'}
                  </label>
                  <input
                    id={`book-${field}`}
                    name={field}
                    autoFocus={field === 'title'}
                    required
                    value={draft[field]}
                    aria-invalid={Boolean(fields[field])}
                    aria-describedby={
                      fields[field] ? `${field}-error` : undefined
                    }
                    onChange={(event) =>
                      setDraft({ ...draft, [field]: event.target.value })
                    }
                    className={inputStyle}
                  />
                  {fields[field] && (
                    <p
                      id={`${field}-error`}
                      className="mt-2 text-sm text-red-800"
                    >
                      {fields[field]}
                    </p>
                  )}
                </div>
              ))}
            <div>
              <label htmlFor="book-status" className="text-sm font-medium">
                Status
              </label>
              <select
                id="book-status"
                name="status"
                autoFocus={Boolean(book)}
                value={draft.status}
                aria-invalid={Boolean(fields.status)}
                aria-describedby={fields.status ? 'status-error' : undefined}
                onChange={(event) => {
                  const status = event.target.value
                  if (
                    status === 'reading' ||
                    status === 'want_to_read' ||
                    status === 'finished'
                  )
                    setDraft({ ...draft, status })
                }}
                className={inputStyle}
              >
                <option value="want_to_read">Want to read</option>
                <option value="reading">Reading</option>
                <option value="finished">Finished</option>
              </select>
              {fields.status && (
                <p id="status-error" className="mt-2 text-sm text-red-800">
                  {fields.status}
                </p>
              )}
            </div>
          </fieldset>
          <div>
            <div className="min-h-10">
              {activeMutation.isError && (
                <p role="alert" className="text-sm text-red-800">
                  {book
                    ? update.error instanceof TypeError
                      ? "Couldn't save your book. Check your connection and try again."
                      : update.error?.message
                    : mutation.error instanceof CreateBookError
                      ? mutation.error.message
                      : "Couldn't add your book. Check your connection and try again."}
                </p>
              )}
            </div>
            <div className="mt-3 flex flex-wrap justify-end gap-3 border-t border-black/5 pt-4">
              <button
                type="submit"
                disabled={pending}
                className={`${buttonStyle} bg-blue-700 text-white hover:bg-blue-800`}
              >
                {book
                  ? update.isPending
                    ? 'Saving…'
                    : 'Save changes'
                  : mutation.isPending
                    ? 'Adding…'
                    : 'Add book'}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={close}
                className={`${buttonStyle} bg-zinc-100 text-zinc-700 hover:bg-zinc-200`}
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  )
}

export default AddBookForm
