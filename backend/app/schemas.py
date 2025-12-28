from pydantic import BaseModel, EmailStr, Field, validator
from typing import Optional, List, Dict, Any
from datetime import datetime, date
from enum import Enum

# Enums
class UserRole(str, Enum):
    ADMIN = "admin"
    USER = "user"

class CargoStatus(str, Enum):
    PENDING = "pending"
    ASSIGNED = "assigned"
    DELIVERED = "delivered"
    REJECTED = "rejected"

class OptimizationType(str, Enum):
    UNLIMITED = "unlimited"
    LIMITED = "limited"

# User Schemas
class UserBase(BaseModel):
    username: str = Field(..., min_length=3, max_length=100)
    email: EmailStr
    full_name: Optional[str] = None

class UserCreate(UserBase):
    password: str = Field(..., min_length=6)
    role: UserRole = UserRole.USER

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(UserBase):
    id: int
    role: UserRole
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

# Station Schemas
class StationBase(BaseModel):
    name: str = Field(..., max_length=100)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)

class StationCreate(StationBase):
    pass

class StationUpdate(BaseModel):
    name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_active: Optional[bool] = None

class StationResponse(StationBase):
    id: int
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

# Vehicle Schemas
class VehicleBase(BaseModel):
    name: str = Field(..., max_length=100)
    capacity_kg: int = Field(..., gt=0)
    fuel_consumption_per_km: float = Field(default=0.5, ge=0)
    rental_cost: float = Field(default=0, ge=0)
    is_owned: bool = True

class VehicleCreate(VehicleBase):
    pass

class VehicleUpdate(BaseModel):
    name: Optional[str] = None
    capacity_kg: Optional[int] = None
    fuel_consumption_per_km: Optional[float] = None
    rental_cost: Optional[float] = None
    is_owned: Optional[bool] = None
    is_available: Optional[bool] = None

class VehicleResponse(VehicleBase):
    id: int
    is_available: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

# Cargo Order Schemas
class CargoOrderBase(BaseModel):
    station_id: int
    weight_kg: float = Field(..., gt=0)
    cargo_count: int = Field(default=1, gt=0)
    delivery_date: Optional[date] = None
    notes: Optional[str] = None

class CargoOrderCreate(CargoOrderBase):
    pass

class CargoOrderUpdate(BaseModel):
    station_id: Optional[int] = None
    weight_kg: Optional[float] = None
    cargo_count: Optional[int] = None
    status: Optional[CargoStatus] = None
    delivery_date: Optional[date] = None
    notes: Optional[str] = None

class CargoOrderResponse(CargoOrderBase):
    id: int
    user_id: int
    status: CargoStatus
    created_at: datetime
    station: Optional[StationResponse] = None
    user: Optional[UserBase] = None
    
    class Config:
        from_attributes = True

# Route Planning Schemas
class OptimizationRequest(BaseModel):
    optimization_type: OptimizationType
    delivery_date: Optional[date] = None
    max_cargo_objective: Optional[str] = Field(default="weight", pattern="^(weight|count)$")
    
class RoutePlanResponse(BaseModel):
    id: int
    name: Optional[str]
    scenario_name: Optional[str]
    total_cost: float
    total_distance_km: float
    total_fuel_cost: float
    total_rental_cost: float
    vehicles_used: int
    total_cargo_weight: float
    total_cargo_count: int
    optimization_type: OptimizationType
    created_at: datetime
    
    class Config:
        from_attributes = True

class VehicleRouteResponse(BaseModel):
    id: int
    route_plan_id: int
    vehicle_id: int
    vehicle_name: str
    route_order: List[int]
    route_coordinates: Optional[List[Dict[str, float]]] = None
    total_distance_km: float
    total_weight_kg: float
    total_cargo_count: int
    fuel_cost: float
    rental_cost: float
    total_cost: float
    
    class Config:
        from_attributes = True

class CargoAssignmentResponse(BaseModel):
    id: int
    cargo_order_id: int
    vehicle_route_id: int
    cargo_order: Optional[CargoOrderResponse] = None
    
    class Config:
        from_attributes = True

class RoutePlanDetailResponse(RoutePlanResponse):
    vehicle_routes: List[VehicleRouteResponse] = []
    
    class Config:
        from_attributes = True

# Scenario Schemas
class ScenarioBase(BaseModel):
    name: str
    description: Optional[str] = None
    scenario_data: Dict[str, Dict[str, int]]

class ScenarioCreate(ScenarioBase):
    pass

class ScenarioResponse(ScenarioBase):
    id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

# Distance Schemas
class DistanceBase(BaseModel):
    from_station_id: int
    to_station_id: int
    distance_km: float

class DistanceCreate(DistanceBase):
    route_coordinates: Optional[List[Dict[str, float]]] = None

class DistanceResponse(DistanceBase):
    id: int
    route_coordinates: Optional[List[Dict[str, float]]] = None
    
    class Config:
        from_attributes = True

# Map Schemas
class StationMapData(BaseModel):
    id: int
    name: str
    latitude: float
    longitude: float
    is_active: bool

class RouteMapData(BaseModel):
    vehicle_id: int
    vehicle_name: str
    stations: List[StationMapData]
    coordinates: List[Dict[str, float]]
    color: str

# Summary Schemas
class VehicleSummary(BaseModel):
    vehicle_id: int
    vehicle_name: str
    capacity_kg: int
    total_weight_kg: float
    total_cargo_count: int
    capacity_usage_percent: float
    total_distance_km: float
    fuel_cost: float
    rental_cost: float
    total_cost: float
    stations_visited: List[str]
    users_served: List[Dict[str, Any]]

class RoutePlanSummary(BaseModel):
    route_plan: RoutePlanResponse
    vehicles: List[VehicleSummary]
    total_statistics: Dict[str, Any]
