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
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'

const fetchMock = vi.fn<typeof fetch>()
let client: QueryClient

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockResolvedValue(response([]))
  vi.stubGlobal('fetch', fetchMock)
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  )
})

afterEach(() => {
  cleanup()
  client.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function fillForm() {
  const user = userEvent.setup()
  await user.click(
    within(screen.getByRole('banner')).getByRole('button', {
      name: 'Add book',
    }),
  )
  await user.type(screen.getByLabelText('Title'), '  Dune   Messiah  ')
  await user.type(screen.getByLabelText('Author'), ' Frank   Herbert ')
  return user
}

it('focuses the title and preserves the draft when cancelled', async () => {
  const confirm = vi.spyOn(window, 'confirm')
  const user = await fillForm()
  expect(
    screen.getByRole('radio', { name: 'Want to read', checked: true }),
  ).toBeDefined()
  await user.click(screen.getByRole('radio', { name: 'Reading' }))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  const trigger = screen.getByRole('button', { name: 'Add book' })
  expect(document.activeElement).toBe(trigger)
  await user.click(trigger)
  expect(document.activeElement).toBe(screen.getByLabelText('Title'))
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe(
    '  Dune   Messiah  ',
  )
  expect(
    screen.getByRole('radio', { name: 'Reading', checked: true }),
  ).toBeDefined()
  expect(confirm).not.toHaveBeenCalled()
})

it('provides mutually exclusive status radios with keyboard navigation', async () => {
  const user = await fillForm()
  const radios = screen.getAllByRole('radio')
  expect(radios).toHaveLength(3)
  expect(screen.getByRole('group', { name: 'Status' })).toBeDefined()
  expect(
    screen.getByRole('radio', { name: 'Want to read', checked: true }),
  ).toBeDefined()
  expect(
    radios.filter((radio) => (radio as HTMLInputElement).checked),
  ).toHaveLength(1)

  const wantToRead = screen.getByRole('radio', { name: 'Want to read' })
  await user.click(wantToRead)
  expect((wantToRead as HTMLInputElement).checked).toBe(true)

  const reading = screen.getByRole('radio', { name: 'Reading' })
  await user.click(reading)
  expect(
    screen.getByRole('radio', { name: 'Reading', checked: true }),
  ).toBeDefined()
  expect(
    radios.filter((radio) => (radio as HTMLInputElement).checked),
  ).toHaveLength(1)
  await user.click(screen.getByRole('radio', { name: 'Finished' }))
  expect(
    screen.getByRole('radio', { name: 'Finished', checked: true }),
  ).toBeDefined()
  expect(
    radios.filter((radio) => (radio as HTMLInputElement).checked),
  ).toHaveLength(1)

  reading.focus()
  await user.keyboard('{ArrowLeft}')
  expect(
    screen.getByRole('radio', { name: 'Want to read', checked: true }),
  ).toBeDefined()
})

it('opens from the header and restores focus when dismissed with Escape', async () => {
  const user = userEvent.setup()
  const trigger = within(screen.getByRole('banner')).getByRole('button', {
    name: 'Add book',
  })
  await user.click(trigger)
  const dialog = screen.getByRole('dialog', { name: 'Add a book' })
  expect(document.activeElement).toBe(screen.getByLabelText('Title'))
  expect(document.body.style.overflow).toBe('hidden')
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(trigger)
  expect(document.body.style.overflow).toBe('')
})

it('does not dismiss the dialog while adding a book', async () => {
  const user = await fillForm()
  fetchMock.mockImplementationOnce(() => new Promise(() => {}))
  const dialog = screen.getByRole('dialog', { name: 'Add a book' })
  await user.click(within(dialog).getByRole('button', { name: 'Add book' }))
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(screen.getByRole('dialog')).toBe(dialog)
  expect(
    (
      within(dialog).getByRole('button', {
        name: 'Cancel',
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true)
})

it('rejects whitespace-only and overlong normalized values without posting', async () => {
  const user = await fillForm()
  await user.clear(screen.getByLabelText('Title'))
  await user.type(screen.getByLabelText('Title'), '   ')
  await user.clear(screen.getByLabelText('Author'))
  await user.type(screen.getByLabelText('Author'), 'a'.repeat(101))
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Add book',
    }),
  )
  expect(screen.getByText('Enter a title.')).toBeDefined()
  expect(screen.getByText('Use 100 characters or fewer.')).toBeDefined()
  expect(document.activeElement).toBe(screen.getByLabelText('Title'))
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it.each([
  [409, { detail: 'Already in your list' }, 'Already in your list.'],
  [
    422,
    { detail: [{ loc: ['body', 'title'], msg: 'Invalid title' }] },
    'Check the book details and try again.',
  ],
  [500, {}, "Couldn't add your book. Please try again."],
])('preserves values on HTTP %s', async (status, data, message) => {
  const user = await fillForm()
  fetchMock.mockResolvedValueOnce(response(data, status))
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Add book',
    }),
  )
  expect((await screen.findByRole('alert')).textContent).toBe(message)
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe(
    '  Dune   Messiah  ',
  )
  if (status === 422) expect(screen.getByText('Invalid title')).toBeDefined()
})

it('keeps error space reserved while retrying a duplicate book', async () => {
  const user = await fillForm()
  fetchMock.mockResolvedValueOnce(
    response({ detail: 'Already in your list' }, 409),
  )
  const dialog = screen.getByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: 'Add book' }))
  const alert = await screen.findByRole('alert')
  const errorSpace = alert.parentElement!
  expect(errorSpace.classList.contains('min-h-10')).toBe(true)
  let finish: (value: Response) => void = () => {}
  fetchMock.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  await user.click(within(dialog).getByRole('button', { name: 'Add book' }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(errorSpace.isConnected).toBe(true)
  expect(errorSpace.classList.contains('min-h-10')).toBe(true)
  finish(response({ detail: 'Already in your list' }, 409))
  expect((await screen.findByRole('alert')).parentElement).toBe(errorSpace)
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe(
    '  Dune   Messiah  ',
  )
})

