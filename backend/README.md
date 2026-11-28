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
layer and are not implemented yet.

Table creation does not migrate existing schemas. Raw SQL writes MUST supply
timestamps; automatic timestamps apply to SQLAlchemy writes.

## Tests

```bash
uv run python -m unittest discover -s tests -v
```
