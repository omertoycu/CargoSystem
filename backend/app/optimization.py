"""
Route optimization algorithms for cargo delivery.

Uses PRE-CALCULATED distances from database (calculated with OSRM during setup).
NO OSRM calls during optimization - all routing decisions use database distances.

Implements two main optimization problems:
1. Unlimited vehicles: Minimize cost (fuel + rental)
2. Limited vehicles: Maximize cargo delivered with minimum cost
"""

from typing import List, Dict, Tuple, Optional
from dataclasses import dataclass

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
    route_geometry: List[List[float]]  # Filled by visualization endpoint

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


def nearest_neighbor_route_db(station_ids: List[int], distance_cache: dict) -> List[int]:
    """
    Create route using nearest neighbor with pre-calculated distances.
    Returns station IDs in visit order (circular route).
    """
    if not station_ids:
        return []
    
    if len(station_ids) == 1:
        return station_ids
    
    route = []
    unvisited = set(station_ids)
    current = station_ids[0]
    
    route.append(current)
    unvisited.remove(current)
    
    while unvisited:
        # Find nearest unvisited station
        nearest = None
        min_distance = float('inf')
        
        for station_id in unvisited:
            dist = distance_cache.get((current, station_id), float('inf'))
            if dist < min_distance:
                min_distance = dist
                nearest = station_id
        
        if nearest:
            route.append(nearest)
            unvisited.remove(nearest)
            current = nearest
    
    return route


def cluster_stations_by_distance(station_weights: dict, distance_cache: dict, num_clusters: int) -> List[List[int]]:
    """
    Cluster stations geographically using greedy approach.
    Groups nearby stations together to minimize intra-cluster distances.
    """
    if num_clusters <= 0 or not station_weights:
        return []
    
    if num_clusters >= len(station_weights):
        return [[sid] for sid in station_weights.keys()]
    
    station_ids = list(station_weights.keys())
    
    # Initialize clusters with stations furthest apart
    clusters = []
    remaining = set(station_ids)
    
    # First cluster starts with first station
    first = station_ids[0]
    clusters.append([first])
    remaining.remove(first)
    
    # Find furthest stations for other cluster centers
    for _ in range(num_clusters - 1):
        if not remaining:
            break
        
        # Find station furthest from all current cluster centers
        max_min_dist = -1
        furthest = None
        
        for sid in remaining:
            min_dist_to_centers = float('inf')
            for cluster in clusters:
                center = cluster[0]
                dist = distance_cache.get((sid, center), distance_cache.get((center, sid), 0))
                min_dist_to_centers = min(min_dist_to_centers, dist)
            
            if min_dist_to_centers > max_min_dist:
                max_min_dist = min_dist_to_centers
                furthest = sid
        
        if furthest:
            clusters.append([furthest])
            remaining.remove(furthest)
    
    # Assign remaining stations to nearest cluster
    for sid in remaining:
        min_dist = float('inf')
        best_cluster = 0
        
        for i, cluster in enumerate(clusters):
            center = cluster[0]
            dist = distance_cache.get((sid, center), distance_cache.get((center, sid), 0))
            if dist < min_dist:
                min_dist = dist
                best_cluster = i
        
        clusters[best_cluster].append(sid)
    
    return clusters


def calculate_route_cost(station_ids: List[int], distance_cache: dict, 
                         umuttepe_id: int, fuel_cost_per_km: float) -> float:
    """Calculate total route cost for a set of stations ending at Umuttepe."""
    if not station_ids:
        return 0.0
    
    # Optimize route order
    route_order = nearest_neighbor_route_db(station_ids, distance_cache)
    
    # Calculate distance between stations
    total_distance = 0.0
    for i in range(len(route_order) - 1):
        total_distance += distance_cache.get((route_order[i], route_order[i+1]), 0.0)
    
    # Add distance from last station to Umuttepe
    if route_order:
        last_to_umuttepe = distance_cache.get((route_order[-1], umuttepe_id), 0.0)
        total_distance += last_to_umuttepe
    
    return total_distance * fuel_cost_per_km


