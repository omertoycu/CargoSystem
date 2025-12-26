# Test OSRM integration
from app.osrm_router import OSRMRouter

router = OSRMRouter()

# Test: Kocaeli Üniversitesi -> Gebze -> Darıca -> Kocaeli Üniversitesi
kocaeli_uni = (40.7654, 29.9404)
gebze = (40.8000, 29.4333)
darica = (40.7667, 29.3833)

print("Testing OSRM routing...")
print("=" * 50)

# Single route
route = router.get_route(
    start=gebze,
    end=gebze,
    waypoints=[darica]
)

print(f"\nRoute: Gebze -> Darıca -> Gebze")
print(f"Distance: {route['distance_km']:.2f} km")
print(f"Duration: {route['duration_min']:.2f} minutes")
print(f"Geometry points: {len(route['geometry'])}")

# Distance matrix
locations = [kocaeli_uni, gebze, darica]
matrix = router.get_distance_matrix(locations)

print(f"\nDistance Matrix:")
print(f"Locations: Kocaeli Uni, Gebze, Darıca")
for i, row in enumerate(matrix['distances']):
    print(f"From {i}: {[f'{d:.2f}' for d in row]} km")

print("\n✅ OSRM integration working!")
