from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict

from app.database import get_db
from app.models import Station, Distance, VehicleRoute, RoutePlan, User
from app.schemas import StationMapData, RouteMapData
from app.auth import get_current_user, get_current_admin_user
from app.osrm_router import OSRMRouter

# Initialize OSRM router
osrm = OSRMRouter()

router = APIRouter()

@router.get("/stations", response_model=List[StationMapData])
def get_map_stations(
    active_only: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get all stations with coordinates for map display.
    """
    query = db.query(Station)
    
    if active_only:
        query = query.filter(Station.is_active == True)
    
    stations = query.all()
    
    return [
        StationMapData(
            id=s.id,
            name=s.name,
            latitude=float(s.latitude),
            longitude=float(s.longitude),
            is_active=s.is_active
        )
        for s in stations
    ]

@router.get("/distances")
def get_distance_matrix(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get distance matrix between all stations.
    """
    stations = db.query(Station).filter(Station.is_active == True).all()
    
    distance_matrix = {}
    
    for from_station in stations:
        distance_matrix[from_station.id] = {}
        
        for to_station in stations:
            if from_station.id == to_station.id:
                distance_matrix[from_station.id][to_station.id] = 0
                continue
            
            # Check if distance is cached
            cached_distance = db.query(Distance).filter(
                Distance.from_station_id == from_station.id,
                Distance.to_station_id == to_station.id
            ).first()
            
            if cached_distance:
                distance_matrix[from_station.id][to_station.id] = float(cached_distance.distance_km)
            else:
                # Calculate using OSRM
                route_data = osrm.get_route(
                    start=(float(from_station.latitude), float(from_station.longitude)),
                    end=(float(to_station.latitude), float(to_station.longitude))
                )
                dist = route_data['distance_km']
                
                new_distance = Distance(
                    from_station_id=from_station.id,
                    to_station_id=to_station.id,
                    distance_km=dist,
                    route_coordinates=route_data['geometry']
                )
                db.add(new_distance)
                
                distance_matrix[from_station.id][to_station.id] = dist
    
    db.commit()
    
    return {
        "stations": [
            {"id": s.id, "name": s.name}
            for s in stations
        ],
        "distances": distance_matrix
    }

@router.post("/calculate-distance")
def calculate_point_distance(
    from_lat: float,
    from_lon: float,
    to_lat: float,
    to_lon: float,
    current_user: User = Depends(get_current_user)
):
    """
    Calculate distance between two arbitrary points using OSRM.
    """
    route_data = osrm.get_route(
        start=(from_lat, from_lon),
        end=(to_lat, to_lon)
    )
    
    return {
        "from": {"latitude": from_lat, "longitude": from_lon},
        "to": {"latitude": to_lat, "longitude": to_lon},
        "distance_km": route_data['distance_km'],
        "duration_min": route_data['duration_min']
    }

@router.get("/routes/{plan_id}", response_model=List[RouteMapData])
def get_route_map_data(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Get route data for map visualization (Admin only).
    Returns all vehicle routes with coordinates for drawing.
    """
    plan = db.query(RoutePlan).filter(RoutePlan.id == plan_id).first()
    
    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Route plan not found"
        )
    
    vehicle_routes = db.query(VehicleRoute).filter(
        VehicleRoute.route_plan_id == plan_id
    ).all()
    
    # Color palette for different vehicles
    colors = [
        "#FF6B6B", "#4ECDC4", "#45B7D1", "#FFA07A", "#98D8C8",
        "#F7DC6F", "#BB8FCE", "#85C1E2", "#F8B739", "#52B788"
    ]
    
    routes_data = []
    
    for idx, vr in enumerate(vehicle_routes):
        # Get stations for this route
        station_ids = vr.route_order if vr.route_order else []
        stations = []
        coordinates = []
        
        for station_id in station_ids:
            station = db.query(Station).filter(Station.id == station_id).first()
            if station:
                stations.append(StationMapData(
                    id=station.id,
                    name=station.name,
                    latitude=float(station.latitude),
                    longitude=float(station.longitude),
                    is_active=station.is_active
                ))
                coordinates.append({
                    "lat": float(station.latitude),
                    "lng": float(station.longitude)
                })
        
        # Get vehicle name
        from app.models import Vehicle
        vehicle = db.query(Vehicle).filter(Vehicle.id == vr.vehicle_id).first()
        vehicle_name = vehicle.name if vehicle else f"Vehicle {vr.vehicle_id}"
        
        routes_data.append(RouteMapData(
            vehicle_id=vr.vehicle_id,
            vehicle_name=vehicle_name,
            stations=stations,
            coordinates=coordinates,
            color=colors[idx % len(colors)]
        ))
    
    return routes_data
