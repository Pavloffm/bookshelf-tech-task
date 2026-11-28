import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Book } from './types/book'

const books: Book[] = [
  {
    id: 9,
    title: 'Dune',
    author: 'Frank Herbert',
    status: 'reading',
    created_at: '2026-01-01T00:00:00',
    updated_at: '2026-01-03T00:00:00',
  },
  {
    id: 2,
    title: 'A Wizard of Earthsea',
    author: 'Ursula K. Le Guin',
    status: 'want_to_read',
    created_at: '2026-01-01T00:00:00',
    updated_at: '2026-01-04T00:00:00',
  },
]

const fetchMock = vi.fn<typeof fetch>()
let client: QueryClient

function renderApp() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  )
}

function booksResponse(data = books) {
  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
  })
}

function rowFor(title: string) {
  const heading = screen.getByRole('heading', { name: title })
  const row = heading.closest('li')
  if (!row) throw new Error(`No list row for ${title}`)
  return within(row)
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  client.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('book actions', () => {
  it('edits only the status and displays the server-confirmed refreshed order', async () => {
    const updated = { ...books[0], status: 'finished' as const }
    fetchMock
      .mockResolvedValueOnce(booksResponse())
      .mockResolvedValueOnce(new Response(JSON.stringify(updated)))
      .mockResolvedValueOnce(booksResponse([books[1], updated]))
    renderApp()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Edit Dune' }))
    const form = screen.getByRole('form', { name: 'Edit book' })
    expect(within(form).getByText('Dune')).toBeDefined()
    expect(within(form).getByText('Frank Herbert')).toBeDefined()
    expect(
      (within(form).getByLabelText('Status') as HTMLSelectElement).value,
    ).toBe('reading')
    await user.selectOptions(within(form).getByLabelText('Status'), 'finished')
    await user.click(within(form).getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('list', { name: 'Books' })).toBeDefined()
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/books/9', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'finished' }),
    })
    expect(
      within(screen.getByRole('list', { name: 'Books' }))
        .getAllByRole('heading')
        .map((heading) => heading.textContent),
    ).toEqual(['A Wizard of Earthsea', 'Dune'])
    expect(rowFor('Dune').getByText('Finished')).toBeDefined()
  })

  it('supports cancelling and confirms dirty edits before switching rows', async () => {
    fetchMock.mockResolvedValueOnce(booksResponse())
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
    renderApp()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Edit Dune' }))
    await user.selectOptions(screen.getByLabelText('Status'), 'finished')
    await user.click(
      screen.getByRole('button', { name: 'Edit A Wizard of Earthsea' }),
    )
    expect(confirm).toHaveBeenCalled()
    const form = screen.getByRole('form', { name: 'Edit book' })
    expect(form).toBeDefined()
    expect(within(form).getByText('Dune')).toBeDefined()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('form', { name: 'Edit book' })).toBeNull()
    expect(rowFor('Dune').getByText('Reading')).toBeDefined()
  })

  it.each([
    ['not found', new Response(null, { status: 404 })],
    [
      'validation failure',
      new Response(
        JSON.stringify({
          detail: [{ loc: ['body', 'status'], msg: 'Invalid status' }],
        }),
        {
          status: 422,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    ],
    ['network failure', new TypeError('Failed to fetch')],
  ])(
    'shows an error and preserves the list after an edit %s',
    async (_label, failure) => {
      fetchMock.mockResolvedValueOnce(booksResponse())
      if (failure instanceof Error) fetchMock.mockRejectedValueOnce(failure)
      else fetchMock.mockResolvedValueOnce(failure)
      renderApp()
      const user = userEvent.setup()

      await user.click(await screen.findByRole('button', { name: 'Edit Dune' }))
      await user.selectOptions(screen.getByLabelText('Status'), 'finished')
      await user.click(screen.getByRole('button', { name: 'Save changes' }))

      expect(await screen.findByRole('alert')).toBeDefined()
      expect(rowFor('Dune').getByText('Reading')).toBeDefined()
      expect((screen.getByLabelText('Status') as HTMLSelectElement).value).toBe(
        'finished',
      )
    },
  )

  it('PATCHes the unchanged status and accepts the server response', async () => {
    fetchMock
      .mockResolvedValueOnce(booksResponse())
      .mockResolvedValueOnce(new Response(JSON.stringify(books[0])))
      .mockResolvedValueOnce(booksResponse())
    renderApp()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Edit Dune' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/books/9', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'reading' }),
    })
    expect(screen.getByRole('list', { name: 'Books' })).toBeDefined()
  })

  it('requires inline delete confirmation and removes the book after 204', async () => {
    fetchMock
      .mockResolvedValueOnce(booksResponse([books[0]]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(booksResponse([]))
    renderApp()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Delete Dune' }))
    expect(screen.getByRole('button', { name: 'Delete book' })).toBeDefined()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Delete Dune' }))
    await user.click(screen.getByRole('button', { name: 'Delete book' }))
    expect(
      await screen.findByRole('heading', { name: 'Your bookshelf is empty.' }),
    ).toBeDefined()
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/books/9', {
      method: 'DELETE',
    })
  })

  it('cancels or accepts the window confirmation before switching a dirty edit', async () => {
    fetchMock.mockResolvedValueOnce(booksResponse())
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
    renderApp()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Edit Dune' }))
    await user.selectOptions(screen.getByLabelText('Status'), 'finished')
    await user.click(
      screen.getByRole('button', { name: 'Edit A Wizard of Earthsea' }),
    )
    expect(
      within(screen.getByRole('form', { name: 'Edit book' })).getByText('Dune'),
    ).toBeDefined()
    await user.click(
      screen.getByRole('button', { name: 'Edit A Wizard of Earthsea' }),
    )
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(
      within(screen.getByRole('form', { name: 'Edit book' })).getByText(
        'A Wizard of Earthsea',
      ),
    ).toBeDefined()
  })

  it('disables conflicting actions while an edit request is pending', async () => {
    fetchMock.mockResolvedValueOnce(booksResponse())
    let finish: (response: Response) => void = () => {}
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const user = userEvent.setup()
    renderApp()
    await user.click(await screen.findByRole('button', { name: 'Edit Dune' }))
    await user.selectOptions(screen.getByLabelText('Status'), 'finished')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(
      (screen.getByRole('button', { name: 'Saving…' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
    expect(
      (
        rowFor('A Wizard of Earthsea').getByRole('button', {
          name: 'Edit A Wizard of Earthsea',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
    expect(
      (screen.getByRole('button', { name: 'Add book' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
    finish(new Response(JSON.stringify({ ...books[0], status: 'finished' })))
    await screen.findByText('Book updated.')
  })

  it('keeps the confirmed edit when the subsequent refresh fails', async () => {
    fetchMock
      .mockResolvedValueOnce(booksResponse())
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...books[0], status: 'finished' })),
      )
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
    renderApp()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Edit Dune' }))
    await user.selectOptions(screen.getByLabelText('Status'), 'finished')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Book updated.')).toBeDefined()
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        "Couldn't load your books",
      ),
    )
    expect(rowFor('Dune').getByText('Finished')).toBeDefined()
    expect(screen.getByText('Showing your last loaded books.')).toBeDefined()
  })

  it('shows delete failures and retries, including a not-found response', async () => {
    fetchMock
      .mockResolvedValueOnce(booksResponse())
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    renderApp()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Delete Dune' }))
    await user.click(screen.getByRole('button', { name: 'Delete book' }))
    expect((await screen.findByRole('alert')).textContent).toContain(
      'This book no longer exists',
    )
    expect(
      rowFor('Dune').getByRole('button', { name: 'Delete book' }),
    ).toBeDefined()
    await user.click(screen.getByRole('button', { name: 'Delete book' }))
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1))
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/books/9', {
      method: 'DELETE',
    })
  })

  it('disables conflicting actions while a deletion is pending', async () => {
    fetchMock.mockResolvedValueOnce(booksResponse())
    let finish: (response: Response) => void = () => {}
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    renderApp()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Delete Dune' }))
    await user.click(screen.getByRole('button', { name: 'Delete book' }))

    expect(
      (screen.getByRole('button', { name: 'Deleting…' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
    expect(
      (
        rowFor('A Wizard of Earthsea').getByRole('button', {
          name: 'Edit A Wizard of Earthsea',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
    finish(new Response(null, { status: 204 }))
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1))
  })

  it('confirms dirty add form changes before switching to an edit', async () => {
    fetchMock.mockResolvedValueOnce(booksResponse())
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderApp()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Add book' }))
    await user.type(screen.getByLabelText('Title'), 'New title')
    await user.click(screen.getByRole('button', { name: 'Edit Dune' }))
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('form', { name: 'Edit book' })).toBeDefined()
  })

  it('closes an inline delete confirmation and focuses Title when Add book opens', async () => {
    fetchMock.mockResolvedValueOnce(booksResponse())
    renderApp()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Delete Dune' }))
    expect(screen.getByRole('button', { name: 'Delete book' })).toBeDefined()

    await user.click(screen.getByRole('button', { name: 'Add book' }))

    expect(screen.queryByRole('button', { name: 'Delete book' })).toBeNull()
    expect(screen.getByRole('form', { name: 'Add a book' })).toBeDefined()
    expect(document.activeElement).toBe(screen.getByLabelText('Title'))
  })

  it('switches from a dirty edit to the Add book form after confirmation', async () => {
    fetchMock.mockResolvedValueOnce(booksResponse())
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderApp()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Edit Dune' }))
    await user.selectOptions(screen.getByLabelText('Status'), 'finished')
    await user.click(screen.getByRole('button', { name: 'Add book' }))

    expect(screen.getByRole('form', { name: 'Add a book' })).toBeDefined()
    expect(document.activeElement).toBe(screen.getByLabelText('Title'))
  })
})
