from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os

from app.routers import auth, stations, vehicles, cargo, routes, scenarios, map_data, admin

# Load environment variables
load_dotenv()

# Create FastAPI app
app = FastAPI(
    title=os.getenv("APP_NAME", "Kocaeli Cargo Management System"),
    description="Cargo routing and optimization system for Kocaeli University",
    version="1.0.0"
)

# Configure CORS
allowed_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(stations.router, prefix="/api/stations", tags=["Stations"])
app.include_router(vehicles.router, prefix="/api/vehicles", tags=["Vehicles"])
app.include_router(cargo.router, prefix="/api/cargo", tags=["Cargo Orders"])
app.include_router(routes.router, prefix="/api/routes", tags=["Route Planning"])
app.include_router(scenarios.router, prefix="/api/scenarios", tags=["Scenarios"])
app.include_router(map_data.router, prefix="/api/map", tags=["Map Data"])
app.include_router(admin.router, prefix="/api/admin", tags=["Admin Utilities"])

@app.get("/")
def read_root():
    """Root endpoint."""
    return {
        "message": "Kocaeli Cargo Management System API",
        "version": "1.0.0",
        "docs": "/docs"
    }

@app.get("/health")
def health_check():
    """Health check endpoint."""
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
