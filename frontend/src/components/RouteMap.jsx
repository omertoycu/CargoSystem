import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import { mapAPI } from '../services/api';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons in React-Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom icons
const createCustomIcon = (color) => {
    return L.divIcon({
        className: 'custom-marker',
        html: `<div style="background-color: ${color}; width: 25px; height: 25px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);"></div>`,
        iconSize: [25, 25],
        iconAnchor: [12, 12],
    });
};

const universityIcon = createCustomIcon('#ef4444'); // Red for university
const stationIcon = createCustomIcon('#3b82f6'); // Blue for stations

// Component to fit bounds
const FitBounds = ({ bounds }) => {
    const map = useMap();
    useEffect(() => {
        if (bounds && bounds.length > 0) {
            map.fitBounds(bounds, { padding: [50, 50] });
        }
    }, [bounds, map]);
    return null;
};

const RouteMap = ({ planId }) => {
    const [stations, setStations] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [center] = useState([40.7654, 29.9404]); // Kocaeli University coordinates

    useEffect(() => {
        loadMapData();
    }, [planId]);

    const loadMapData = async () => {
        try {
            const stationsRes = await mapAPI.getStations();
            setStations(stationsRes.data);

            if (planId) {
                const routesRes = await mapAPI.getRoutes(planId);
                setRoutes(routesRes.data);
            }
        } catch (error) {
            console.error('Harita verisi yükleme hatası:', error);
        } finally {
            setLoading(false);
        }
    };

    // Calculate bounds for all markers
    const bounds = stations.length > 0
        ? stations.map(s => [parseFloat(s.latitude), parseFloat(s.longitude)])
        : [[40.7654, 29.9404]];

    // Route colors
    const routeColors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

    if (loading) {
        return (
            <div className="loading">
                <div className="spinner"></div>
            </div>
        );
    }

    return (
        <div className="map-container">
            <MapContainer
                center={center}
                zoom={10}
                style={{ height: '100%', width: '100%' }}
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <FitBounds bounds={bounds} />

                {/* University marker */}
                <Marker position={center} icon={universityIcon}>
                    <Popup>
                        <strong>Kocaeli Üniversitesi</strong>
                        <br />
                        Merkez Kampüs
                    </Popup>
                </Marker>

                {/* Station markers */}
                {stations.map(station => (
                    <Marker
                        key={station.id}
                        position={[parseFloat(station.latitude), parseFloat(station.longitude)]}
                        icon={stationIcon}
                    >
                        <Popup>
                            <strong>{station.name}</strong>
                            <br />
                            Koordinatlar: {station.latitude}, {station.longitude}
                        </Popup>
                    </Marker>
                ))}

                {/* Route lines */}
                {routes.map((route, index) => {
                    const color = routeColors[index % routeColors.length];
                    const positions = route.stations.map(s => [
                        parseFloat(s.latitude),
                        parseFloat(s.longitude)
                    ]);

                    // Add university as start and end point
                    const fullRoute = [center, ...positions, center];

                    return (
                        <Polyline
                            key={route.vehicle_id}
                            positions={fullRoute}
                            color={color}
                            weight={4}
                            opacity={0.7}
                        >
                            <Popup>
                                <strong>Araç: {route.vehicle_name}</strong>
                                <br />
                                Mesafe: {route.total_distance_km} km
                                <br />
                                Ağırlık: {route.total_weight_kg} kg
                                <br />
                                Kargo: {route.total_cargo_count} adet
                                <br />
                                Maliyet: {route.total_cost} TL
                            </Popup>
                        </Polyline>
                    );
                })}
            </MapContainer>
        </div>
    );
};

export default RouteMap;
