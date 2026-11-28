import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  cleanup,
  fireEvent,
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
  it('keeps the filter after an edit and focuses it when the edited row disappears', async () => {
    const updated = { ...books[0], status: 'finished' as const }
    fetchMock
      .mockResolvedValueOnce(booksResponse())
      .mockResolvedValueOnce(new Response(JSON.stringify(updated)))
      .mockResolvedValueOnce(booksResponse([books[1], updated]))
    renderApp()
    await screen.findByRole('list', { name: 'Books' })
    const user = userEvent.setup()
    const filter = screen.getByRole('combobox', { name: 'Status' })
    await user.selectOptions(filter, 'reading')
    await user.click(screen.getByRole('button', { name: 'Edit Dune' }))
    await user.click(screen.getByRole('radio', { name: 'Finished' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await screen.findByRole('heading', { name: 'No books with this status.' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(
      screen.getByRole('option', { name: 'Reading', selected: true }),
    ).toBeDefined()
    expect(document.activeElement).toBe(filter)
    await user.selectOptions(filter, 'finished')
    expect(screen.getByRole('heading', { name: 'Dune' })).toBeDefined()
  })

  it('confirms dirty modal dismissal and restores focus to the edited book', async () => {
    fetchMock.mockResolvedValueOnce(booksResponse())
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
    renderApp()
    const user = userEvent.setup()
    const trigger = await screen.findByRole('button', { name: 'Edit Dune' })
    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'Edit book' })
    await user.click(screen.getByRole('radio', { name: 'Finished' }))
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(screen.getByRole('dialog', { name: 'Edit book' })).toBe(dialog)
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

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
      within(form).getByRole('radio', { name: 'Reading', checked: true }),
    ).toBeDefined()
    await user.click(within(form).getByRole('radio', { name: 'Finished' }))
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
    await user.click(screen.getByRole('radio', { name: 'Finished' }))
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
      await user.click(screen.getByRole('radio', { name: 'Finished' }))
      await user.click(screen.getByRole('button', { name: 'Save changes' }))

      expect(await screen.findByRole('alert')).toBeDefined()
      expect(rowFor('Dune').getByText('Reading')).toBeDefined()
      expect(
        screen.getByRole('radio', { name: 'Finished', checked: true }),
      ).toBeDefined()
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

  it('confirms deletion in a separate dialog without changing the book row', async () => {
    fetchMock
      .mockResolvedValueOnce(booksResponse([books[0]]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(booksResponse([]))
    renderApp()
    const user = userEvent.setup()

    const trigger = await screen.findByRole('button', { name: 'Delete Dune' })
    const row = trigger.closest('li')!
    const rowContent = row.innerHTML
    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'Delete “Dune”?' })
    expect(row.innerHTML).toBe(rowContent)
    expect(row.contains(dialog)).toBe(false)
    expect(document.activeElement).toBe(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    )
    expect(screen.getByRole('button', { name: 'Delete book' })).toBeDefined()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(trigger)
    expect(screen.queryByRole('dialog')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Delete Dune' }))
    await user.click(screen.getByRole('button', { name: 'Delete book' }))
    expect(
      await screen.findByRole('heading', { name: 'Your bookshelf is empty.' }),
    ).toBeDefined()
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/books/9', {
      method: 'DELETE',
    })
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Add book' }),
    )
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
    await user.click(screen.getByRole('radio', { name: 'Finished' }))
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
    await user.click(screen.getByRole('radio', { name: 'Finished' }))
    const statusRadios = screen.getAllByRole('radio')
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
    expect(
      statusRadios.every((radio) =>
        (radio as HTMLInputElement).matches(':disabled'),
      ),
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
    await user.click(screen.getByRole('radio', { name: 'Finished' }))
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
      within(screen.getByRole('dialog', { name: 'Delete “Dune”?' })).getByRole(
        'button',
        { name: 'Delete book' },
      ),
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
    const dialog = screen.getByRole('dialog', { name: 'Delete “Dune”?' })
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(
      (
        within(dialog).getByRole('button', {
          name: 'Cancel',
        }) as HTMLButtonElement
      ).disabled,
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

  it.each(['cancelled', 'successful', 'failed'])(
    'preserves an unfinished Add draft through a %s deletion without a discard prompt',
    async (outcome) => {
      fetchMock.mockResolvedValueOnce(booksResponse())
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
      renderApp()
      const user = userEvent.setup()
      await screen.findByRole('button', { name: 'Delete Dune' })
      await user.click(screen.getByRole('button', { name: 'Add book' }))
      await user.type(screen.getByLabelText('Title'), 'Unfinished book')
      await user.type(screen.getByLabelText('Author'), 'Draft author')
      await user.click(screen.getByRole('radio', { name: 'Reading' }))
      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      await user.click(screen.getByRole('button', { name: 'Delete Dune' }))
      expect(confirm).not.toHaveBeenCalled()
      expect(
        screen.getByRole('dialog', { name: 'Delete “Dune”?' }),
      ).toBeDefined()

      if (outcome === 'cancelled') {
        await user.click(screen.getByRole('button', { name: 'Cancel' }))
        expect(fetchMock).toHaveBeenCalledTimes(1)
      } else {
        fetchMock.mockResolvedValueOnce(
          new Response(null, {
            status: outcome === 'successful' ? 204 : 500,
          }),
        )
        if (outcome === 'successful') {
          fetchMock.mockResolvedValueOnce(booksResponse([books[1]]))
        }
        await user.click(screen.getByRole('button', { name: 'Delete book' }))
        if (outcome === 'successful') {
          await screen.findByText('Book deleted.')
          expect(screen.queryByRole('heading', { name: 'Dune' })).toBeNull()
        } else {
          await screen.findByRole('alert')
          expect(rowFor('Dune').getByText('Frank Herbert')).toBeDefined()
          await user.click(screen.getByRole('button', { name: 'Cancel' }))
        }
      }

      await user.click(screen.getByRole('button', { name: 'Add book' }))
      expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe(
        'Unfinished book',
      )
      expect((screen.getByLabelText('Author') as HTMLInputElement).value).toBe(
        'Draft author',
      )
      expect(
        screen.getByRole('radio', { name: 'Reading', checked: true }),
      ).toBeDefined()
      expect(confirm).not.toHaveBeenCalled()
    },
  )

  it.each(['cancelled', 'successful', 'failed'])(
    'preserves an unfinished Add draft through a %s update without an unrelated discard prompt',
    async (outcome) => {
      fetchMock.mockResolvedValueOnce(booksResponse())
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
      renderApp()
      const user = userEvent.setup()
      await screen.findByRole('button', { name: 'Edit Dune' })
      await user.click(screen.getByRole('button', { name: 'Add book' }))
      await user.type(screen.getByLabelText('Title'), 'Unfinished book')
      await user.type(screen.getByLabelText('Author'), 'Draft author')
      await user.click(screen.getByRole('radio', { name: 'Finished' }))
      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      await user.click(screen.getByRole('button', { name: 'Edit Dune' }))
      expect(confirm).not.toHaveBeenCalled()
      expect(
        screen.getByRole('radio', { name: 'Reading', checked: true }),
      ).toBeDefined()

      if (outcome === 'cancelled') {
        await user.click(screen.getByRole('button', { name: 'Cancel' }))
        expect(fetchMock).toHaveBeenCalledTimes(1)
      } else {
        const updated = { ...books[0], status: 'want_to_read' as const }
        await user.click(screen.getByRole('radio', { name: 'Want to read' }))
        fetchMock.mockResolvedValueOnce(
          outcome === 'successful'
            ? new Response(JSON.stringify(updated))
            : new Response(null, { status: 500 }),
        )
        if (outcome === 'successful')
          fetchMock.mockResolvedValueOnce(booksResponse([updated, books[1]]))
        await user.click(screen.getByRole('button', { name: 'Save changes' }))
        if (outcome === 'successful') {
          await screen.findByText('Book updated.')
          expect(rowFor('Dune').getByText('Want to read')).toBeDefined()
        } else {
          await screen.findByRole('alert')
          expect(rowFor('Dune').getByText('Reading')).toBeDefined()
          confirm.mockReturnValueOnce(true)
          await user.click(screen.getByRole('button', { name: 'Cancel' }))
          expect(confirm).toHaveBeenCalledWith('Discard your unsaved changes?')
        }
      }

      await user.click(screen.getByRole('button', { name: 'Add book' }))
      expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe(
        'Unfinished book',
      )
      expect((screen.getByLabelText('Author') as HTMLInputElement).value).toBe(
        'Draft author',
      )
      expect(
        screen.getByRole('radio', { name: 'Finished', checked: true }),
      ).toBeDefined()
      expect(confirm).toHaveBeenCalledTimes(outcome === 'failed' ? 1 : 0)
    },
  )

  it('dismisses delete with Escape before opening Add and focusing Title', async () => {
    fetchMock.mockResolvedValueOnce(booksResponse())
    renderApp()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Delete Dune' }))
    expect(screen.getByRole('button', { name: 'Delete book' })).toBeDefined()
    fireEvent(
      screen.getByRole('dialog'),
      new Event('cancel', { cancelable: true }),
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Delete Dune' }),
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)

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
    await user.click(screen.getByRole('radio', { name: 'Finished' }))
    await user.click(screen.getByRole('button', { name: 'Add book' }))

    expect(screen.getByRole('form', { name: 'Add a book' })).toBeDefined()
    expect(document.activeElement).toBe(screen.getByLabelText('Title'))
  })
})
