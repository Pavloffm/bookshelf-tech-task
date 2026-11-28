import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, within } from '@testing-library/react'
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
    status: 'reading',
    created_at: '2026-01-01T00:00:00',
    updated_at: '2026-01-03T00:00:00',
  },
  {
    id: 7,
    title: 'Piranesi',
    author: 'Susanna Clarke',
    status: 'want_to_read',
    created_at: '2026-01-01T00:00:00',
    updated_at: '2026-01-05T00:00:00',
  },
  {
    id: 8,
    title: 'The Hobbit',
    author: 'J. R. R. Tolkien',
    status: 'finished',
    created_at: '2026-01-01T00:00:00',
    updated_at: '2026-01-06T00:00:00',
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

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  client.clear()
  vi.unstubAllGlobals()
})

describe('bookshelf', () => {
  it('shows loading feedback while the request is pending', () => {
    fetchMock.mockImplementation(() => new Promise(() => {}))
    renderApp()

    expect(screen.getByRole('status').textContent).toContain(
      'Loading your books…',
    )
    expect(fetchMock).toHaveBeenCalledWith('/api/books', {
      signal: expect.any(AbortSignal),
    })
  })

  it('shows every book and preserves the exact server order', async () => {
    fetchMock.mockResolvedValue(booksResponse())
    renderApp()

    const list = await screen.findByRole('list', { name: 'Books' })
    const rows = within(list).getAllByRole('listitem')
    expect(
      rows.map((row) => within(row).getByRole('heading').textContent),
    ).toEqual(books.map((book) => book.title))
    for (const [index, row] of rows.entries()) {
      expect(row.textContent).toContain(books[index].author)
    }
    expect(within(list).getAllByText('Reading')).toHaveLength(2)
    expect(within(list).getByText('Want to read')).toBeDefined()
    expect(within(list).getByText('Finished')).toBeDefined()
  })

  it('does not apply its own sorting to the response', async () => {
    fetchMock.mockResolvedValue(booksResponse([...books].reverse()))
    renderApp()

    const list = await screen.findByRole('list', { name: 'Books' })
    expect(
      within(list)
        .getAllByRole('heading')
        .map((heading) => heading.textContent),
    ).toEqual([...books].reverse().map((book) => book.title))
  })

  it.each(['reading', 'want_to_read', 'finished'])(
    'filters by %s without fetching again and preserves server order',
    async (status) => {
      fetchMock.mockResolvedValue(booksResponse([...books].reverse()))
      renderApp()
      await screen.findByRole('list', { name: 'Books' })
      const user = userEvent.setup()
      const filter = screen.getByRole('combobox', { name: 'Status' })

      await user.selectOptions(filter, status)

      expect(
        within(screen.getByRole('list', { name: 'Books' }))
          .getAllByRole('heading')
          .map((heading) => heading.textContent),
      ).toEqual(
        [...books]
          .reverse()
          .filter((book) => book.status === status)
          .map((book) => book.title),
      )
      await user.selectOptions(filter, 'all')
      expect(screen.getAllByRole('listitem')).toHaveLength(books.length)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    },
  )

  it('shows a distinct no-match state and can reset the filter', async () => {
    fetchMock.mockResolvedValue(booksResponse([books[0]]))
    renderApp()
    await screen.findByRole('list', { name: 'Books' })
    const user = userEvent.setup()

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Status' }),
      'finished',
    )

    expect(
      screen.getByRole('heading', { name: 'No books with this status.' }),
    ).toBeDefined()
    expect(screen.queryByText('Your bookshelf is empty.')).toBeNull()
    expect(screen.queryByRole('list')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Show all books' }))
    expect(screen.getByRole('list', { name: 'Books' })).toBeDefined()
    expect(
      screen.getByRole('option', { name: 'All books', selected: true }),
    ).toBeDefined()
  })

  it('shows the empty state', async () => {
    fetchMock.mockResolvedValue(booksResponse([]))
    renderApp()

    expect(
      await screen.findByRole('heading', { name: 'Your bookshelf is empty.' }),
    ).toBeDefined()
    expect(screen.queryByRole('list')).toBeNull()
    await userEvent
      .setup()
      .selectOptions(
        screen.getByRole('combobox', { name: 'Status' }),
        'reading',
      )
    expect(
      screen.getByRole('heading', { name: 'Your bookshelf is empty.' }),
    ).toBeDefined()
    expect(screen.queryByText('No books with this status.')).toBeNull()
  })

  it('shows an error for an unsuccessful HTTP response', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }))
    renderApp()

    expect((await screen.findByRole('alert')).textContent).toContain(
      "Couldn't load your books",
    )
    expect(screen.getByRole('button', { name: 'Retry' })).toBeDefined()
    expect(screen.queryByText('Your bookshelf is empty.')).toBeNull()
  })

  it('recovers from a network error when Retry is clicked', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(booksResponse())
    renderApp()

    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Retry' }))

    expect(await screen.findByRole('list', { name: 'Books' })).toBeDefined()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('keeps the list visible while refreshing and after a refresh failure', async () => {
    fetchMock.mockResolvedValueOnce(booksResponse())
    renderApp()
    await screen.findByRole('list', { name: 'Books' })

    let rejectRefresh: (reason: Error) => void = () => {}
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectRefresh = reject
        }),
    )
    let refresh: Promise<void>
    act(() => {
      refresh = client.invalidateQueries({ queryKey: ['books'] })
    })

    expect(screen.getByRole('list', { name: 'Books' })).toBeDefined()
    expect(screen.queryByText('Loading your books…')).toBeNull()

    await act(async () => {
      rejectRefresh(new Error('Offline'))
      await refresh
    })

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Showing your last loaded books.',
    )
    expect(screen.getByRole('list', { name: 'Books' })).toBeDefined()
  })
})
