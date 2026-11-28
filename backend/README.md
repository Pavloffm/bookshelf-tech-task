# Backend

## Start
```bash
uv run fastapi dev src/backend/main.py
```

## Database

SQLite tables are created on startup in `backend/books.db`. The path is independent
of the working directory. SQLAlchemy manages sessions through `get_session`.
Callers MUST commit successful writes; closing a session rolls back uncommitted work.

Books default to `want_to_read`. Allowed statuses are `want_to_read`, `reading`,
and `finished`. Timestamps are stored as timezone-naive UTC values. `updated_at`
changes on SQLAlchemy updates, not when assigning the same persisted status.

The model contains only `id`, `title`, `author`, `status`, `created_at`, and
`updated_at`. Titles and authors are stored unchanged. Normalization, length
validation, duplicate detection, and request status validation belong to the API
layer.

Table creation does not migrate existing schemas. Raw SQL writes MUST supply
timestamps; automatic timestamps apply to SQLAlchemy writes.

## Create a book

`POST /books` accepts `title`, `author`, and an optional `status` (default:
`want_to_read`). It trims and collapses whitespace, preserves capitalization,
and limits titles to 200 characters and authors to 100. Empty values and invalid
statuses return `422`.

Successful creation returns `201` with all six book fields. Duplicate title and
author pairs, compared after whitespace normalization and Unicode casefolding,
return `409` with `{"detail": "Already in your list"}`. Duplicate checking happens
in Python and does not guarantee uniqueness under concurrent requests.

## Update a book's status

`PATCH /books/{id}` requires a `status` of `want_to_read`, `reading`, or `finished`.
Any status can change to any other status. It returns `200` with all six book fields.
Changing status updates `updated_at`; sending the same status leaves it unchanged.
Missing books return `404` with `{"detail": "Book not found"}`. Missing or invalid
statuses return `422`. Titles and authors are not updated by this endpoint.

## Delete a book

`DELETE /books/{id}` deletes the book and returns `204` with no response body.
Missing books return `404` with `{"detail": "Book not found"}`.

## Tests

```bash
uv run python -m unittest discover -s tests -v
```
