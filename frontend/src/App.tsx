import BookListItem from './components/BookListItem'
import AddBookForm from './components/AddBookForm'
import { useBooks } from './hooks/useBooks'

function App() {
  const { data: books, isPending, isError, isFetching, refetch } = useBooks()

  return (
    <main className="mx-auto max-w-4xl px-5 py-12 text-stone-900 sm:px-8 sm:py-20">
      <header className="mb-10">
        <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">
          My bookshelf
        </h1>
      </header>

      <AddBookForm />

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
              <BookListItem key={book.id} book={book} />
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

export default App
