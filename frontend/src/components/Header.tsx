function Header({
  onAddBook,
  disabled,
}: {
  onAddBook: () => void
  disabled: boolean
}) {
  return (
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-black/10 pb-6 sm:mb-10">
      <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
        My bookshelf
      </h1>
      <button
        id="add-book-trigger"
        type="button"
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={onAddBook}
        className="min-h-11 rounded-full bg-blue-700 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60"
      >
        Add book
      </button>
    </header>
  )
}

export default Header
