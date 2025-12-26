"""
Route optimization algorithms for cargo delivery using OSRM for real road routing.

Implements two main optimization problems:
1. Unlimited vehicles: Minimize cost (fuel + rental)
2. Limited vehicles: Maximize cargo delivered with minimum cost
"""

from typing import List, Dict, Tuple, Optional
from dataclasses import dataclass
from app.osrm_router import OSRMRouter

# Initialize OSRM router
osrm = OSRMRouter()

@dataclass
class CargoData:
    """Cargo order data for optimization."""
    id: int
    station_id: int
    station_name: str
    weight_kg: float
    cargo_count: int
    latitude: float
    longitude: float

@dataclass
class VehicleData:
    """Vehicle data for optimization."""
    id: int
    name: str
    capacity_kg: int
    fuel_consumption_per_km: float
    rental_cost: float
    is_owned: bool

@dataclass
class RouteResult:
    """Result of route optimization for a single vehicle."""
    vehicle_id: int
    station_ids: List[int]
    cargo_ids: List[int]
    total_distance_km: float
    total_weight_kg: float
    total_cargo_count: int
    fuel_cost: float
    rental_cost: float
    total_cost: float
    route_geometry: List[List[float]]  # OSRM route coordinates

@dataclass
class OptimizationResult:
    """Complete optimization result."""
    routes: List[RouteResult]
    total_cost: float
    total_distance_km: float
    total_fuel_cost: float
    total_rental_cost: float
    vehicles_used: int
    total_cargo_weight: float
    total_cargo_count: int
    rejected_cargo_ids: List[int]


def calculate_route_distance_osrm(
    stations: List[Tuple[float, float, int]],  # (lat, lon, station_id)
    start_from_first_station: bool = True
) -> Tuple[float, List[List[float]]]:
    """
    Calculate total distance using OSRM real road routing.
    Vehicles start from first station and return there after visiting all stations.
    
    Returns:
        (total_distance_km, route_geometry)
    """
    if not stations:
        return 0.0, []
    
    # Extract coordinates
    coords = [(lat, lon) for lat, lon, _ in stations]
    
    if len(coords) == 1:
        # Single station: no route needed
        return 0.0, [[coords[0][1], coords[0][0]]]
    
    # Start from first station, visit all others, return to first
    waypoints = coords[1:] if len(coords) > 1 else []
    
    route_data = osrm.get_route(
        start=coords[0],
        end=coords[0],  # Return to starting station
        waypoints=waypoints
    )
    
    return route_data['distance_km'], route_data['geometry']


def nearest_neighbor_route_osrm(
    cargo_list: List[CargoData],
    start_station_id: Optional[int] = None
) -> Tuple[List[int], float, List[List[float]]]:
    """
    Create a route using nearest neighbor heuristic with OSRM distances.
    
    Args:
        cargo_list: List of cargo to deliver
        start_station_id: Starting station (first cargo's station if None)
    
    Returns:
        (station_ids_in_order, total_distance_km, route_geometry)
    """
    if not cargo_list:
        return [], 0.0, []
    
    # Group cargo by station
    stations_map = {}
    for cargo in cargo_list:
        if cargo.station_id not in stations_map:
            stations_map[cargo.station_id] = {
                'lat': cargo.latitude,
                'lon': cargo.longitude,
                'id': cargo.station_id
            }
    
    if not stations_map:
        return [], 0.0, []
    
    # Get all station coordinates for distance matrix
    station_ids = list(stations_map.keys())
    locations = [(stations_map[sid]['lat'], stations_map[sid]['lon']) for sid in station_ids]
    
    # Get distance matrix from OSRM
    matrix_data = osrm.get_distance_matrix(locations)
    distances = matrix_data['distances']
    
    # Nearest neighbor algorithm
    route = []
    unvisited = set(range(len(station_ids)))
    
    # Start from specified station or first one
    if start_station_id and start_station_id in station_ids:
        current_idx = station_ids.index(start_station_id)
    else:
        current_idx = 0
    
    route.append(station_ids[current_idx])
    unvisited.remove(current_idx)
    total_distance = 0.0
    
    while unvisited:
        # Find nearest unvisited station
        nearest_idx = None
        min_distance = float('inf')
        
        for idx in unvisited:
            dist = distances[current_idx][idx]
            if dist < min_distance:
                min_distance = dist
                nearest_idx = idx
        
        if nearest_idx is not None:
            route.append(station_ids[nearest_idx])
            total_distance += min_distance
            unvisited.remove(nearest_idx)
            current_idx = nearest_idx
    
    # Return to start
    if len(route) > 1:
        total_distance += distances[current_idx][station_ids.index(route[0])]
    
    # Get full route geometry
    station_coords = [(stations_map[sid]['lat'], stations_map[sid]['lon'], sid) for sid in route]
    _, geometry = calculate_route_distance_osrm(station_coords, start_from_first_station=True)
    
    return route, total_distance, geometry


