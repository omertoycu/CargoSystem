from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import date, timedelta

from app.database import get_db
from app.models import Scenario, CargoOrder, Station, User
from app.schemas import ScenarioResponse, ScenarioCreate
from app.auth import get_current_admin_user

router = APIRouter()

@router.get("/", response_model=List[ScenarioResponse])
def get_scenarios(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Get all scenarios (Admin only).
    """
    scenarios = db.query(Scenario).offset(skip).limit(limit).all()
    return scenarios

@router.get("/predefined", response_model=List[ScenarioResponse])
def get_predefined_scenarios(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Get the 4 predefined scenarios (Admin only).
    """
    scenarios = db.query(Scenario).filter(
        Scenario.name.in_(['Senaryo 1', 'Senaryo 2', 'Senaryo 3', 'Senaryo 4'])
    ).all()
    
    return scenarios

@router.post("/", response_model=ScenarioResponse, status_code=status.HTTP_201_CREATED)
def create_scenario(
    scenario_data: ScenarioCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Create a new scenario (Admin only).
    """
    # Check if scenario name already exists
    existing = db.query(Scenario).filter(Scenario.name == scenario_data.name).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Scenario with this name already exists"
        )
    
    new_scenario = Scenario(**scenario_data.dict())
    db.add(new_scenario)
    db.commit()
    db.refresh(new_scenario)
    
    return new_scenario

@router.post("/load/{scenario_id}", status_code=status.HTTP_200_OK)
def load_scenario(
    scenario_id: int,
    delivery_date: date = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Load a scenario by creating cargo orders from scenario data (Admin only).
    This is the "one-click" scenario loading feature.
    """
    scenario = db.query(Scenario).filter(Scenario.id == scenario_id).first()
    
    if not scenario:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Scenario not found"
        )
    
    if not scenario.scenario_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Scenario has no data"
        )
    
    # Use tomorrow as default delivery date
    if not delivery_date:
        delivery_date = date.today() + timedelta(days=1)
    
    # Get all stations
    stations = db.query(Station).all()
    station_map = {s.name: s for s in stations}
    
    created_cargo = []
    
    # Create cargo orders from scenario data
    for station_name, cargo_data in scenario.scenario_data.items():
        if station_name not in station_map:
            continue  # Skip if station doesn't exist
        
        station = station_map[station_name]
        cargo_count = cargo_data.get('cargo_count', 0)
        weight_kg = cargo_data.get('weight_kg', 0)
        
        if cargo_count > 0 and weight_kg > 0:
            # Create individual cargo orders
            # We'll create one order per cargo item for more realistic simulation
            weight_per_item = weight_kg / cargo_count if cargo_count > 0 else weight_kg
            
            for i in range(cargo_count):
                cargo_order = CargoOrder(
                    user_id=current_user.id,  # Admin creates these orders
                    station_id=station.id,
                    weight_kg=weight_per_item,
                    cargo_count=1,
                    status="pending",
                    delivery_date=delivery_date,
                    notes=f"Scenario: {scenario.name}"
                )
                db.add(cargo_order)
                created_cargo.append({
                    "station_name": station_name,
                    "weight_kg": weight_per_item
                })
    
    db.commit()
    
    return {
        "message": f"Scenario '{scenario.name}' loaded successfully",
        "scenario_id": scenario.id,
        "scenario_name": scenario.name,
        "delivery_date": delivery_date.isoformat(),
        "cargo_orders_created": len(created_cargo),
        "details": created_cargo
    }

@router.delete("/{scenario_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_scenario(
    scenario_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Delete a scenario (Admin only).
    """
    scenario = db.query(Scenario).filter(Scenario.id == scenario_id).first()
    
    if not scenario:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Scenario not found"
        )
    
    db.delete(scenario)
    db.commit()
    
    return None
