import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import uvicorn

from generate import router as generate_router
from fridge   import router as fridge_router

load_dotenv()

app = FastAPI(title="SmartRecipe API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Підключаємо роутери ───────────────────────────────────────────────────────
app.include_router(generate_router)
app.include_router(fridge_router)

@app.get("/")
def root():
    return {"status": "SmartRecipe API працює ✅"}

if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    uvicorn.run(app, host="0.0.0.0", port=port)