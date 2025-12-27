"""
Distance Matrix Setup Script

This script pre-calculates all station-to-station distances using OSRM.
Run this once during initial setup or when new stations are added.

Usage:
    python setup_distances.py
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.osrm_router import OSRMRouter
from app.database import SessionLocal
from app.models import Station, Distance

def setup_distance_matrix():
    """Pre-calculate all distances using OSRM and store in database"""
    db = SessionLocal()
    osrm = OSRMRouter()
    
    try:
        # Get all active stations
        stations = db.query(Station).filter(Station.is_active == True).all()
        
        if len(stations) == 0:
            print("ERROR: No active stations found!")
            return
        
        print(f"Found {len(stations)} active stations")
        print(f"Calculating {len(stations) * (len(stations) - 1)} distances using OSRM...")
        print("=" * 60)
        

        deleted = db.query(Distance).delete()
        db.commit()
        print(f"Cleared {deleted} old distance records\n")
        

        total_calculated = 0
        
        for i, station_a in enumerate(stations):
            for j, station_b in enumerate(stations):
                if station_a.id == station_b.id:
                    # Same station - distance is 0
                    db.add(Distance(
                        from_station_id=station_a.id,
                        to_station_id=station_b.id,
                        distance_km=0.0
                    ))
                    continue
                
                # Use OSRM to get REAL ROAD distance
                try:
                    route = osrm.get_route(
                        start=(float(station_a.latitude), float(station_a.longitude)),
                        end=(float(station_b.latitude), float(station_b.longitude))
                    )
                    
                    distance_km = route['distance_km']
                    

                    db.add(Distance(
                        from_station_id=station_a.id,
                        to_station_id=station_b.id,
                        distance_km=distance_km
                    ))
                    
                    total_calculated += 1
                    
                    print(f"  [{total_calculated:3d}] {station_a.name:15s} -> {station_b.name:15s}: {distance_km:6.2f} km")
                    
                except Exception as e:
                    print(f"  ERROR calculating {station_a.name} -> {station_b.name}: {e}")
                    # Use fallback Haversine if OSRM fails
                    from math import radians, sin, cos, sqrt, atan2
                    
                    R = 6371  # Earth radius in km
                    lat1, lon1 = radians(float(station_a.latitude)), radians(float(station_a.longitude))
                    lat2, lon2 = radians(float(station_b.latitude)), radians(float(station_b.longitude))
                    
                    dlat = lat2 - lat1
                    dlon = lon2 - lon1
                    
                    a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
                    c = 2 * atan2(sqrt(a), sqrt(1-a))
                    distance_km = R * c * 1.3  # 1.3 factor for road distance approximation
                    
                    db.add(Distance(
                        from_station_id=station_a.id,
                        to_station_id=station_b.id,
                        distance_km=distance_km
                    ))
                    
                    print(f"  WARNING [{total_calculated:3d}] {station_a.name:15s} -> {station_b.name:15s}: {distance_km:6.2f} km (fallback)")
        

        db.commit()
        
        print("\n" + "=" * 60)
        print(f"SUCCESS: Distance matrix setup complete!")
        print(f"Total distances calculated: {total_calculated}")
        print(f"Stored in database table: distances")
        
        # Show some statistics
        print("\nDistance Statistics:")
        from sqlalchemy import func
        
        max_dist = db.query(func.max(Distance.distance_km)).filter(Distance.distance_km > 0).scalar()
        min_dist = db.query(func.min(Distance.distance_km)).filter(Distance.distance_km > 0).scalar()
        avg_dist = db.query(func.avg(Distance.distance_km)).filter(Distance.distance_km > 0).scalar()
        
        print(f"  Maximum distance: {max_dist:.2f} km")
        print(f"  Minimum distance: {min_dist:.2f} km")
        print(f"  Average distance: {avg_dist:.2f} km")
        
    except Exception as e:
        print(f"\nERROR: {e}")
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    print("Starting Distance Matrix Setup")
    print("=" * 60)
    setup_distance_matrix()
    print("\nDone! You can now run optimizations using these pre-calculated distances.")
