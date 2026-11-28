from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Response
from sqlalchemy import case, select
from sqlalchemy.orm import Session

from backend.database import engine, get_session, init_db
from backend.models import Book, BookStatus
from backend.schemas import BookCreate, BookResponse, BookUpdate


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    init_db()
    try:
        yield
    finally:
        engine.dispose()


app = FastAPI(title="Bookshelf API", lifespan=lifespan)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/books", response_model=list[BookResponse])
def list_books(session: Annotated[Session, Depends(get_session)]) -> list[Book]:
    status_rank = case(
        {BookStatus.READING: 0, BookStatus.WANT_TO_READ: 1, BookStatus.FINISHED: 2},
        value=Book.status,
    )
    statement = select(Book).order_by(
        status_rank, Book.updated_at.desc(), Book.id.desc()
    )
    return list(session.scalars(statement))


@app.post("/books", response_model=BookResponse, status_code=201)
def create_book(
    data: BookCreate, session: Annotated[Session, Depends(get_session)]
) -> Book:
    check_duplicates(data, session)

    book = Book(title=data.title, author=data.author, status=data.status)
    session.add(book)
    session.commit()
    session.refresh(book)
    return book


def check_duplicates(data: BookCreate, session: Session) -> None:
    for title, author in session.execute(select(Book.title, Book.author)):
        if (
            " ".join(title.split()).casefold() == data.title.casefold()
            and " ".join(author.split()).casefold() == data.author.casefold()
        ):
            raise HTTPException(status_code=409, detail="Already in your list")


@app.patch("/books/{book_id}", response_model=BookResponse)
def update_book(
    book_id: int,
    data: BookUpdate,
    session: Annotated[Session, Depends(get_session)],
) -> Book:
    book = session.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=404, detail="Book not found")
    if book.status == data.status:
        return book

    book.status = data.status
    session.commit()
    session.refresh(book)
    return book


@app.delete("/books/{book_id}", status_code=204)
def delete_book(
    book_id: int, session: Annotated[Session, Depends(get_session)]
) -> Response:
    book = session.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=404, detail="Book not found")

    session.delete(book)
    session.commit()
    return Response(status_code=204)
