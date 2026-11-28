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
  'mt-2 min-h-11 w-full rounded-md border border-stone-400 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800'
const buttonStyle =
  'min-h-11 rounded-md px-5 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-60'

function AddBookForm({
  book,
  initiallyOpen = false,
  disabled = false,
  onDirtyChange,
  onEditClose,
  onSwitchToAdd,
  onAddOpen,
}: {
  book?: Book
  initiallyOpen?: boolean
  disabled?: boolean
  onDirtyChange?: (dirty: boolean) => void
  onEditClose?: (saved: boolean) => void
  onSwitchToAdd?: () => void
  onAddOpen?: () => void
}) {
  const [open, setOpen] = useState(Boolean(book) || initiallyOpen)
  const [draft, setDraft] = useState<CreateBookInput>(book ?? initialDraft)
  const [fields, setFields] = useState<
    Partial<Record<keyof CreateBookInput, string>>
  >({})
  const [message, setMessage] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const restoreFocus = useRef(false)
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
    if (!open && restoreFocus.current) {
      trigger.current?.focus()
      restoreFocus.current = false
    }
  }, [open])

  function close() {
    if (book) {
      if (dirty && !window.confirm('Discard your unsaved changes?')) return
      onEditClose?.(false)
      return
    }
    restoreFocus.current = true
    setOpen(false)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (book) {
      try {
        await update.mutateAsync({ id: book.id, status: draft.status })
        onEditClose?.(true)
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
    setMessage('')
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
      setMessage('Book added.')
      close()
    } catch (error) {
      if (error instanceof CreateBookError) setFields(error.fields)
    }
  }

  return (
    <div className="mb-10">
      <button
        ref={trigger}
        id="add-book-trigger"
        type="button"
        aria-expanded={open}
        aria-controls="add-book-form"
        hidden={open && !book}
        disabled={pending}
        onClick={() => {
          if (book) {
            onSwitchToAdd?.()
            return
          }
          onAddOpen?.()
          setMessage('')
          setOpen(true)
        }}
        className={`${buttonStyle} bg-emerald-800 text-white hover:bg-emerald-900`}
      >
        Add book
      </button>
      {open && (
        <form
          ref={form}
          id="add-book-form"
          aria-labelledby="add-book-heading"
          noValidate
          onSubmit={(event) => void submit(event)}
          className={`${book ? 'mt-6 ' : ''}border-t border-stone-300 pt-6`}
        >
          <h2 id="add-book-heading" className="font-serif text-2xl">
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
          {activeMutation.isError && (
            <p role="alert" className="mt-5 text-sm text-red-800">
              {book
                ? update.error instanceof TypeError
                  ? "Couldn't save your book. Check your connection and try again."
                  : update.error?.message
                : mutation.error instanceof CreateBookError
                  ? mutation.error.message
                  : "Couldn't add your book. Check your connection and try again."}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={pending}
              className={`${buttonStyle} bg-emerald-800 text-white hover:bg-emerald-900`}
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
              className={`${buttonStyle} border border-stone-400 hover:bg-stone-100`}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      <p
        aria-live="polite"
        className={message ? 'mt-3 text-sm text-emerald-800' : 'sr-only'}
      >
        {message}
      </p>
    </div>
  )
}

export default AddBookForm
