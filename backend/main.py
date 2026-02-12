from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import os

app = FastAPI()

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Constants
MODELS_DIR = os.path.join(os.path.dirname(__file__), "..", "web", "models")
WEB_DIR = os.path.join(os.path.dirname(__file__), "..", "web")

@app.get("/api/datasets")
async def get_datasets():
    """Returns a list of available GLB models."""
    if not os.path.exists(MODELS_DIR):
        return []
    
    files = [f for f in os.listdir(MODELS_DIR) if f.lower().endswith('.glb')]
    return sorted(files)

# Serve static files (HTML, JS, Models)
# Note: Identify index.html as the root
app.mount("/", StaticFiles(directory=WEB_DIR, html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
