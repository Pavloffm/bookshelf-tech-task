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
    - Enum of all possible statuses
    - Any status can be changed to any other status
    - If the status not changed and their is a request to change status to the same one then just return 200, done
        - Not change change_at, just exit earlier then change change_at
    - Reject not enumerated statuses 422
        - Draw as error on Frontend part
    - If book not exist 404
        - Draw as error on Frontend part
    - Final source of truth is database
    - PATCH return the full updated information about book to redraw UI in real time
    - Make a few unit tests to make sure that functionality works correct
- The default sort order of the list
    - Order by status priority. There were a way to default sort by updated_at or created_at. But this is a personal bookshelf app, so I choiced first show currently reading books in changed_at DESC order, then want_to_read and finally finished. It is more good to user that uses this app to control what is it currently reading rather then just bookself of books. Order by status rank (reading, want_to_read, finished), then updated_at DESC, then id DESC.
- Whether the same book can be added twice, and how you handle it
    - The same book can not be added twice
        - Without unique ID of book, ISBN it won't be that forward to determine duplicates, but ISBN can be overengeniering in this situation and make user experience worse, by adding cell of asking for some unknown ISBN
        - Check duplicates by title + author, there is too small chance that title + author have two different books
            - Normalize title and author
                - Trim and collapse repeated inner spaces.
                - casefold
            - Compare them, if they are the same then repeat error of duplicating
                - On frontend part, return it is as error, good visible and understandable, without clearing everything from form!
    - When duplicates return error 409 "Already in your list"
- What the UI does while data is loading, or when a request fails
    - Loading
        - Add spinner, for situations when data loading is long to make sure that user will know that data still loading
            - Reserving space to prevent jumpings of interface
            - "Loading your books…" with making effect that loading is happening
    - Request fails
        - Change spinner to "Couldn't load your books" 
        - Add retry button
            - Try fetch process again
- What the data model looks like - and what would change if we added "user
accounts" later
    - Current model is one table of books
    - Add one more table and one more column to current table of books, with user_id that is NOT_NULL
- Why you chose the frontend approach you did (see below)
    - I choosed React, Vite, Tailwind, TanStack Query because I have most of my experience using it
    - I understand that it may make overdependency, but there are State-driven UI, several async states and likely next new features than need something more complicated than classic javascript approach to not refresh manually DOM tree.

## What to build plan
- Add linters for backend and frontend with pre-commit
- Add github CI
- book db
    - id 
    - title str
    - author str
    - status (want_to_read, reading, finished | str enum) str
    - created_at DateTime
    - updated_at DateTime

- Adding book
    - Validation step (on backend)
        - Trim leading and trailing whitespace, and collapse repeated inner spaces
        - Reject empty or whitespace-only values
        - Max length of 200 characters for the title and 100 for the author
        - Status must be one of the enum values
        - Duplication check 

- After make backend, make frontend

## My addition decisions
- I won't add ratings and notes, because it is hard feature for this project
- Also add sort by adding/modified date, helpful feature to find things and not hard in implementation
- I will add search, small feature that is very helpful
- I won't add tags, because it is quite hard thing for this project and hard for users to use
- Add Full editing book - title, author after make minimal prototype, very helpful feature that must be
- Empty states just write to user that it already did
- I will add good interface to make better user experience
- I added delete API part and frontend to be able delete books
- Also make confirm windows to delete and discard editting to make sure to not lose user changes

## Things that I am not implemented yet
- CI for frontend tests
- Concurrent requests from adding the same book twice
- Add full editing
- Search
- User-selectable sorting
- Make more better discard after cancel editting, better user interface, not it just standart one

## Possible to add in future
- Whether the same book can be added twice, and how you handle it
    - Add fuzzy duplicate comparison, to compare this kind of similiar authors (Herbert, Frank <-> Frank Herbert) and titles (Harry Potter and the Philosopher's Stone <-> Harry Potter and the Sorcerer's Stone)
