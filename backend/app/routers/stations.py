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
    
    # Automatically calculate distances for the new station
    try:
        from app.osrm_router import OSRMRouter
        from app.models import Distance
        
        osrm = OSRMRouter()
        active_stations = db.query(Station).filter(Station.is_active == True, Station.id != new_station.id).all()
        
        for other_station in active_stations:
            # Calculate distance: New -> Other
            try:
                route_to = osrm.get_route(
                    start=(float(new_station.latitude), float(new_station.longitude)),
                    end=(float(other_station.latitude), float(other_station.longitude))
                )
                db.add(Distance(
                    from_station_id=new_station.id,
                    to_station_id=other_station.id,
                    distance_km=route_to['distance_km']
                ))
            except Exception as e:
                print(f"Error calculating distance {new_station.name} -> {other_station.name}: {e}")
                
            # Calculate distance: Other -> New
            try:
                route_from = osrm.get_route(
                    start=(float(other_station.latitude), float(other_station.longitude)),
                    end=(float(new_station.latitude), float(new_station.longitude))
                )
                db.add(Distance(
                    from_station_id=other_station.id,
                    to_station_id=new_station.id,
                    distance_km=route_from['distance_km']
                ))
            except Exception as e:
                print(f"Error calculating distance {other_station.name} -> {new_station.name}: {e}")
        
        # Self distance
        db.add(Distance(
            from_station_id=new_station.id,
            to_station_id=new_station.id,
            distance_km=0.0
        ))
        
        db.commit()
        print(f"Distances calculated for new station: {new_station.name}")
        
    except Exception as e:
        print(f"Failed to setup distances for new station: {e}")
        # Don't fail the request, just log error
    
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
    

    update_data = station_data.dict(exclude_unset=True)
    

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
