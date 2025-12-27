import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { cargoAPI, stationsAPI } from '../services/api';
import { Package, MapPin, Plus, Truck, Map, AlertCircle } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const UserDashboard = () => {
    const { user } = useAuth();
    const [cargos, setCargos] = useState([]);
    const [stations, setStations] = useState([]);
    const [myRoute, setMyRoute] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [activeTab, setActiveTab] = useState('cargos');
    const [cargoList, setCargoList] = useState([
        { station_id: '', weight_kg: '', cargo_count: 1, notes: '' }
    ]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [cargosRes, stationsRes, routeRes] = await Promise.all([
                cargoAPI.getAll(),
                stationsAPI.getAll({ active_only: true }),
                cargoAPI.getMyRoute().catch(() => ({ data: { cargo_orders: [] } }))
            ]);
            setCargos(cargosRes.data);
            setStations(stationsRes.data);
            setMyRoute(routeRes.data);
        } catch (error) {
            console.error('Veri yükleme hatası:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleBulkSubmit = async (e) => {
        e.preventDefault();

        // Validate
        for (const item of cargoList) {
            if (!item.station_id || !item.weight_kg) {
                alert('Lütfen tüm zorunlu alanları doldurun');
                return;
            }
        }

        try {
            // Sequential creation
            for (const item of cargoList) {
                await cargoAPI.create({
                    ...item,
                    weight_kg: parseFloat(item.weight_kg),
                    cargo_count: parseInt(item.cargo_count)
                });
            }

            alert(`✅ ${cargoList.length} adet kargo siparişi başarıyla oluşturuldu!\n\nAdmin optimizasyon yaptıktan sonra rotanızı görebilirsiniz.`);
            setShowForm(false);
            setCargoList([{ station_id: '', weight_kg: '', cargo_count: 1, notes: '' }]);
            loadData();
        } catch (error) {
            alert('❌ Hata: ' + (error.response?.data?.detail || 'Bazı kargolar oluşturulamadı'));
        }
    };

    const handleAddRow = () => {
        setCargoList([...cargoList, { station_id: '', weight_kg: '', cargo_count: 1, notes: '' }]);
    };

    const handleRemoveRow = (index) => {
        if (cargoList.length === 1) return;
        const list = [...cargoList];
        list.splice(index, 1);
        setCargoList(list);
    };

    const handleChange = (index, field, value) => {
        const list = [...cargoList];
        list[index][field] = value;
        setCargoList(list);
    };

    const getStatusBadge = (status) => {
        const badges = {
            pending: 'badge-warning',
            assigned: 'badge-info',
            delivered: 'badge-success',
            rejected: 'badge-danger'
        };
        const labels = {
            pending: 'Beklemede',
            assigned: 'Atandı',
            delivered: 'Teslim Edildi',
            rejected: 'Reddedildi'
        };
        return <span className={`badge ${badges[status]}`}>{labels[status]}</span>;
    };

    if (loading) {
        return (
            <div className="loading">
                <div className="spinner"></div>
            </div>
        );
    }

    const assignedCargos = cargos.filter(c => c.status === 'assigned');

    return (
        <div className="container" style={{ paddingTop: '2rem', paddingBottom: '2rem' }}>
            <div className="flex-between mb-3">
                <h1>👋 Hoş Geldiniz, {user?.full_name || user?.username}!</h1>
                <button onClick={() => setShowForm(!showForm)} className="btn btn-primary">
                    <Plus size={18} />
                    Yeni Kargo Gönder
                </button>
            </div>


            <div className="grid grid-3 mb-3">
                <div className="stats-card" style={{ background: 'linear-gradient(135deg, #667eea, #764ba2)' }}>
                    <div className="stats-value">{cargos.length}</div>
                    <div className="stats-label">Toplam Kargo</div>
                </div>
                <div className="stats-card" style={{ background: 'linear-gradient(135deg, #f093fb, #f5576c)' }}>
                    <div className="stats-value">{cargos.filter(c => c.status === 'pending').length}</div>
                    <div className="stats-label">Bekleyen</div>
                </div>
                <div className="stats-card" style={{ background: 'linear-gradient(135deg, #4facfe, #00f2fe)' }}>
                    <div className="stats-value">{assignedCargos.length}</div>
                    <div className="stats-label">Atanan</div>
                </div>
            </div>


            <div className="card mb-3">
                <div className="flex gap-2" style={{ borderBottom: '2px solid var(--border-color)', paddingBottom: '1rem' }}>
                    <button
                        onClick={() => setActiveTab('cargos')}
                        className={`btn ${activeTab === 'cargos' ? 'btn-primary' : 'btn-outline'}`}
                    >
                        📦 Kargolarım ({cargos.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('route')}
                        className={`btn ${activeTab === 'route' ? 'btn-primary' : 'btn-outline'}`}
                        disabled={assignedCargos.length === 0}
                    >
                        🗺️ Rotam {assignedCargos.length > 0 && `(${assignedCargos.length} kargo)`}
                    </button>
                </div>
            </div>


            {showForm && (
                <div className="card mb-3">
                    <h2 className="card-header">📦 Yeni Kargo Gönderimi</h2>
                    <form onSubmit={handleBulkSubmit}>
                        <div style={{ maxHeight: '400px', overflowY: 'auto', paddingRight: '0.5rem' }}>
                            {cargoList.map((item, index) => (
                                <div key={index} className="card" style={{ background: '#f8fafc', marginBottom: '1rem', position: 'relative' }}>
                                    <div style={{ position: 'absolute', right: '10px', top: '10px' }}>
                                        {cargoList.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveRow(index)}
                                                className="btn btn-sm btn-outline-danger"
                                                title="Satırı Sil"
                                            >
                                                <AlertCircle size={16} />
                                            </button>
                                        )}
                                    </div>
                                    <h4 style={{ fontSize: '0.9rem', marginBottom: '0.5rem', color: '#64748b' }}>
                                        Kargo #{index + 1}
                                    </h4>

                                    <div className="grid grid-2">
                                        <div className="form-group">
                                            <label className="form-label">İstasyon *</label>
                                            <select
                                                className="input"
                                                value={item.station_id}
                                                onChange={(e) => handleChange(index, 'station_id', e.target.value)}
                                                required
                                            >
                                                <option value="">İstasyon seçin...</option>
                                                {stations.map(station => (
                                                    <option key={station.id} value={station.id}>
                                                        {station.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="form-group">
                                            <label className="form-label">Ağırlık (kg) *</label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                className="input"
                                                value={item.weight_kg}
                                                onChange={(e) => handleChange(index, 'weight_kg', e.target.value)}
                                                required
                                                min="0.01"
                                                placeholder="Örn: 25.5"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-2">
                                        <div className="form-group">
                                            <label className="form-label">Kargo Adedi</label>
                                            <input
                                                type="number"
                                                className="input"
                                                value={item.cargo_count}
                                                onChange={(e) => handleChange(index, 'cargo_count', e.target.value)}
                                                min="1"
                                            />
                                        </div>

                                        <div className="form-group">
                                            <label className="form-label">Notlar</label>
                                            <input
                                                type="text"
                                                className="input"
                                                value={item.notes}
                                                onChange={(e) => handleChange(index, 'notes', e.target.value)}
                                                placeholder="Opsiyonel note..."
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex gap-2 mb-3">
                            <button type="button" onClick={handleAddRow} className="btn btn-outline" style={{ borderStyle: 'dashed' }}>
                                <Plus size={18} /> Yeni Satır Ekle
                            </button>
                        </div>

                        <div className="flex gap-2">
                            <button type="submit" className="btn btn-primary">
                                <Package size={18} />
                                Tümünü Gönder ({cargoList.length})
                            </button>
                            <button type="button" onClick={() => setShowForm(false)} className="btn btn-outline">
                                İptal
                            </button>
                        </div>
                    </form>
                </div>
            )}


            {activeTab === 'cargos' && (
                <div className="card">
                    <h2 className="card-header">📦 Kargolarım</h2>

                    {cargos.length === 0 ? (
                        <div className="text-center" style={{ padding: '3rem', color: 'var(--text-secondary)' }}>
                            <Package size={48} style={{ margin: '0 auto 1rem', opacity: 0.3 }} />
                            <p>Henüz kargo göndermediniz.</p>
                            <button onClick={() => setShowForm(true)} className="btn btn-primary" style={{ marginTop: '1rem' }}>
                                <Plus size={18} />
                                İlk Kargonuzu Gönderin
                            </button>
                        </div>
                    ) : (
                        <div className="table-container">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>İstasyon</th>
                                        <th>Ağırlık</th>
                                        <th>Adet</th>
                                        <th>Durum</th>
                                        <th>Tarih</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {cargos.map(cargo => (
                                        <tr key={cargo.id}>
                                            <td>#{cargo.id}</td>
                                            <td>
                                                <div className="flex gap-1" style={{ alignItems: 'center' }}>
                                                    <MapPin size={16} />
                                                    {cargo.station?.name || 'N/A'}
                                                </div>
                                            </td>
                                            <td>{cargo.weight_kg} kg</td>
                                            <td>{cargo.cargo_count}</td>
                                            <td>{getStatusBadge(cargo.status)}</td>
                                            <td>{new Date(cargo.created_at).toLocaleDateString('tr-TR')}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}


            {activeTab === 'route' && (
                <div className="card">
                    <h2 className="card-header">🗺️ Kargo Rotam</h2>

                    {!myRoute || myRoute.cargo_orders.length === 0 ? (
                        <div className="alert alert-info">
                            <AlertCircle size={20} style={{ display: 'inline', marginRight: '0.5rem' }} />
                            <strong>Henüz rota atanmadı</strong>
                            <p style={{ marginTop: '0.5rem', fontSize: '0.875rem' }}>
                                Kargolarınız admin tarafından optimizasyon yapıldıktan sonra bir araca atanacak ve rotanızı burada görebileceksiniz.
                            </p>
                        </div>
                    ) : (
                        <>

                            {myRoute.cargo_orders.length > 1 && (
                                <div style={{ background: '#f0f9ff', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1.5rem', border: '1px solid #3b82f6' }}>
                                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                                        📦 Görüntülenecek Kargo:
                                    </label>
                                    <select
                                        className="input"
                                        style={{ maxWidth: '400px' }}
                                        onChange={(e) => {
                                            const selectedCargo = myRoute.cargo_orders.find(c => c.cargo_id === parseInt(e.target.value));
                                            if (selectedCargo) {
                                                setMyRoute({
                                                    ...myRoute,
                                                    cargo_orders: [selectedCargo]
                                                });
                                            }
                                        }}
                                    >
                                        {myRoute.cargo_orders.map(cargo => (
                                            <option key={cargo.cargo_id} value={cargo.cargo_id}>
                                                Kargo #{cargo.cargo_id} - {cargo.station_name} ({cargo.weight_kg} kg)
                                            </option>
                                        ))}
                                    </select>
                                    <small style={{ display: 'block', marginTop: '0.5rem', color: '#666', fontSize: '0.875rem' }}>
                                        Birden fazla kargonuz var. Rotasını görmek istediğiniz kargoyu seçin.
                                    </small>
                                </div>
                            )}

                            <div style={{ background: '#f0f9ff', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1.5rem', border: '1px solid #3b82f6' }}>
                                <strong style={{ fontSize: '1.1rem' }}>🚚 {myRoute.cargo_orders[0]?.vehicle_name}</strong>
                                <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.5rem' }}>
                                    Kargonuz bu araçla taşınacak. Aşağıda rotayı ve detayları görebilirsiniz.
                                </p>
                            </div>


                            <div className="grid grid-2 mb-3">
                                {myRoute.cargo_orders.slice(0, 1).map(cargo => (
                                    <div key={cargo.cargo_id} className="card" style={{ background: '#f9fafb' }}>
                                        <div style={{ fontSize: '0.875rem', marginBottom: '0.5rem', color: '#666' }}>
                                            Kargo #{cargo.cargo_id}
                                        </div>
                                        <div style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                            📍 {cargo.station_name}
                                        </div>
                                        <div style={{ fontSize: '0.875rem', color: '#666' }}>
                                            Ağırlık: {cargo.weight_kg} kg
                                        </div>
                                        <div style={{ fontSize: '0.75rem', color: '#666', marginTop: '0.5rem' }}>
                                            Başlangıç Noktası
                                        </div>
                                    </div>
                                ))}
                                <div className="card" style={{ background: '#f0f9ff' }}>
                                    <div style={{ fontSize: '0.875rem', marginBottom: '0.5rem', color: '#666' }}>
                                        Varış Noktası
                                    </div>
                                    <div style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                                        🎓 Umuttepe
                                    </div>
                                    <div style={{ fontSize: '0.875rem', color: '#666' }}>
                                        Kocaeli Üniversitesi
                                    </div>
                                    <div style={{ fontSize: '0.75rem', color: '#666', marginTop: '0.5rem' }}>
                                        Kargonuz buraya teslim edilecek
                                    </div>
                                </div>
                            </div>


                            <div className="card" style={{ background: '#f9fafb', marginBottom: '1.5rem' }}>
                                <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>📊 Rota Bilgileri</h3>
                                <div className="grid grid-2">
                                    <div>
                                        <div style={{ fontSize: '0.875rem', color: '#666' }}>Toplam Mesafe</div>
                                        <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>
                                            {myRoute.cargo_orders[0]?.total_distance_km.toFixed(2)} km
                                        </div>
                                        <div style={{ fontSize: '0.75rem', color: '#666' }}>Gerçek yol mesafesi</div>
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.875rem', color: '#666' }}>Araç</div>
                                        <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>
                                            {myRoute.cargo_orders[0]?.vehicle_name}
                                        </div>
                                        <div style={{ fontSize: '0.75rem', color: '#666' }}>Atanan araç</div>
                                    </div>
                                </div>
                            </div>


                            <div style={{ height: '500px', borderRadius: '0.5rem', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                                <MapContainer
                                    center={[40.8246, 29.9209]}
                                    zoom={10}
                                    style={{ height: '100%', width: '100%' }}
                                >
                                    <TileLayer
                                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                    />


                                    <Marker position={[40.8246, 29.9209]}>
                                        <Popup>
                                            <div style={{ minWidth: '200px' }}>
                                                <strong style={{ fontSize: '1.1rem' }}>🎓 Kocaeli Üniversitesi</strong><br />
                                                <span style={{ fontSize: '0.875rem', color: '#666' }}>
                                                    Varış Noktası - Kargonuz buraya teslim edilecek
                                                </span>
                                            </div>
                                        </Popup>
                                    </Marker>


                                    {myRoute.cargo_orders.map((cargo, idx) => {
                                        // Find station coordinates from stations list
                                        const station = stations.find(s => s.name === cargo.station_name);
                                        if (!station) return null;

                                        return (
                                            <Marker
                                                key={cargo.cargo_id}
                                                position={[parseFloat(station.latitude), parseFloat(station.longitude)]}
                                            >
                                                <Popup>
                                                    <div style={{ minWidth: '200px' }}>
                                                        <strong style={{ fontSize: '1.1rem' }}>
                                                            📍 {cargo.station_name}
                                                        </strong><br />
                                                        <span style={{ fontSize: '0.875rem', color: '#666' }}>
                                                            {idx === 0 ? 'Başlangıç Noktası' : `${idx + 1}. Durak`}
                                                        </span>
                                                        <hr style={{ margin: '0.5rem 0' }} />
                                                        <div style={{ fontSize: '0.875rem' }}>
                                                            <strong>Kargo #{cargo.cargo_id}</strong><br />
                                                            Ağırlık: {cargo.weight_kg} kg
                                                        </div>
                                                    </div>
                                                </Popup>
                                            </Marker>
                                        );
                                    })}


                                    {myRoute.cargo_orders[0]?.route_coordinates && myRoute.cargo_orders[0].route_coordinates.length > 0 && (
                                        <Polyline
                                            positions={myRoute.cargo_orders[0].route_coordinates.map(([lon, lat]) => [lat, lon])}
                                            color="#3b82f6"
                                            weight={5}
                                            opacity={0.8}
                                        >
                                            <Popup>
                                                <div style={{ minWidth: '200px' }}>
                                                    <strong style={{ fontSize: '1.1rem' }}>
                                                        🚚 {myRoute.cargo_orders[0].vehicle_name}
                                                    </strong><br />
                                                    <hr style={{ margin: '0.5rem 0' }} />
                                                    <div style={{ fontSize: '0.875rem' }}>
                                                        <strong>📏 Mesafe:</strong> {myRoute.cargo_orders[0].total_distance_km.toFixed(2)} km<br />
                                                        <strong>📦 Kargo:</strong> {myRoute.cargo_orders.length} adet<br />
                                                        <strong>🗺️ Rota:</strong> Gerçek yol (OSRM)
                                                    </div>
                                                </div>
                                            </Popup>
                                        </Polyline>
                                    )}
                                </MapContainer>
                            </div>

                            <div className="alert alert-info" style={{ marginTop: '1.5rem' }}>
                                <strong>ℹ️ Rota Açıklaması:</strong>
                                <ul style={{ marginTop: '0.5rem', paddingLeft: '1.5rem', marginBottom: 0 }}>
                                    <li>🚚 Araç <strong>ilk istasyondan</strong> başlar (kargonuzun olduğu yer)</li>
                                    <li>📍 Diğer istasyonları ziyaret eder (varsa)</li>
                                    <li>🎓 Son olarak <strong>Kocaeli Üniversitesi'ne</strong> teslim eder</li>
                                    <li>🗺️ Mavi çizgi gerçek yol güzergahını gösterir</li>
                                    <li>⚠️ Güvenlik: Sadece kendi aracınızın rotasını görüyorsunuz</li>
                                </ul>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

export default UserDashboard;
