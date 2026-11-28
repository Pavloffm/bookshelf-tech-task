# Bookshelf Tech Task

## Run locally

Prerequisites: Python 3.12+, uv, and Node.js 24 with npm.

From the repository root, start the backend:

```bash
cd backend
uv sync --locked
uv run fastapi dev src/backend/main.py
```

In a second terminal, start the frontend from the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite, usually http://localhost:5173.
Keep both terminals running. The frontend proxies API requests to
the backend at http://127.0.0.1:8000.

SQLite creates `backend/books.db` automatically on startup.
Books persist between restarts. No accounts, API keys, or environment
variables are required.

## Decisions
- The exact set of statuses, and what (if anything) happens when a status changes
    - Statuses: `want_to_read`, `reading`, `finished`.
    - Any status can be changed to any other status
    - Requests with an unchanged status return 200
        - updated_at stays unchanged
    - The backend rejects statuses outside the enum with 422
        - The frontend shows an error
    - If the book does not exist, the backend returns 404
        - The frontend shows an error
    - Final source of truth is database
    - PATCH returns the full updated book so the UI reflects the saved changes
    - Tests cover status changes and error cases
- The default sort order of the list
    - Order by status priority. There were a way to default sort by updated_at or created_at. But this is a personal bookshelf app, so I choiced first show currently reading books in updated_at DESC order, then want_to_read and finally finished. It is more good to user that uses this app to control what is it currently reading rather then just bookself of books. Order by status rank (reading, want_to_read, finished), then updated_at DESC, then id DESC.
- Whether the same book can be added twice, and how you handle it
    - The same book can not be added twice
        - Without unique ID of book, ISBN it won't be that forward to determine duplicates, but ISBN can be overengeniering in this situation and make user experience worse, by adding cell of asking for some unknown ISBN
        - The backend checks duplicates by title + author, since two different books are unlikely to share both
            - It normalizes title and author
                - It trims and collapses repeated inner spaces
                - It applies casefold
            - Matching values produce a duplicate error
                - The frontend shows a clear error without clearing the form
    - Duplicates return 409 "Already in your list"
- What the UI does while data is loading, or when a request fails
    - Loading
        - The UI shows a spinner so the user knows data is still loading
            - It reserves space to prevent layout shifts
            - It displays "Loading your books…"
    - Request fails
        - The UI replaces the spinner with "Couldn't load your books"
        - It shows a retry button
            - Clicking it fetches the books again
- What the data model looks like - and what would change if we added "user
accounts" later
    - Current model is one table of books
    - Add one more table and one more column to current table of books, with user_id that is NOT_NULL
- Why you chose the frontend approach you did (see below)
    - I choosed React, Vite, Tailwind, TanStack Query because I have most of my experience using it
    - I understand that it may make overdependency, but there are State-driven UI, several async states and likely next new features than need something more complicated than classic javascript approach to not refresh manually DOM tree.

## Implementation

- Book database (SQLite with SQLAlchemy)
    - id: integer
    - title: string
    - author: string
    - status: enum (`want_to_read`, `reading`, `finished`), defaults to `want_to_read`
    - created_at: DateTime
    - updated_at: DateTime

- Adding a book
    - Validation on the backend
        - The backend trims leading and trailing whitespace and collapses repeated inner whitespace
        - It rejects empty or whitespace-only values
        - Max length of 200 characters for the title and 100 for the author
        - Status must be one of the enum values
        - Invalid values return 422
        - Duplicate check
            - The backend compares normalized title and author using `casefold`
            - Duplicates return 409, "Already in your list"

## My addition decisions
- Ratings and notes are omitted to keep the task focused
- Tags are omitted to keep the task focused
- Empty states explain when the bookshelf is empty or no books match the filter
- The interface provides clear feedback for user actions
- The API and frontend support deleting books
- Confirmation dialogs protect against accidental deletion and discarding unsaved status changes

## With more time
- CI for frontend tests
- Concurrent requests from adding the same book twice
- Full editing of title and author
- Search
- User-selectable sorting
- Make more better discard after cancel editting, better user interface, not it just standart one

## Possible to add in future
- Whether the same book can be added twice, and how you handle it
    - Add fuzzy duplicate comparison, to compare this kind of similiar authors (Herbert, Frank <-> Frank Herbert) and titles (Harry Potter and the Philosopher's Stone <-> Harry Potter and the Sorcerer's Stone)
