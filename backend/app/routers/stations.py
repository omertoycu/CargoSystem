from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.models import Station, User
from app.schemas import StationCreate, StationUpdate, StationResponse
from app.auth import get_current_admin_user, get_current_user

router = APIRouter()

@router.get("/", response_model=List[StationResponse])
def get_stations(
    skip: int = 0,
    limit: int = 100,
    active_only: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get all stations.
    """
    query = db.query(Station)
    
    if active_only:
        query = query.filter(Station.is_active == True)
    
    stations = query.offset(skip).limit(limit).all()
    return stations

@router.get("/{station_id}", response_model=StationResponse)
def get_station(
    station_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get a specific station by ID.
    """
    station = db.query(Station).filter(Station.id == station_id).first()
    
    if not station:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Station not found"
        )
    
    return station

@router.post("/", response_model=StationResponse, status_code=status.HTTP_201_CREATED)
def create_station(
    station_data: StationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Create a new station (Admin only).
    """
    # Check if station name already exists
    existing_station = db.query(Station).filter(Station.name == station_data.name).first()
    if existing_station:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Station with this name already exists"
        )
    
    new_station = Station(**station_data.dict())
    db.add(new_station)
    db.commit()
    db.refresh(new_station)
    
    return new_station

@router.put("/{station_id}", response_model=StationResponse)
def update_station(
    station_id: int,
    station_data: StationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Update a station (Admin only).
    """
    station = db.query(Station).filter(Station.id == station_id).first()
    
    if not station:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Station not found"
        )
    
    # Update fields
    update_data = station_data.dict(exclude_unset=True)
    
    # Check if name is being changed and if it already exists
    if "name" in update_data and update_data["name"] != station.name:
        existing_station = db.query(Station).filter(Station.name == update_data["name"]).first()
        if existing_station:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Station with this name already exists"
            )
    
    for key, value in update_data.items():
        setattr(station, key, value)
    
    db.commit()
    db.refresh(station)
    
    return station

@router.delete("/{station_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_station(
    station_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Delete a station (Admin only).
    """
    station = db.query(Station).filter(Station.id == station_id).first()
    
    if not station:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Station not found"
        )
    
    db.delete(station)
    db.commit()
    
    return None
