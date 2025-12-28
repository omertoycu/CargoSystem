from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from datetime import date

from app.database import get_db
from app.models import CargoOrder, User, Station, CargoAssignment, VehicleRoute, Vehicle
from app.schemas import CargoOrderCreate, CargoOrderUpdate, CargoOrderResponse
from app.auth import get_current_user, get_current_admin_user

router = APIRouter()

@router.get("/", response_model=List[CargoOrderResponse])
def get_cargo_orders(
    skip: int = 0,
    limit: int = 100,
    status_filter: Optional[str] = None,
    delivery_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get cargo orders.
    - Regular users see only their own orders
    - Admins see all orders
    """
    query = db.query(CargoOrder).options(joinedload(CargoOrder.user))
    
    # Filter by user role
    if current_user.role != "admin":
        query = query.filter(CargoOrder.user_id == current_user.id)
    
    # Apply filters
    if status_filter:
        query = query.filter(CargoOrder.status == status_filter)
    
    if delivery_date:
        query = query.filter(CargoOrder.delivery_date == delivery_date)
    
    cargo_orders = query.offset(skip).limit(limit).all()
    
    # Load station data
    for order in cargo_orders:
        order.station  # This triggers lazy loading
    
    return cargo_orders

@router.get("/{cargo_id}", response_model=CargoOrderResponse)
def get_cargo_order(
    cargo_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get a specific cargo order by ID.
    """
    cargo = db.query(CargoOrder).filter(CargoOrder.id == cargo_id).first()
    
    if not cargo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cargo order not found"
        )
    
    # Check authorization
    if current_user.role != "admin" and cargo.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to view this cargo order"
        )
    
    cargo.station  # Load station data
    return cargo

@router.post("/", response_model=CargoOrderResponse, status_code=status.HTTP_201_CREATED)
def create_cargo_order(
    cargo_data: CargoOrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Create a new cargo order.
    """
    # Verify station exists and is active
    station = db.query(Station).filter(Station.id == cargo_data.station_id).first()
    if not station:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Station not found"
        )
    
    if not station.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Station is not active"
        )
    
    # Create cargo order
    new_cargo = CargoOrder(
        user_id=current_user.id,
        **cargo_data.dict()
    )
    
    db.add(new_cargo)
    db.commit()
    db.refresh(new_cargo)
    
    new_cargo.station  # Load station data
    return new_cargo

@router.put("/{cargo_id}", response_model=CargoOrderResponse)
def update_cargo_order(
    cargo_id: int,
    cargo_data: CargoOrderUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Update a cargo order.
    - Users can only update their own pending orders
    - Admins can update any order
    """
    cargo = db.query(CargoOrder).filter(CargoOrder.id == cargo_id).first()
    
    if not cargo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cargo order not found"
        )
    
    # Check authorization
    if current_user.role != "admin":
        if cargo.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to update this cargo order"
            )
        if cargo.status != "pending":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Can only update pending orders"
            )
    
    # Update fields
    update_data = cargo_data.dict(exclude_unset=True)
    
    # Verify station if being changed
    if "station_id" in update_data:
        station = db.query(Station).filter(Station.id == update_data["station_id"]).first()
        if not station or not station.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or inactive station"
            )
    
    for key, value in update_data.items():
        setattr(cargo, key, value)
    
    db.commit()
    db.refresh(cargo)
    
    cargo.station  # Load station data
    return cargo

@router.delete("/{cargo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cargo_order(
    cargo_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Delete a cargo order.
    - Users can only delete their own pending orders
    - Admins can delete any order
    """
    cargo = db.query(CargoOrder).filter(CargoOrder.id == cargo_id).first()
    
    if not cargo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cargo order not found"
        )
    
    # Check authorization
    if current_user.role != "admin":
        if cargo.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to delete this cargo order"
            )
        if cargo.status != "pending":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Can only delete pending orders"
            )
    
    db.delete(cargo)
    db.commit()
    
    return None

@router.get("/my-route/info")
def get_my_cargo_route(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get route information for current user's cargo.
    Returns vehicle and route details if cargo has been assigned.
    Includes OSRM geometry for map visualization.
    """
    from app.osrm_router import OSRMRouter
    osrm = OSRMRouter()
    
    # Get user's cargo orders
    cargo_orders = db.query(CargoOrder).filter(
        CargoOrder.user_id == current_user.id,
        CargoOrder.status == "assigned"
    ).all()
    
    if not cargo_orders:
        return {
            "message": "No assigned cargo found",
            "cargo_orders": []
        }
    
    # Get route information for each cargo
    result = []
    for cargo in cargo_orders:
        assignment = db.query(CargoAssignment).filter(
            CargoAssignment.cargo_order_id == cargo.id
        ).first()
        
        if assignment:
            vehicle_route = db.query(VehicleRoute).filter(
                VehicleRoute.id == assignment.vehicle_route_id
            ).first()
            
            if vehicle_route:
                vehicle = db.query(Vehicle).filter(
                    Vehicle.id == vehicle_route.vehicle_id
                ).first()
                
                # Get OSRM geometry for this specific cargo's route
                # Route: Cargo's station -> Umuttepe (University)
                route_geometry = []
                try:
                    cargo_station = cargo.station
                    university_coords = (40.8246, 29.9209)  # Umuttepe (Kocaeli University)
                    
                    route_data = osrm.get_route(
                        start=(float(cargo_station.latitude), float(cargo_station.longitude)),
                        end=university_coords
                    )
                    route_geometry = route_data['geometry']
                except Exception as e:
                    print(f"OSRM error for user route: {e}")
                    # Fallback to simple line
                    route_geometry = [
                        [float(cargo.station.longitude), float(cargo.station.latitude)],
                        [29.9209, 40.8246]
                    ]
                
                result.append({
                    "cargo_id": cargo.id,
                    "station_name": cargo.station.name,
                    "station_latitude": float(cargo.station.latitude),
                    "station_longitude": float(cargo.station.longitude),
                    "weight_kg": float(cargo.weight_kg),
                    "vehicle_name": vehicle.name if vehicle else "Unknown",
                    "vehicle_id": vehicle.id if vehicle else None,
                    "route_coordinates": route_geometry,
                    "total_distance_km": route_data.get('distance_km', float(vehicle_route.total_distance_km) if vehicle_route.total_distance_km else 0)
                })
    
    return {
        "message": f"Found {len(result)} assigned cargo orders",
        "cargo_orders": result
    }