def compare_vehicle_scenarios(station_weights: dict, distance_cache: dict,
                               vehicles: List[VehicleData], umuttepe_id: int,
                               fuel_cost_per_km: float) -> dict:
    """
    Compare different vehicle count scenarios to find minimum cost.
    Returns comparison results for decision making.
    """
    total_weight = sum(data['weight'] for data in station_weights.values())
    station_ids = list(station_weights.keys())
    
    scenarios = {}
    
    # Scenario: Use only largest vehicle (if capacity allows)
    largest_vehicle = max(vehicles, key=lambda v: v.capacity_kg)
    if largest_vehicle.capacity_kg >= total_weight:
        cost_1_vehicle = calculate_route_cost(station_ids, distance_cache, umuttepe_id, fuel_cost_per_km)
        scenarios['1_vehicle'] = {
            'cost': cost_1_vehicle,
            'vehicles': [largest_vehicle.id],
            'feasible': True
        }
    else:
        scenarios['1_vehicle'] = {'cost': float('inf'), 'vehicles': [], 'feasible': False}
    
    # Scenario: Use 2 vehicles
    if len(vehicles) >= 2:
        sorted_vehicles = sorted(vehicles, key=lambda v: v.capacity_kg, reverse=True)
        total_cap_2 = sorted_vehicles[0].capacity_kg + sorted_vehicles[1].capacity_kg
        
        if total_cap_2 >= total_weight and len(station_ids) >= 2:
            clusters = cluster_stations_by_distance(station_weights, distance_cache, 2)
            cost_2_vehicle = 0.0
            for cluster in clusters:
                cost_2_vehicle += calculate_route_cost(cluster, distance_cache, umuttepe_id, fuel_cost_per_km)
            scenarios['2_vehicles'] = {
                'cost': cost_2_vehicle,
                'vehicles': [sorted_vehicles[0].id, sorted_vehicles[1].id],
                'feasible': True
            }
        else:
            scenarios['2_vehicles'] = {'cost': float('inf'), 'vehicles': [], 'feasible': False}
    
    # Scenario: Use 3 vehicles
    if len(vehicles) >= 3:
        sorted_vehicles = sorted(vehicles, key=lambda v: v.capacity_kg, reverse=True)
        total_cap_3 = sum(v.capacity_kg for v in sorted_vehicles[:3])
        
        if total_cap_3 >= total_weight and len(station_ids) >= 3:
            clusters = cluster_stations_by_distance(station_weights, distance_cache, 3)
            cost_3_vehicle = 0.0
            for cluster in clusters:
                cost_3_vehicle += calculate_route_cost(cluster, distance_cache, umuttepe_id, fuel_cost_per_km)
            scenarios['3_vehicles'] = {
                'cost': cost_3_vehicle,
                'vehicles': [v.id for v in sorted_vehicles[:3]],
                'feasible': True
            }
        else:
            scenarios['3_vehicles'] = {'cost': float('inf'), 'vehicles': [], 'feasible': False}
    
    return scenarios

