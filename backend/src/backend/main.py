from fastapi import FastAPI

app = FastAPI(title="Bookshelf API")


@app.get("/health")
def health():
    return {"status": "ok"}