def optimize_unlimited_vehicles(
    cargo_orders: List[CargoData],
    owned_vehicles: List[VehicleData],
    fuel_cost_per_km: float = 1.0,
    rental_vehicle_capacity: int = 500,
    rental_vehicle_cost: float = 200.0
) -> OptimizationResult:
    """
    Optimize routes with unlimited vehicles (can rent additional vehicles).
    Objective: Minimize total cost (fuel + rental).
    Vehicles start from their first assigned station.
    """
    if not cargo_orders:
        return OptimizationResult(
            routes=[],
            total_cost=0,
            total_distance_km=0,
            total_fuel_cost=0,
            total_rental_cost=0,
            vehicles_used=0,
            total_cargo_weight=0,
            total_cargo_count=0,
            rejected_cargo_ids=[]
        )
    
    # Group cargo by station
    station_cargo_map = {}
    for cargo in cargo_orders:
        if cargo.station_id not in station_cargo_map:
            station_cargo_map[cargo.station_id] = []
        station_cargo_map[cargo.station_id].append(cargo)
    
    # Calculate total weight per station
    station_weights = {}
    for station_id, cargos in station_cargo_map.items():
        total_weight = sum(c.weight_kg for c in cargos)
        station_weights[station_id] = {
            'weight': total_weight,
            'cargo_count': len(cargos),
            'cargos': cargos,
            'lat': cargos[0].latitude,
            'lon': cargos[0].longitude
        }
    
    # Sort owned vehicles by capacity (largest first)
    available_vehicles = sorted(owned_vehicles, key=lambda v: v.capacity_kg, reverse=True)
    
    # Create routes using greedy approach
    routes = []
    assigned_stations = set()
    
    for vehicle in available_vehicles:
        if len(assigned_stations) == len(station_weights):
            break  # All stations assigned
        
        # Find best stations for this vehicle
        vehicle_cargo = []
        current_weight = 0
        
        # Sort stations by weight (heaviest first for large vehicles)
        remaining_stations = [
            (sid, data) for sid, data in station_weights.items()
            if sid not in assigned_stations
        ]
        remaining_stations.sort(key=lambda x: x[1]['weight'], reverse=True)
        
        for station_id, station_data in remaining_stations:
            if current_weight + station_data['weight'] <= vehicle.capacity_kg:
                vehicle_cargo.extend(station_data['cargos'])
                current_weight += station_data['weight']
                assigned_stations.add(station_id)
        
        if vehicle_cargo:
            # Optimize route with OSRM
            route_order, distance, geometry = nearest_neighbor_route_osrm(vehicle_cargo)
            
            fuel_cost = distance * fuel_cost_per_km
            rental_cost = 0 if vehicle.is_owned else vehicle.rental_cost
            
            routes.append(RouteResult(
                vehicle_id=vehicle.id,
                station_ids=route_order,
                cargo_ids=[c.id for c in vehicle_cargo],
                total_distance_km=distance,
                total_weight_kg=current_weight,
                total_cargo_count=len(vehicle_cargo),
                fuel_cost=fuel_cost,
                rental_cost=rental_cost,
                total_cost=fuel_cost + rental_cost,
                route_geometry=geometry
            ))
    
    # Rent additional vehicles if needed
    rental_count = 0
    while len(assigned_stations) < len(station_weights):
        rental_count += 1
        rental_vehicle_id = -(rental_count)  # Negative ID for rental vehicles
        
        vehicle_cargo = []
        current_weight = 0
        
        remaining_stations = [
            (sid, data) for sid, data in station_weights.items()
            if sid not in assigned_stations
        ]
        remaining_stations.sort(key=lambda x: x[1]['weight'], reverse=True)
        
        for station_id, station_data in remaining_stations:
            if current_weight + station_data['weight'] <= rental_vehicle_capacity:
                vehicle_cargo.extend(station_data['cargos'])
                current_weight += station_data['weight']
                assigned_stations.add(station_id)
        
        if not vehicle_cargo:
            # Station weight exceeds rental capacity, take it anyway
            station_id, station_data = remaining_stations[0]
            vehicle_cargo.extend(station_data['cargos'])
            current_weight = station_data['weight']
            assigned_stations.add(station_id)
        
        route_order, distance, geometry = nearest_neighbor_route_osrm(vehicle_cargo)
        fuel_cost = distance * fuel_cost_per_km
        
        routes.append(RouteResult(
            vehicle_id=rental_vehicle_id,
            station_ids=route_order,
            cargo_ids=[c.id for c in vehicle_cargo],
            total_distance_km=distance,
            total_weight_kg=current_weight,
            total_cargo_count=len(vehicle_cargo),
            fuel_cost=fuel_cost,
            rental_cost=rental_vehicle_cost,
            total_cost=fuel_cost + rental_vehicle_cost,
            route_geometry=geometry
        ))
    
    # Calculate totals
    total_cost = sum(r.total_cost for r in routes)
    total_distance = sum(r.total_distance_km for r in routes)
    total_fuel_cost = sum(r.fuel_cost for r in routes)
    total_rental_cost = sum(r.rental_cost for r in routes)
    total_weight = sum(r.total_weight_kg for r in routes)
    total_cargo_count = sum(r.total_cargo_count for r in routes)
    
    return OptimizationResult(
        routes=routes,
        total_cost=total_cost,
        total_distance_km=total_distance,
        total_fuel_cost=total_fuel_cost,
        total_rental_cost=total_rental_cost,
        vehicles_used=len(routes),
        total_cargo_weight=total_weight,
        total_cargo_count=total_cargo_count,
        rejected_cargo_ids=[]
    )


