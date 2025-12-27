# OSRM (Open Source Routing Machine) ile gerçek yol mesafesi hesaplama
import requests
from typing import List, Tuple, Optional
import time

class OSRMRouter:
    """OSRM API kullanarak gerçek yol mesafesi ve rotası hesaplayan sınıf"""
    
    def __init__(self, base_url: str = "http://router.project-osrm.org"):
        """
        Args:
            base_url: OSRM sunucu adresi. Varsayılan olarak public OSRM kullanılır.
                     Kendi OSRM sunucunuzu kurabilirsiniz: https://github.com/Project-OSRM/osrm-backend
        """
        self.base_url = base_url
        
    def get_route(self, 
                  start: Tuple[float, float], 
                  end: Tuple[float, float],
                  waypoints: Optional[List[Tuple[float, float]]] = None) -> dict:
        """
        İki nokta arasındaki gerçek yol rotasını hesaplar
        
        Args:
            start: Başlangıç koordinatları (lat, lon)
            end: Bitiş koordinatları (lat, lon)
            waypoints: Ara duraklar (opsiyonel)
            
        Returns:
            {
                'distance_km': float,  # Toplam mesafe (km)
                'duration_min': float,  # Tahmini süre (dakika)
                'geometry': list,  # Rota koordinatları
                'steps': list  # Yol tarifleri
            }
        """
        # OSRM koordinat formatı: lon,lat (dikkat: ters sıra!)
        coords = []
        
        # Başlangıç
        coords.append(f"{start[1]},{start[0]}")
        
        # Ara duraklar
        if waypoints:
            for wp in waypoints:
                coords.append(f"{wp[1]},{wp[0]}")
        
        # Bitiş
        coords.append(f"{end[1]},{end[0]}")
        
        # OSRM API çağrısı
        coordinates_str = ";".join(coords)
        url = f"{self.base_url}/route/v1/driving/{coordinates_str}"
        
        params = {
            'overview': 'full',  # Tam rota geometrisi
            'geometries': 'geojson',  # GeoJSON formatında
            'steps': 'true'  # Adım adım yol tarifi
        }
        
        try:
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            if data['code'] != 'Ok':
                raise Exception(f"OSRM Error: {data.get('message', 'Unknown error')}")
            
            route = data['routes'][0]
            
            return {
                'distance_km': route['distance'] / 1000,  # Metre -> KM
                'duration_min': route['duration'] / 60,  # Saniye -> Dakika
                'geometry': route['geometry']['coordinates'],  # [[lon, lat], ...]
                'steps': route['legs'][0]['steps'] if 'legs' in route else []
            }
            
        except requests.exceptions.RequestException as e:
            print(f"OSRM API hatası: {e}")
            # Fallback: Haversine mesafe (sadece hata durumunda)
            from math import radians, sin, cos, sqrt, atan2
            
            def haversine(lat1, lon1, lat2, lon2):
                R = 6371  # Dünya yarıçapı (km)
                dlat = radians(lat2 - lat1)
                dlon = radians(lon2 - lon1)
                a = sin(dlat/2)**2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon/2)**2
                c = 2 * atan2(sqrt(a), sqrt(1-a))
                return R * c
            
            # Toplam mesafe hesapla
            total_distance = 0
            points = [start] + (waypoints or []) + [end]
            for i in range(len(points) - 1):
                total_distance += haversine(points[i][0], points[i][1], 
                                          points[i+1][0], points[i+1][1])
            
            return {
                'distance_km': total_distance,
                'duration_min': total_distance / 0.8,  # ~50 km/h ortalama hız
                'geometry': [[start[1], start[0]], [end[1], end[0]]],  # Basit çizgi
                'steps': []
            }
    
    def get_distance_matrix(self, locations: List[Tuple[float, float]]) -> dict:
        """
        Birden fazla nokta arasındaki mesafe matrisini hesaplar
        
        Args:
            locations: Koordinat listesi [(lat, lon), ...]
            
        Returns:
            {
                'distances': [[float]],  # Mesafe matrisi (km)
                'durations': [[float]]   # Süre matrisi (dakika)
            }
        """
        # OSRM koordinat formatı: lon,lat
        coords = [f"{loc[1]},{loc[0]}" for loc in locations]
        coordinates_str = ";".join(coords)
        
        url = f"{self.base_url}/table/v1/driving/{coordinates_str}"
        
        try:
            response = requests.get(url, timeout=30)
            response.raise_for_status()
            data = response.json()
            
            if data['code'] != 'Ok':
                raise Exception(f"OSRM Error: {data.get('message', 'Unknown error')}")
            
            # Mesafeleri km'ye çevir
            distances_km = [[d/1000 if d else 0 for d in row] 
                           for row in data['distances']]
            
            # Süreleri dakikaya çevir
            durations_min = [[d/60 if d else 0 for d in row] 
                            for row in data['durations']]
            
            return {
                'distances': distances_km,
                'durations': durations_min
            }
            
        except Exception as e:
            print(f"OSRM Table API hatası: {e}")
            # Fallback: Haversine
            from math import radians, sin, cos, sqrt, atan2
            
            def haversine(lat1, lon1, lat2, lon2):
                R = 6371
                dlat = radians(lat2 - lat1)
                dlon = radians(lon2 - lon1)
                a = sin(dlat/2)**2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon/2)**2
                c = 2 * atan2(sqrt(a), sqrt(1-a))
                return R * c
            
            n = len(locations)
            distances = [[0.0] * n for _ in range(n)]
            durations = [[0.0] * n for _ in range(n)]
            
            for i in range(n):
                for j in range(n):
                    if i != j:
                        dist = haversine(locations[i][0], locations[i][1],
                                       locations[j][0], locations[j][1])
                        distances[i][j] = dist
                        durations[i][j] = dist / 0.8  # ~50 km/h
            
            return {
                'distances': distances,
                'durations': durations
            }


# Kullanım örneği
if __name__ == "__main__":
    router = OSRMRouter()
    
    # Kocaeli Üniversitesi Umuttepe Kampüsü -> Gebze
    umuttepe = (40.8246, 29.9209)
    gebze = (40.8000, 29.4333)
    
    route = router.get_route(kocaeli_uni, gebze)
    print(f"Mesafe: {route['distance_km']:.2f} km")
    print(f"Süre: {route['duration_min']:.2f} dakika")
    print(f"Rota noktaları: {len(route['geometry'])} nokta")
