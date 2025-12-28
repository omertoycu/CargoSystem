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
    const [center] = useState([40.8246, 29.9209]); // Umuttepe Campus coordinates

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
        : [[40.8246, 29.9209]];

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
                style={{ height: '600px', width: '100%', borderRadius: '0.5rem' }}
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <FitBounds bounds={bounds} />

                {/* University marker */}
                <Marker position={center} icon={universityIcon}>
                    <Popup>
                        <div style={{ minWidth: '200px' }}>
                            <strong style={{ fontSize: '1.1rem' }}>🎓 Kocaeli Üniversitesi</strong>
                            <br />
                            <span style={{ fontSize: '0.875rem', color: '#666' }}>Merkez Kampüs - Tüm rotalar buradan başlar</span>
                        </div>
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
                            <div style={{ minWidth: '200px' }}>
                                <strong style={{ fontSize: '1.1rem' }}>📍 {station.name}</strong>
                                <br />
                                <span style={{ fontSize: '0.875rem', color: '#666' }}>
                                    Koordinatlar: {station.latitude}, {station.longitude}
                                </span>
                            </div>
                        </Popup>
                    </Marker>
                ))}

                {/* Route lines with OSRM geometry */}
                {routes.map((route, index) => {
                    // Use OSRM geometry if available, otherwise fallback to simple line
                    const rawPositions = route.geometry && route.geometry.length > 0
                        ? route.geometry.map(([lon, lat]) => [lat, lon]) // OSRM returns [lon, lat], Leaflet needs [lat, lon]
                        : route.stations.map(s => [parseFloat(s.latitude), parseFloat(s.longitude)]);

                    // Add small offset to overlapping routes (based on index) to make them visible
                    // 0.00015 degrees is approx 15-20 meters
                    const offset = index * 0.00015;
                    const positions = rawPositions.map(([lat, lon]) => [lat + offset, lon + offset]);

                    return (
                        <Polyline
                            key={route.vehicle_id}
                            positions={positions}
                            color={route.color}
                            weight={5}
                            opacity={0.8}
                        >
                            <Popup>
                                <div style={{ minWidth: '300px', maxWidth: '400px' }}>
                                    <strong style={{ fontSize: '1.2rem', color: route.color }}>
                                        🚚 {route.vehicle_name}
                                    </strong>
                                    <hr style={{ margin: '0.5rem 0', border: `1px solid ${route.color}` }} />

                                    <div style={{ marginBottom: '0.75rem' }}>
                                        <div style={{ fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                                            <strong>📏 Mesafe:</strong> {route.total_distance_km.toFixed(2)} km (Gerçek yol)
                                        </div>
                                        <div style={{ fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                                            <strong>⚖️ Toplam Ağırlık:</strong> {route.total_weight_kg.toFixed(2)} kg
                                        </div>
                                        <div style={{ fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                                            <strong>📦 Kargo Sayısı:</strong> {route.total_cargo_count} adet
                                        </div>
                                        <div style={{ fontSize: '0.875rem', marginBottom: '0.25rem' }}>
                                            <strong>💰 Toplam Maliyet:</strong> {route.total_cost.toFixed(2)} TL
                                        </div>
                                        <div style={{ fontSize: '0.75rem', color: '#666' }}>
                                            (Yakıt: {route.fuel_cost.toFixed(2)} TL + Kiralama: {route.rental_cost.toFixed(2)} TL)
                                        </div>
                                    </div>

                                    <div style={{ marginBottom: '0.75rem' }}>
                                        <strong style={{ fontSize: '0.9rem' }}>🗺️ Güzergah:</strong>
                                        <div style={{ fontSize: '0.875rem', marginTop: '0.25rem', paddingLeft: '1rem' }}>
                                            {route.stations.map((station, idx) => (
                                                <div key={station.id} style={{ marginBottom: '0.125rem' }}>
                                                    {idx + 1}. {station.name}
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {route.cargo_details && route.cargo_details.length > 0 && (
                                        <div>
                                            <strong style={{ fontSize: '0.9rem' }}>📦 Kargo Detayları:</strong>
                                            <div style={{
                                                maxHeight: '150px',
                                                overflowY: 'auto',
                                                marginTop: '0.25rem',
                                                background: '#f9fafb',
                                                padding: '0.5rem',
                                                borderRadius: '0.25rem'
                                            }}>
                                                {route.cargo_details.map((cargo, idx) => (
                                                    <div key={cargo.cargo_id} style={{
                                                        fontSize: '0.75rem',
                                                        marginBottom: '0.25rem',
                                                        paddingBottom: '0.25rem',
                                                        borderBottom: idx < route.cargo_details.length - 1 ? '1px solid #e5e7eb' : 'none'
                                                    }}>
                                                        <strong>Kargo #{cargo.cargo_id}</strong> - {cargo.station_name}
                                                        <br />
                                                        {cargo.weight_kg} kg, {cargo.cargo_count} adet
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </Popup>
                        </Polyline>
                    );
                })}
            </MapContainer>

            {/* Legend */}
            {routes.length > 0 && (
                <div style={{
                    marginTop: '1rem',
                    padding: '1rem',
                    background: 'white',
                    borderRadius: '0.5rem',
                    border: '1px solid var(--border-color)'
                }}>
                    <strong style={{ marginBottom: '0.5rem', display: 'block' }}>🚚 Araç Rotaları:</strong>
                    <div className="grid grid-3" style={{ gap: '0.5rem' }}>
                        {routes.map(route => (
                            <div key={route.vehicle_id} style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                padding: '0.5rem',
                                background: '#f9fafb',
                                borderRadius: '0.25rem'
                            }}>
                                <div style={{
                                    width: '20px',
                                    height: '20px',
                                    background: route.color,
                                    borderRadius: '50%',
                                    border: '2px solid white',
                                    boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                                }}></div>
                                <div style={{ fontSize: '0.875rem' }}>
                                    <strong>{route.vehicle_name}</strong>
                                    <br />
                                    <span style={{ fontSize: '0.75rem', color: '#666' }}>
                                        {route.total_distance_km.toFixed(1)} km, {route.total_cargo_count} kargo
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default RouteMap;
