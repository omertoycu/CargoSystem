"""
Admin utility endpoints for cargo management
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CargoOrder, User
from app.auth import get_current_admin_user

router = APIRouter()

@router.delete("/cargo/reset")
def reset_all_cargo(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """
    Delete all cargo orders and related data (Admin only).
    This includes route plans, vehicle routes, and cargo assignments.
    Use this to completely reset the system.
    """
    from app.models import RoutePlan, VehicleRoute, CargoAssignment
    
    # Count before deletion
    cargo_count = db.query(CargoOrder).count()
    route_plan_count = db.query(RoutePlan).count()
    
    # Delete in correct order (foreign key constraints)
    db.query(CargoAssignment).delete()
    db.query(VehicleRoute).delete()
    db.query(RoutePlan).delete()
    db.query(CargoOrder).delete()
    
    db.commit()
    
    return {
        "message": f"Successfully deleted all cargo data",
        "cargo_deleted": cargo_count,
        "route_plans_deleted": route_plan_count
    }


# Default system parameters
DEFAULT_PARAMS = {
    "fuel_cost_per_km": {"value": "1.0", "description": "Yakıt maliyeti (TL/km)"},
    "rental_vehicle_capacity": {"value": "500", "description": "Kiralık araç kapasitesi (kg)"},
    "rental_vehicle_cost": {"value": "200", "description": "Kiralık araç maliyeti (TL)"}
}


@router.get("/parameters")
def get_system_parameters(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Get all system parameters."""
    from app.models import SystemParameter
    
    params = db.query(SystemParameter).all()
    
    # Return defaults if no params exist
    if not params:
        return DEFAULT_PARAMS
    
    result = {}
    for p in params:
        result[p.key] = {"value": p.value, "description": p.description}
    
    # Add any missing defaults
    for key, default in DEFAULT_PARAMS.items():
        if key not in result:
            result[key] = default
    
    return result


@router.put("/parameters")
def update_system_parameters(
    params: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Update system parameters."""
    from app.models import SystemParameter
    
    updated = []
    for key, value in params.items():
        if key in DEFAULT_PARAMS:
            param = db.query(SystemParameter).filter(SystemParameter.key == key).first()
            if param:
                param.value = str(value)
            else:
                param = SystemParameter(
                    key=key,
                    value=str(value),
                    description=DEFAULT_PARAMS[key]["description"]
                )
                db.add(param)
            updated.append(key)
    
    db.commit()
    
    return {"message": "Parameters updated", "updated": updated}
