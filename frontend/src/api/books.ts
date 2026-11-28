import type { Book, CreateBookInput } from '../types/book'

export class CreateBookError extends Error {
  fields: Partial<Record<keyof CreateBookInput, string>>

  constructor(
    message: string,
    fields: Partial<Record<keyof CreateBookInput, string>> = {},
  ) {
    super(message)
    this.fields = fields
  }
}

export async function createBook(input: CreateBookInput): Promise<Book> {
  const response = await fetch('/api/books', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  if (response.status === 409) {
    throw new CreateBookError('Already in your list.')
  }
  if (response.status === 422) {
    const body = await response.json()
    const fields: Partial<Record<keyof CreateBookInput, string>> = {}
    for (const issue of body.detail ?? []) {
      const field: unknown = issue.loc?.[1]
      if (field === 'title' || field === 'author' || field === 'status') {
        fields[field] = issue.msg
      }
    }
    throw new CreateBookError('Check the book details and try again.', fields)
  }
  if (!response.ok) {
    throw new CreateBookError("Couldn't add your book. Please try again.")
  }
  return response.json()
}

export async function getBooks(signal?: AbortSignal): Promise<Book[]> {
  const response = await fetch('/api/books', { signal })

  if (!response.ok) {
    throw new Error(`Couldn't load books (${response.status})`)
  }

  return response.json()
}