def optimize_limited_vehicles(
    cargo_orders: List[CargoData],
    available_vehicles: List[VehicleData],
    fuel_cost_per_km: float = 1.0,
    objective: str = "weight"  # "weight" or "count"
) -> OptimizationResult:
    """
    Optimize routes with limited vehicles.
    Objective: Maximize cargo delivered (by weight or count) with minimum cost.
    Vehicles start from their first assigned station.
    """
    if not cargo_orders or not available_vehicles:
        return OptimizationResult(
            routes=[],
            total_cost=0,
            total_distance_km=0,
            total_fuel_cost=0,
            total_rental_cost=0,
            vehicles_used=0,
            total_cargo_weight=0,
            total_cargo_count=0,
            rejected_cargo_ids=[]
        )
    
    # Sort vehicles by capacity (largest first)
    vehicles = sorted(available_vehicles, key=lambda v: v.capacity_kg, reverse=True)
    
    # Sort cargo by priority
    if objective == "weight":
        sorted_cargo = sorted(cargo_orders, key=lambda c: c.weight_kg, reverse=True)
    else:
        sorted_cargo = sorted(cargo_orders, key=lambda c: c.weight_kg)
    
    routes = []
    assigned_cargo_ids = set()
    
    for vehicle in vehicles:
        vehicle_cargo = []
        current_weight = 0
        
        # Greedy selection of cargo for this vehicle
        for cargo in sorted_cargo:
            if cargo.id in assigned_cargo_ids:
                continue
            
            if current_weight + cargo.weight_kg <= vehicle.capacity_kg:
                vehicle_cargo.append(cargo)
                current_weight += cargo.weight_kg
                assigned_cargo_ids.add(cargo.id)
        
        if vehicle_cargo:
            # Create route with OSRM
            route_order, distance, geometry = nearest_neighbor_route_osrm(vehicle_cargo)
            
            fuel_cost = distance * fuel_cost_per_km
            rental_cost = 0 if vehicle.is_owned else vehicle.rental_cost
            
            routes.append(RouteResult(
                vehicle_id=vehicle.id,
                station_ids=route_order,
                cargo_ids=[c.id for c in vehicle_cargo],
                total_distance_km=distance,
                total_weight_kg=current_weight,
                total_cargo_count=len(vehicle_cargo),
                fuel_cost=fuel_cost,
                rental_cost=rental_cost,
                total_cost=fuel_cost + rental_cost,
                route_geometry=geometry
            ))
    
    # Determine rejected cargo
    rejected_cargo_ids = [c.id for c in cargo_orders if c.id not in assigned_cargo_ids]
    
    # Calculate totals
    total_cost = sum(r.total_cost for r in routes)
    total_distance = sum(r.total_distance_km for r in routes)
    total_fuel_cost = sum(r.fuel_cost for r in routes)
    total_rental_cost = sum(r.rental_cost for r in routes)
    total_weight = sum(r.total_weight_kg for r in routes)
    total_cargo_count = sum(r.total_cargo_count for r in routes)
    
    return OptimizationResult(
        routes=routes,
        total_cost=total_cost,
        total_distance_km=total_distance,
        total_fuel_cost=total_fuel_cost,
        total_rental_cost=total_rental_cost,
        vehicles_used=len(routes),
        total_cargo_weight=total_weight,
        total_cargo_count=total_cargo_count,
        rejected_cargo_ids=rejected_cargo_ids
    )
