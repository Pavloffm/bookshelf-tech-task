import unittest
from collections.abc import Iterator
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import URL, create_engine
from sqlalchemy.orm import Session

from backend.database import get_session
from backend.main import app
from backend.models import Base, Book, BookStatus


class BooksTests(unittest.TestCase):
    def setUp(self) -> None:
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.engine = create_engine(
            URL.create("sqlite", database=str(Path(directory.name) / "books.db")),
            connect_args={"check_same_thread": False},
        )
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        override = patch.dict(app.dependency_overrides, {get_session: self.get_session})
        override.start()
        self.addCleanup(override.stop)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def get_session(self) -> Iterator[Session]:
        with Session(self.engine) as session:
            yield session

    def test_empty_bookshelf(self) -> None:
        response = self.client.get("/books")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])

    def test_book_response(self) -> None:
        timestamp = datetime(2026, 1, 1)
        with Session(self.engine) as session:
            session.add(
                Book(
                    id=1,
                    title="Dune",
                    author="Frank Herbert",
                    created_at=timestamp,
                    updated_at=timestamp,
                )
            )
            session.commit()

        response = self.client.get("/books")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            [
                {
                    "id": 1,
                    "title": "Dune",
                    "author": "Frank Herbert",
                    "status": "want_to_read",
                    "created_at": timestamp.isoformat(),
                    "updated_at": timestamp.isoformat(),
                }
            ],
        )

    def test_books_sorted_by_status_then_updated_at_then_id(self) -> None:
        older = datetime(2026, 1, 1)
        newer = datetime(2026, 1, 2)
        with Session(self.engine) as session:
            for book_id, status, updated_at in [
                (1, BookStatus.READING, older),
                (2, BookStatus.FINISHED, newer),
                (3, BookStatus.WANT_TO_READ, newer),
                (4, BookStatus.READING, newer),
                (5, BookStatus.READING, newer),
            ]:
                session.add(
                    Book(
                        id=book_id,
                        title=f"Book {book_id}",
                        author="Author",
                        status=status,
                        updated_at=updated_at,
                    )
                )
            session.commit()

        response = self.client.get("/books")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([book["id"] for book in response.json()], [5, 4, 1, 3, 2])

    def test_create_book_normalizes_and_persists(self) -> None:
        for index, status in enumerate([None, "reading", "finished"]):
            with self.subTest(status=status):
                payload = {"title": f" Dune   {index} ", "author": " Frank\t Herbert "}
                if status is not None:
                    payload["status"] = status
                response = self.client.post("/books", json=payload)
                self.assertEqual(response.status_code, 201)
                data = response.json()
                self.assertEqual(
                    set(data),
                    {"id", "title", "author", "status", "created_at", "updated_at"},
                )
                self.assertGreater(data["id"], 0)
                self.assertEqual(data["title"], f"Dune {index}")
                self.assertEqual(data["author"], "Frank Herbert")
                self.assertEqual(data["status"], status or "want_to_read")
                with Session(self.engine) as session:
                    saved = session.get(Book, data["id"])
                    assert saved is not None
                    self.assertEqual(saved.title, data["title"])
                    self.assertEqual(saved.author, data["author"])
                    self.assertEqual(saved.status, data["status"])
                    self.assertEqual(saved.created_at.isoformat(), data["created_at"])
                    self.assertEqual(saved.updated_at.isoformat(), data["updated_at"])

    def test_update_book_status_transitions_persist(self) -> None:
        original = datetime(2000, 1, 1)
        for start in BookStatus:
            for target in BookStatus:
                if start == target:
                    continue
                with self.subTest(start=start, target=target):
                    with Session(self.engine) as session:
                        book = Book(
                            title="Dune",
                            author="Frank Herbert",
                            status=start,
                            created_at=original,
                            updated_at=original,
                        )
                        session.add(book)
                        session.commit()
                        book_id = book.id

                    response = self.client.patch(
                        f"/books/{book_id}", json={"status": target.value}
                    )
                    self.assertEqual(response.status_code, 200)
                    data = response.json()
                    self.assertGreater(
                        datetime.fromisoformat(data["updated_at"]), original
                    )
                    self.assertEqual(
                        data,
                        {
                            "id": book_id,
                            "title": "Dune",
                            "author": "Frank Herbert",
                            "status": target.value,
                            "created_at": original.isoformat(),
                            "updated_at": data["updated_at"],
                        },
                    )
                    with Session(self.engine) as session:
                        saved = session.get(Book, book_id)
                        assert saved is not None
                        self.assertEqual(saved.status, target)
                        self.assertEqual(
                            saved.updated_at.isoformat(), data["updated_at"]
                        )

    def test_update_same_status_preserves_timestamp(self) -> None:
        response = self.client.post(
            "/books", json={"title": "Dune", "author": "Frank Herbert"}
        )
        self.assertEqual(response.status_code, 201)
        original = response.json()

        response = self.client.patch(
            f"/books/{original['id']}", json={"status": original["status"]}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), original)
        self.assertEqual(self.client.get("/books").json(), [original])

    def test_update_missing_book_and_invalid_input(self) -> None:
        response = self.client.patch("/books/999", json={"status": "reading"})
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"detail": "Book not found"})

        response = self.client.post(
            "/books", json={"title": "Dune", "author": "Frank Herbert"}
        )
        self.assertEqual(response.status_code, 201)
        original = response.json()
        for payload in [{}, {"status": "invalid"}, {"status": None}, {"status": 1}]:
            with self.subTest(payload=payload):
                response = self.client.patch(f"/books/{original['id']}", json=payload)
                self.assertEqual(response.status_code, 422)
        self.assertEqual(self.client.get("/books").json(), [original])

    def test_create_book_rejects_invalid_input(self) -> None:
        for payload in [
            {},
            {"title": "Dune"},
            {"author": "Frank Herbert"},
            {"title": "", "author": "Author"},
            {"title": " \t\n", "author": "Author"},
            {"title": "Title", "author": " \t\n"},
            {"title": "a" * 201, "author": "Author"},
            {"title": "Title", "author": "a" * 101},
            {"title": None, "author": "Author"},
            {"title": "Title", "author": 123},
            {"title": "Title", "author": "Author", "status": "invalid"},
            {"title": "Title", "author": "Author", "status": None},
        ]:
            with self.subTest(payload=payload):
                response = self.client.post("/books", json=payload)
                self.assertEqual(response.status_code, 422)
        self.assertEqual(self.client.get("/books").json(), [])

    def test_create_book_rejects_normalized_duplicates(self) -> None:
        with Session(self.engine) as session:
            session.add(Book(title=" Straße ", author=" Some   Author "))
            session.commit()

        response = self.client.post(
            "/books",
            json={"title": " STRASSE ", "author": "some\tAUTHOR", "status": "finished"},
        )
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json(), {"detail": "Already in your list"})
        self.assertEqual(len(self.client.get("/books").json()), 1)

        for title, author in [
            ("Straße", "Other Author"),
            ("Other Title", "Some Author"),
        ]:
            with self.subTest(title=title, author=author):
                response = self.client.post(
                    "/books", json={"title": title, "author": author}
                )
                self.assertEqual(response.status_code, 201)

    def test_delete_book(self) -> None:
        created = self.client.post(
            "/books", json={"title": "Dune", "author": "Frank Herbert"}
        )
        self.assertEqual(created.status_code, 201)
        book_id = created.json()["id"]

        response = self.client.delete(f"/books/{book_id}")
        self.assertEqual(response.status_code, 204)
        self.assertEqual(response.content, b"")
        with Session(self.engine) as session:
            self.assertIsNone(session.get(Book, book_id))

    def test_delete_missing_book(self) -> None:
        response = self.client.delete("/books/999")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json(), {"detail": "Book not found"})

    def test_delete_preserves_other_books(self) -> None:
        deleted = self.client.post(
            "/books", json={"title": "Dune", "author": "Frank Herbert"}
        )
        kept = self.client.post(
            "/books", json={"title": "Dune Messiah", "author": "Frank Herbert"}
        )
        self.assertEqual(deleted.status_code, 201)
        self.assertEqual(kept.status_code, 201)

        response = self.client.delete(f"/books/{deleted.json()['id']}")
        self.assertEqual(response.status_code, 204)
        self.assertEqual(self.client.get("/books").json(), [kept.json()])
