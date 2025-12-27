from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Enum, ForeignKey, Text, JSON, Date, DECIMAL
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum

class UserRole(str, enum.Enum):
    ADMIN = "admin"
    USER = "user"

class CargoStatus(str, enum.Enum):
    PENDING = "pending"
    ASSIGNED = "assigned"
    DELIVERED = "delivered"
    REJECTED = "rejected"

class OptimizationType(str, enum.Enum):
    UNLIMITED = "unlimited"
    LIMITED = "limited"

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, nullable=False, index=True)
    email = Column(String(150), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(200))
    role = Column(String(20), nullable=False, default="user")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    # Relationships
    cargo_orders = relationship("CargoOrder", back_populates="user", cascade="all, delete-orphan")
    route_plans = relationship("RoutePlan", back_populates="created_by_user")

class Station(Base):
    __tablename__ = "stations"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    latitude = Column(DECIMAL(10, 8), nullable=False)
    longitude = Column(DECIMAL(11, 8), nullable=False)
    is_active = Column(Boolean, default=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    # Relationships
    cargo_orders = relationship("CargoOrder", back_populates="station")
    distances_from = relationship("Distance", foreign_keys="Distance.from_station_id", back_populates="from_station")
    distances_to = relationship("Distance", foreign_keys="Distance.to_station_id", back_populates="to_station")

class Vehicle(Base):
    __tablename__ = "vehicles"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    capacity_kg = Column(Integer, nullable=False)
    fuel_consumption_per_km = Column(DECIMAL(5, 2), default=0.5)
    rental_cost = Column(DECIMAL(10, 2), default=0)
    is_owned = Column(Boolean, default=True, index=True)
    is_available = Column(Boolean, default=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    # Relationships
    vehicle_routes = relationship("VehicleRoute", back_populates="vehicle")

class CargoOrder(Base):
    __tablename__ = "cargo_orders"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    station_id = Column(Integer, ForeignKey("stations.id", ondelete="RESTRICT"), nullable=False, index=True)
    weight_kg = Column(DECIMAL(10, 2), nullable=False)
    cargo_count = Column(Integer, default=1)
    status = Column(String(20), default="pending", index=True)
    delivery_date = Column(Date, index=True)
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    # Relationships
    user = relationship("User", back_populates="cargo_orders")
    station = relationship("Station", back_populates="cargo_orders")
    cargo_assignment = relationship("CargoAssignment", back_populates="cargo_order", uselist=False)

class RoutePlan(Base):
    __tablename__ = "route_plans"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200))
    scenario_name = Column(String(100), index=True)
    total_cost = Column(DECIMAL(10, 2))
    total_distance_km = Column(DECIMAL(10, 2))
    total_fuel_cost = Column(DECIMAL(10, 2))
    total_rental_cost = Column(DECIMAL(10, 2))
    vehicles_used = Column(Integer)
    total_cargo_weight = Column(DECIMAL(10, 2))
    total_cargo_count = Column(Integer)
    optimization_type = Column(String(20), nullable=False, index=True)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    
    # Relationships
    created_by_user = relationship("User", back_populates="route_plans")
    vehicle_routes = relationship("VehicleRoute", back_populates="route_plan", cascade="all, delete-orphan")

class VehicleRoute(Base):
    __tablename__ = "vehicle_routes"
    
    id = Column(Integer, primary_key=True, index=True)
    route_plan_id = Column(Integer, ForeignKey("route_plans.id", ondelete="CASCADE"), nullable=False, index=True)
    vehicle_id = Column(Integer, ForeignKey("vehicles.id", ondelete="RESTRICT"), nullable=False, index=True)
    route_order = Column(JSON)  # Array of station IDs
    route_coordinates = Column(JSON)  # Array of lat/lng coordinates
    total_distance_km = Column(DECIMAL(10, 2))
    total_weight_kg = Column(DECIMAL(10, 2))
    total_cargo_count = Column(Integer)
    fuel_cost = Column(DECIMAL(10, 2))
    rental_cost = Column(DECIMAL(10, 2))
    total_cost = Column(DECIMAL(10, 2))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    route_plan = relationship("RoutePlan", back_populates="vehicle_routes")
    vehicle = relationship("Vehicle", back_populates="vehicle_routes")
    cargo_assignments = relationship("CargoAssignment", back_populates="vehicle_route", cascade="all, delete-orphan")

class CargoAssignment(Base):
    __tablename__ = "cargo_assignments"
    
    id = Column(Integer, primary_key=True, index=True)
    vehicle_route_id = Column(Integer, ForeignKey("vehicle_routes.id", ondelete="CASCADE"), nullable=False, index=True)
    cargo_order_id = Column(Integer, ForeignKey("cargo_orders.id", ondelete="CASCADE"), nullable=False, unique=True)
    assigned_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    vehicle_route = relationship("VehicleRoute", back_populates="cargo_assignments")
    cargo_order = relationship("CargoOrder", back_populates="cargo_assignment")

class Scenario(Base):
    __tablename__ = "scenarios"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(Text)
    scenario_data = Column(JSON)  # District cargo data
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class Distance(Base):
    __tablename__ = "distances"
    
    id = Column(Integer, primary_key=True, index=True)
    from_station_id = Column(Integer, ForeignKey("stations.id", ondelete="CASCADE"), nullable=False, index=True)
    to_station_id = Column(Integer, ForeignKey("stations.id", ondelete="CASCADE"), nullable=False, index=True)
    distance_km = Column(DECIMAL(10, 2), nullable=False)
    route_coordinates = Column(JSON)  # Path coordinates for drawing
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    from_station = relationship("Station", foreign_keys=[from_station_id], back_populates="distances_from")
    to_station = relationship("Station", foreign_keys=[to_station_id], back_populates="distances_to")


class SystemParameter(Base):
    """System configuration parameters for optimization."""
    __tablename__ = "system_parameters"
    
    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(100), unique=True, nullable=False, index=True)
    value = Column(String(255), nullable=False)
    description = Column(String(500))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
