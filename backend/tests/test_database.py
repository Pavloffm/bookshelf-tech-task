import unittest
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import URL, create_engine, inspect
from sqlalchemy.orm import Session

from backend import database
from backend.main import app
from backend.models import Base, Book, BookStatus


class DatabaseTests(unittest.TestCase):
    def setUp(self) -> None:
        self.directory = TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.engine = create_engine(
            URL.create("sqlite", database=str(Path(self.directory.name) / "books.db")),
            connect_args={"check_same_thread": False},
        )
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)

    def test_book_persists_with_defaults(self) -> None:
        with Session(self.engine) as session:
            book = Book(title=" Dune ", author=" Frank   Herbert ")
            session.add(book)
            session.commit()
            book_id = book.id

        self.engine.dispose()
        with Session(self.engine) as session:
            saved = session.get(Book, book_id)
            assert saved is not None
            self.assertEqual(saved.title, " Dune ")
            self.assertEqual(saved.author, " Frank   Herbert ")
            self.assertEqual(saved.status, BookStatus.WANT_TO_READ)
            self.assertIsInstance(saved.created_at, datetime)
            self.assertIsInstance(saved.updated_at, datetime)

    def test_status_changes_update_timestamp_but_no_op_does_not(self) -> None:
        original = datetime(2000, 1, 1)
        with Session(self.engine) as session:
            book = Book(
                title="Dune",
                author="Frank Herbert",
                created_at=original,
                updated_at=original,
            )
            session.add(book)
            session.commit()
            book.status = BookStatus.WANT_TO_READ
            session.commit()
            self.assertEqual(book.updated_at, original)

            book.status = BookStatus.READING
            session.commit()
            session.refresh(book)
            self.assertEqual(book.status, BookStatus.READING)
            self.assertGreater(book.updated_at, original)
            self.assertEqual(book.created_at, original)

    def test_startup_creates_tables_and_preserves_health_endpoint(self) -> None:
        Base.metadata.drop_all(self.engine)
        with (
            patch.object(database, "engine", self.engine),
            patch("backend.main.engine", self.engine),
            TestClient(app) as client,
        ):
            self.assertIn("books", inspect(self.engine).get_table_names())
            response = client.get("/health")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), {"status": "ok"})