it('preserves values on network failure and allows retry', async () => {
  const user = await fillForm()
  fetchMock.mockRejectedValueOnce(new TypeError('Network error'))
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Add book',
    }),
  )
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Check your connection',
  )
  expect((screen.getByLabelText('Author') as HTMLInputElement).value).toBe(
    ' Frank   Herbert ',
  )
})

it('blocks duplicate submissions while pending', async () => {
  const user = await fillForm()
  fetchMock.mockImplementationOnce(() => new Promise(() => {}))
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Add book',
    }),
  )
  const saving = screen.getByRole('button', { name: 'Adding…' })
  expect((saving as HTMLButtonElement).disabled).toBe(true)
  expect(
    screen.getAllByRole('radio').every((radio) => radio.matches(':disabled')),
  ).toBe(true)
  await user.click(saving)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it.each([false, true])(
  'resets after creation, even if refresh fails: %s',
  async (refreshFails) => {
    const user = await fillForm()
    const book = {
      id: 1,
      title: 'Dune Messiah',
      author: 'Frank Herbert',
      status: 'want_to_read',
      created_at: '',
      updated_at: '',
    }
    fetchMock.mockResolvedValueOnce(response(book, 201))
    fetchMock.mockResolvedValueOnce(
      refreshFails ? response({}, 500) : response([book]),
    )
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Add book',
      }),
    )
    await screen.findByText('Book added.')
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Add book' }),
    )
    expect(fetchMock).toHaveBeenCalledWith('/api/books', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Dune Messiah',
        author: 'Frank Herbert',
        status: 'want_to_read',
      }),
    })
    if (refreshFails) {
      await waitFor(() =>
        expect(screen.getByRole('alert').textContent).toContain(
          "Couldn't load your books",
        ),
      )
    } else {
      expect(
        await screen.findByRole('heading', { name: 'Dune Messiah' }),
      ).toBeDefined()
    }
    await user.click(screen.getByRole('button', { name: 'Add book' }))
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('')
  },
)
