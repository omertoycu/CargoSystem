from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime

from app.database import get_db
from app.models import (
    User, RoutePlan, VehicleRoute, CargoOrder, CargoAssignment,
    Vehicle, Station
)
from app.schemas import (
    OptimizationRequest, RoutePlanResponse, RoutePlanDetailResponse,
    VehicleRouteResponse, RoutePlanSummary, VehicleSummary
)
from app.auth import get_current_admin_user
from app.optimization import (
    optimize_unlimited_vehicles, optimize_limited_vehicles,
    CargoData, VehicleData
)

router = APIRouter()

@router.post("/optimize", response_model=RoutePlanDetailResponse)
def optimize_routes(
    request: OptimizationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Run route optimization algorithm (Admin only).
    """
    # Get pending cargo orders for the specified date
    query = db.query(CargoOrder).filter(CargoOrder.status == "pending")
    
    if request.delivery_date:
        query = query.filter(CargoOrder.delivery_date == request.delivery_date)
    
    cargo_orders = query.all()
    
    if not cargo_orders:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No pending cargo orders found for optimization"
        )
    
    # Load station data for each cargo
    cargo_data_list = []
    for cargo in cargo_orders:
        station = db.query(Station).filter(Station.id == cargo.station_id).first()
        if station:
            cargo_data_list.append(CargoData(
                id=cargo.id,
                station_id=station.id,
                station_name=station.name,
                weight_kg=float(cargo.weight_kg),
                cargo_count=cargo.cargo_count,
                latitude=float(station.latitude),
                longitude=float(station.longitude)
            ))
    

    vehicles = db.query(Vehicle).filter(Vehicle.is_available == True).all()
    
    if not vehicles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No available vehicles found"
        )
    
    vehicle_data_list = [
        VehicleData(
            id=v.id,
            name=v.name,
            capacity_kg=v.capacity_kg,
            fuel_consumption_per_km=float(v.fuel_consumption_per_km),
            rental_cost=float(v.rental_cost),
            is_owned=v.is_owned
        )
        for v in vehicles
    ]
    

    from app.models import SystemParameter
    
    fuel_cost = 1.0
    rental_capacity = 500
    rental_cost = 200.0
    
    fuel_param = db.query(SystemParameter).filter(SystemParameter.key == "fuel_cost_per_km").first()
    if fuel_param:
        fuel_cost = float(fuel_param.value)
    
    capacity_param = db.query(SystemParameter).filter(SystemParameter.key == "rental_vehicle_capacity").first()
    if capacity_param:
        rental_capacity = int(capacity_param.value)
    
    cost_param = db.query(SystemParameter).filter(SystemParameter.key == "rental_vehicle_cost").first()
    if cost_param:
        rental_cost = float(cost_param.value)
    

    if request.optimization_type == "unlimited":
        result = optimize_unlimited_vehicles(
            cargo_data_list, vehicle_data_list, db,
            fuel_cost_per_km=fuel_cost,
            rental_vehicle_capacity=rental_capacity,
            rental_vehicle_cost=rental_cost
        )
    else:  # limited
        objective = request.max_cargo_objective or "weight"
        result = optimize_limited_vehicles(
            cargo_data_list, vehicle_data_list, db,
            fuel_cost_per_km=fuel_cost,
            objective=objective
        )
    

    route_plan = RoutePlan(
        name=f"{request.optimization_type.capitalize()} Optimization - {datetime.now().strftime('%Y-%m-%d %H:%M')}",
        optimization_type=request.optimization_type,
        total_cost=result.total_cost,
        total_distance_km=result.total_distance_km,
        total_fuel_cost=result.total_fuel_cost,
        total_rental_cost=result.total_rental_cost,
        vehicles_used=result.vehicles_used,
        total_cargo_weight=result.total_cargo_weight,
        total_cargo_count=result.total_cargo_count,
        created_by=current_user.id
    )
    
    db.add(route_plan)
    db.commit()
    db.refresh(route_plan)
    

    vehicle_routes_response = []
    
    for route in result.routes:
        # Handle rental vehicles (negative IDs)
        if route.vehicle_id < 0:
            # Check if rental vehicle already exists to avoid cluttering DB
            rental_name = f"Kiralık Araç {abs(route.vehicle_id)}"
            existing_rental = db.query(Vehicle).filter(
                Vehicle.name == rental_name, 
                Vehicle.is_owned == False
            ).first()
            
            if existing_rental:
                vehicle_id = existing_rental.id
            else:
                # Create a temporary rental vehicle
                rental_vehicle = Vehicle(
                    name=rental_name,
                    capacity_kg=500,
                    fuel_consumption_per_km=0.5,
                    rental_cost=200,
                    is_owned=False,
                    is_available=True
                )
                db.add(rental_vehicle)
                db.commit()
                db.refresh(rental_vehicle)
                vehicle_id = rental_vehicle.id
        else:
            vehicle_id = route.vehicle_id
        

        vehicle_route = VehicleRoute(
            route_plan_id=route_plan.id,
            vehicle_id=vehicle_id,
            route_order=route.station_ids,
            route_coordinates=None,  # Will be populated by map service
            total_distance_km=route.total_distance_km,
            total_weight_kg=route.total_weight_kg,
            total_cargo_count=route.total_cargo_count,
            fuel_cost=route.fuel_cost,
            rental_cost=route.rental_cost,
            total_cost=route.total_cost
        )
        
        db.add(vehicle_route)
        db.commit()
        db.refresh(vehicle_route)
        
        # Create cargo assignments and update cargo status
        for cargo_id in route.cargo_ids:
            cargo = db.query(CargoOrder).filter(CargoOrder.id == cargo_id).first()
            if cargo:
                cargo.status = "assigned"
                
                assignment = CargoAssignment(
                    vehicle_route_id=vehicle_route.id,
                    cargo_order_id=cargo_id
                )
                db.add(assignment)
        
        db.commit()
        
        # Get vehicle name
        vehicle = db.query(Vehicle).filter(Vehicle.id == vehicle_id).first()
        
        vehicle_routes_response.append(VehicleRouteResponse(
            id=vehicle_route.id,
            route_plan_id=route_plan.id,
            vehicle_id=vehicle_id,
            vehicle_name=vehicle.name if vehicle else "Unknown",
            route_order=route.station_ids,
            route_coordinates=None,
            total_distance_km=route.total_distance_km,
            total_weight_kg=route.total_weight_kg,
            total_cargo_count=route.total_cargo_count,
            fuel_cost=route.fuel_cost,
            rental_cost=route.rental_cost,
            total_cost=route.total_cost
        ))
    

    for cargo_id in result.rejected_cargo_ids:
        cargo = db.query(CargoOrder).filter(CargoOrder.id == cargo_id).first()
        if cargo:
            cargo.status = "rejected"
    
    db.commit()
    

    return RoutePlanDetailResponse(
        id=route_plan.id,
        name=route_plan.name,
        scenario_name=route_plan.scenario_name,
        total_cost=float(route_plan.total_cost),
        total_distance_km=float(route_plan.total_distance_km),
        total_fuel_cost=float(route_plan.total_fuel_cost),
        total_rental_cost=float(route_plan.total_rental_cost),
        vehicles_used=route_plan.vehicles_used,
        total_cargo_weight=float(route_plan.total_cargo_weight),
        total_cargo_count=route_plan.total_cargo_count,
        optimization_type=route_plan.optimization_type,
        created_at=route_plan.created_at,
        vehicle_routes=vehicle_routes_response
    )

@router.get("/plans", response_model=List[RoutePlanResponse])
def get_route_plans(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Get all route plans (Admin only).
    """
    plans = db.query(RoutePlan).order_by(RoutePlan.created_at.desc()).offset(skip).limit(limit).all()
    
    return [
        RoutePlanResponse(
            id=p.id,
            name=p.name,
            scenario_name=p.scenario_name,
            total_cost=float(p.total_cost) if p.total_cost else 0,
            total_distance_km=float(p.total_distance_km) if p.total_distance_km else 0,
            total_fuel_cost=float(p.total_fuel_cost) if p.total_fuel_cost else 0,
            total_rental_cost=float(p.total_rental_cost) if p.total_rental_cost else 0,
            vehicles_used=p.vehicles_used or 0,
            total_cargo_weight=float(p.total_cargo_weight) if p.total_cargo_weight else 0,
            total_cargo_count=p.total_cargo_count or 0,
            optimization_type=p.optimization_type,
            created_at=p.created_at
        )
        for p in plans
    ]

@router.get("/plans/{plan_id}", response_model=RoutePlanDetailResponse)
def get_route_plan(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Get detailed route plan (Admin only).
    """
    plan = db.query(RoutePlan).filter(RoutePlan.id == plan_id).first()
    
    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Route plan not found"
        )
    
    # Get vehicle routes
    vehicle_routes = db.query(VehicleRoute).filter(VehicleRoute.route_plan_id == plan_id).all()
    
    vehicle_routes_response = []
    for vr in vehicle_routes:
        vehicle = db.query(Vehicle).filter(Vehicle.id == vr.vehicle_id).first()
        
        vehicle_routes_response.append(VehicleRouteResponse(
            id=vr.id,
            route_plan_id=vr.route_plan_id,
            vehicle_id=vr.vehicle_id,
            vehicle_name=vehicle.name if vehicle else "Unknown",
            route_order=vr.route_order,
            route_coordinates=vr.route_coordinates,
            total_distance_km=float(vr.total_distance_km) if vr.total_distance_km else 0,
            total_weight_kg=float(vr.total_weight_kg) if vr.total_weight_kg else 0,
            total_cargo_count=vr.total_cargo_count or 0,
            fuel_cost=float(vr.fuel_cost) if vr.fuel_cost else 0,
            rental_cost=float(vr.rental_cost) if vr.rental_cost else 0,
            total_cost=float(vr.total_cost) if vr.total_cost else 0
        ))
    
    return RoutePlanDetailResponse(
        id=plan.id,
        name=plan.name,
        scenario_name=plan.scenario_name,
        total_cost=float(plan.total_cost) if plan.total_cost else 0,
        total_distance_km=float(plan.total_distance_km) if plan.total_distance_km else 0,
        total_fuel_cost=float(plan.total_fuel_cost) if plan.total_fuel_cost else 0,
        total_rental_cost=float(plan.total_rental_cost) if plan.total_rental_cost else 0,
        vehicles_used=plan.vehicles_used or 0,
        total_cargo_weight=float(plan.total_cargo_weight) if plan.total_cargo_weight else 0,
        total_cargo_count=plan.total_cargo_count or 0,
        optimization_type=plan.optimization_type,
        created_at=plan.created_at,
        vehicle_routes=vehicle_routes_response
    )

@router.get("/plans/{plan_id}/summary", response_model=RoutePlanSummary)
def get_route_plan_summary(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Get comprehensive summary of a route plan with vehicle details and user lists (Admin only).
    """
    plan = db.query(RoutePlan).filter(RoutePlan.id == plan_id).first()
    
    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Route plan not found"
        )
    
    # Get vehicle routes with details
    vehicle_routes = db.query(VehicleRoute).filter(VehicleRoute.route_plan_id == plan_id).all()
    
    vehicles_summary = []
    for vr in vehicle_routes:
        vehicle = db.query(Vehicle).filter(Vehicle.id == vr.vehicle_id).first()
        
        # Get cargo assignments for this route
        assignments = db.query(CargoAssignment).filter(
            CargoAssignment.vehicle_route_id == vr.id
        ).all()
        
        # Get stations visited
        stations_visited = []
        users_served = []
        
        for assignment in assignments:
            cargo = db.query(CargoOrder).filter(CargoOrder.id == assignment.cargo_order_id).first()
            if cargo:
                station = db.query(Station).filter(Station.id == cargo.station_id).first()
                if station and station.name not in stations_visited:
                    stations_visited.append(station.name)
                
                user = db.query(User).filter(User.id == cargo.user_id).first()
                if user:
                    users_served.append({
                        "user_id": user.id,
                        "username": user.username,
                        "full_name": user.full_name or user.username,
                        "cargo_weight_kg": float(cargo.weight_kg),
                        "cargo_count": cargo.cargo_count,
                        "station_name": station.name if station else "Unknown"
                    })
        
        capacity_usage = (float(vr.total_weight_kg) / vehicle.capacity_kg * 100) if vehicle else 0
        
        vehicles_summary.append(VehicleSummary(
            vehicle_id=vr.vehicle_id,
            vehicle_name=vehicle.name if vehicle else "Unknown",
            capacity_kg=vehicle.capacity_kg if vehicle else 0,
            total_weight_kg=float(vr.total_weight_kg) if vr.total_weight_kg else 0,
            total_cargo_count=vr.total_cargo_count or 0,
            capacity_usage_percent=round(capacity_usage, 2),
            total_distance_km=float(vr.total_distance_km) if vr.total_distance_km else 0,
            fuel_cost=float(vr.fuel_cost) if vr.fuel_cost else 0,
            rental_cost=float(vr.rental_cost) if vr.rental_cost else 0,
            total_cost=float(vr.total_cost) if vr.total_cost else 0,
            stations_visited=stations_visited,
            users_served=users_served
        ))
    
    # Calculate statistics
    total_statistics = {
        "total_vehicles": len(vehicle_routes),
        "average_capacity_usage": round(sum(v.capacity_usage_percent for v in vehicles_summary) / len(vehicles_summary), 2) if vehicles_summary else 0,
        "total_users_served": len(set(u["user_id"] for v in vehicles_summary for u in v.users_served)),
        "total_stations_visited": len(set(s for v in vehicles_summary for s in v.stations_visited))
    }
    
    return RoutePlanSummary(
        route_plan=RoutePlanResponse(
            id=plan.id,
            name=plan.name,
            scenario_name=plan.scenario_name,
            total_cost=float(plan.total_cost) if plan.total_cost else 0,
            total_distance_km=float(plan.total_distance_km) if plan.total_distance_km else 0,
            total_fuel_cost=float(plan.total_fuel_cost) if plan.total_fuel_cost else 0,
            total_rental_cost=float(plan.total_rental_cost) if plan.total_rental_cost else 0,
            vehicles_used=plan.vehicles_used or 0,
            total_cargo_weight=float(plan.total_cargo_weight) if plan.total_cargo_weight else 0,
            total_cargo_count=plan.total_cargo_count or 0,
            optimization_type=plan.optimization_type,
            created_at=plan.created_at
        ),
        vehicles=vehicles_summary,
        total_statistics=total_statistics
    )