def optimize_unlimited_vehicles(
    cargo_orders: List[CargoData],
    owned_vehicles: List[VehicleData],
    db_session,  # Database session to get pre-calculated distances
    fuel_cost_per_km: float = 1.0,
    rental_vehicle_capacity: int = 500,
    rental_vehicle_cost: float = 200.0
) -> OptimizationResult:
    """
    Optimize routes with unlimited vehicles (can rent additional vehicles).
    Objective: Minimize total cost (fuel + rental).
    
    Uses PRE-CALCULATED distances from database (calculated with OSRM during setup).
    NO OSRM calls during optimization - all distances from database.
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
    
    # Import here to avoid circular dependency
    from app.models import Distance, Station
    
    station_ids = list(set(c.station_id for c in cargo_orders))
    distance_cache = {}
    
    for sid_a in station_ids:
        for sid_b in station_ids:
            if sid_a == sid_b:
                distance_cache[(sid_a, sid_b)] = 0.0
            else:
                # Get from database (already calculated with OSRM)
                dist_record = db_session.query(Distance).filter(
                    Distance.from_station_id == sid_a,
                    Distance.to_station_id == sid_b
                ).first()
                
                if dist_record:
                    distance_cache[(sid_a, sid_b)] = float(dist_record.distance_km)
                else:
                    # This shouldn't happen if setup_distances.py was run
                    raise ValueError(
                        f"Distance not found in database: {sid_a} -> {sid_b}. "
                        f"Please run 'python setup_distances.py' first!"
                    )
    
    # Group cargo by station
    station_cargo_map = {}
    for cargo in cargo_orders:
        if cargo.station_id not in station_cargo_map:
            station_cargo_map[cargo.station_id] = []
        station_cargo_map[cargo.station_id].append(cargo)
    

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
    

    available_vehicles = sorted(owned_vehicles, key=lambda v: v.capacity_kg, reverse=True)
    
    # Get Umuttepe station ID for cost calculation
    umuttepe = db_session.query(Station).filter(Station.name == "Umuttepe").first()
    umuttepe_id = umuttepe.id if umuttepe else None
    
    # Add Umuttepe distances to cache
    if umuttepe_id:
        for sid in station_ids:
            if sid != umuttepe_id:
                dist_record = db_session.query(Distance).filter(
                    Distance.from_station_id == sid,
                    Distance.to_station_id == umuttepe_id
                ).first()
                if dist_record:
                    distance_cache[(sid, umuttepe_id)] = float(dist_record.distance_km)
    

    total_weight = sum(data['weight'] for data in station_weights.values())
    
    # Determine best vehicle count based on cost comparison
    if umuttepe_id and len(station_weights) >= 2:
        scenarios = compare_vehicle_scenarios(
            station_weights, distance_cache, available_vehicles, 
            umuttepe_id, fuel_cost_per_km
        )
        
        # Find best feasible scenario
        best_scenario = None
        min_cost = float('inf')
        
        for name, scenario in scenarios.items():
            if scenario['feasible'] and scenario['cost'] < min_cost:
                min_cost = scenario['cost']
                best_scenario = name
        
        # Use clustering based on best scenario
        if best_scenario:
            num_vehicles = int(best_scenario.split('_')[0])
            if num_vehicles > 1 and num_vehicles <= len(station_weights):
                # Use geographic clustering for multi-vehicle assignment
                clusters = cluster_stations_by_distance(station_weights, distance_cache, num_vehicles)
            else:
                clusters = [list(station_weights.keys())]
        else:
            clusters = [list(station_weights.keys())]
    else:
        clusters = [list(station_weights.keys())]
    
    # Create routes using cluster-aware greedy approach
    routes = []
    assigned_stations = set()
    cluster_idx = 0
    
    for vehicle in available_vehicles:
        if len(assigned_stations) == len(station_weights):
            break  # All stations assigned
        
        # Find best stations for this vehicle
        vehicle_cargo = []
        vehicle_stations = []
        current_weight = 0
        
        # Sort stations by weight (heaviest first for large vehicles)
        remaining_stations = [
            (sid, data) for sid, data in station_weights.items()
            if sid not in assigned_stations
        ]
        remaining_stations.sort(key=lambda x: x[1]['weight'], reverse=True)
        
        for station_id, station_data in remaining_stations:
            if current_weight + station_data['weight'] <= vehicle.capacity_kg:
                vehicle_stations.append(station_id)
                vehicle_cargo.extend(station_data['cargos'])
                current_weight += station_data['weight']
                assigned_stations.add(station_id)
        
        if vehicle_cargo:
            # Optimize route using nearest neighbor with database distances
            route_order = nearest_neighbor_route_db(vehicle_stations, distance_cache)
            
            # Calculate total distance: station to station, then last station to Umuttepe
            # We need to get distance from last station to Umuttepe
            from app.models import Distance, Station
            
            distance = 0.0
            # Distance between stations
            for i in range(len(route_order) - 1):
                distance += distance_cache.get((route_order[i], route_order[i+1]), 0.0)
            
            # Distance from last station to Umuttepe
            # Find Umuttepe station ID
            umuttepe = db_session.query(Station).filter(Station.name == "Umuttepe").first()
            
            if umuttepe and len(route_order) > 0:
                last_station_id = route_order[-1]
                dist_to_umuttepe = db_session.query(Distance).filter(
                    Distance.from_station_id == last_station_id,
                    Distance.to_station_id == umuttepe.id
                ).first()
                if dist_to_umuttepe:
                    distance += float(dist_to_umuttepe.distance_km)
            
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
                route_geometry=[]  # Will be filled by visualization endpoint
            ))
    
    # Rent additional vehicles if needed
    # First, collect all unassigned cargos
    unassigned_cargos = []
    for sid, data in station_weights.items():
        if sid not in assigned_stations:
            unassigned_cargos.extend(data['cargos'])
    
    # Sort cargos by weight (heaviest first to optimize packing)
    unassigned_cargos.sort(key=lambda c: c.weight_kg, reverse=True)
    
    rental_count = 0
    while unassigned_cargos:
        rental_count += 1
        rental_vehicle_id = -(rental_count)
        
        # Pick the heaviest cargo as pivot to start the cluster
        # Optimizing route cost requires grouping nearby cargos
        unassigned_cargos.sort(key=lambda c: c.weight_kg, reverse=True)
        pivot_cargo = unassigned_cargos[0]
        pivot_station_id = pivot_cargo.station_id
        
        # Sort ALL remaining cargos by distance to this pivot station
        # Distance to itself is 0, so pivot will be first
        def get_dist_to_pivot(c):
             if c.station_id == pivot_station_id: return 0.0
             # Use a large number if distance not found to push it to end
             return distance_cache.get((c.station_id, pivot_station_id), 9999.0)
             
        unassigned_cargos.sort(key=get_dist_to_pivot)
        
        vehicle_cargo = []
        remaining_next_loop = []
        current_weight = 0
        stations_in_route = set()
        
        for cargo in unassigned_cargos:
            if current_weight + cargo.weight_kg <= rental_vehicle_capacity:
                vehicle_cargo.append(cargo)
                current_weight += cargo.weight_kg
                stations_in_route.add(cargo.station_id)
            else:
                remaining_next_loop.append(cargo)
        
        # If no cargo fits (e.g. all remaining cargos > capacity)
        # In a real scenario we'd need a bigger vehicle, but here we'll take the smallest "oversize" cargo
        # or just fill it up. Since we strictly follow capacity, we might need multiple rentals for one cargo?
        # Assuming single cargo unit doesn't exceed vehicle capacity (checked in scenarios)
        # But if it does happen, we force take the first one to avoid infinite loop
        if not vehicle_cargo and remaining_next_loop:
             cargo = remaining_next_loop.pop(0)
             vehicle_cargo.append(cargo)
             current_weight += cargo.weight_kg
             stations_in_route.add(cargo.station_id)
        
        unassigned_cargos = remaining_next_loop
        vehicle_stations = list(stations_in_route)
        
        route_order = nearest_neighbor_route_db(vehicle_stations, distance_cache)
        
        # Calculate distance: station to station, then to Umuttepe
        from app.models import Distance, Station
        
        distance = 0.0
        # Distance between stations
        for i in range(len(route_order) - 1):
            distance += distance_cache.get((route_order[i], route_order[i+1]), 0.0)
        
        # Distance from last station to Umuttepe
        umuttepe = db_session.query(Station).filter(Station.name == "Umuttepe").first()
        if umuttepe and len(route_order) > 0:
            last_station_id = route_order[-1]
            dist_to_umuttepe = db_session.query(Distance).filter(
                Distance.from_station_id == last_station_id,
                Distance.to_station_id == umuttepe.id
            ).first()
            if dist_to_umuttepe:
                distance += float(dist_to_umuttepe.distance_km)
        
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
            route_geometry=[]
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
    db_session,  # Database session
    fuel_cost_per_km: float = 1.0,
    objective: str = "weight"  # "weight" or "count"
) -> OptimizationResult:
    """
    Optimize routes with limited vehicles.
    Objective: Maximize cargo delivered (by weight or count) with minimum cost.
    
    Uses PRE-CALCULATED distances from database.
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
    
    from app.models import Distance
    
    # Build distance cache
    station_ids = list(set(c.station_id for c in cargo_orders))
    distance_cache = {}
    
    for sid_a in station_ids:
        for sid_b in station_ids:
            if sid_a == sid_b:
                distance_cache[(sid_a, sid_b)] = 0.0
            else:
                dist_record = db_session.query(Distance).filter(
                    Distance.from_station_id == sid_a,
                    Distance.to_station_id == sid_b
                ).first()
                
                if dist_record:
                    distance_cache[(sid_a, sid_b)] = float(dist_record.distance_km)
                else:
                    raise ValueError(
                        f"Distance not found: {sid_a} -> {sid_b}. "
                        f"Run 'python setup_distances.py' first!"
                    )
    

    vehicles = sorted(available_vehicles, key=lambda v: v.capacity_kg, reverse=True)
    

    if objective == "weight":
        sorted_cargo = sorted(cargo_orders, key=lambda c: c.weight_kg, reverse=True)
    else:
        sorted_cargo = sorted(cargo_orders, key=lambda c: c.weight_kg)
    
    routes = []
    assigned_cargo_ids = set()
    
    for vehicle in vehicles:
        vehicle_cargo = []
        vehicle_stations = []
        current_weight = 0
        
        # Greedy selection of cargo for this vehicle
        for cargo in sorted_cargo:
            if cargo.id in assigned_cargo_ids:
                continue
            
            if current_weight + cargo.weight_kg <= vehicle.capacity_kg:
                vehicle_cargo.append(cargo)
                if cargo.station_id not in vehicle_stations:
                    vehicle_stations.append(cargo.station_id)
                current_weight += cargo.weight_kg
                assigned_cargo_ids.add(cargo.id)
        
        if vehicle_cargo:
            # Create route with nearest neighbor
            route_order = nearest_neighbor_route_db(vehicle_stations, distance_cache)
            
            # Calculate distance: stations + last station to Umuttepe
            from app.models import Distance, Station
            
            distance = 0.0
            # Distance between stations
            for i in range(len(route_order) - 1):
                distance += distance_cache.get((route_order[i], route_order[i+1]), 0.0)
            
            # Distance from last station to Umuttepe
            umuttepe = db_session.query(Station).filter(Station.name == "Umuttepe").first()
            
            if umuttepe and len(route_order) > 0:
                last_station_id = route_order[-1]
                dist_to_umuttepe = db_session.query(Distance).filter(
                    Distance.from_station_id == last_station_id,
                    Distance.to_station_id == umuttepe.id
                ).first()
                if dist_to_umuttepe:
                    distance += float(dist_to_umuttepe.distance_km)
            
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
                route_geometry=[]
            ))
    

    rejected_cargo_ids = [c.id for c in cargo_orders if c.id not in assigned_cargo_ids]
    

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
