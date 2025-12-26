import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { cargoAPI, stationsAPI } from '../services/api';
import { Package, MapPin, Plus, Truck } from 'lucide-react';

const UserDashboard = () => {
    const { user } = useAuth();
    const [cargos, setCargos] = useState([]);
    const [stations, setStations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({
        station_id: '',
        weight_kg: '',
        cargo_count: 1,
        notes: ''
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [cargosRes, stationsRes] = await Promise.all([
                cargoAPI.getAll(),
                stationsAPI.getAll({ active_only: true })
            ]);
            setCargos(cargosRes.data);
            setStations(stationsRes.data);
        } catch (error) {
            console.error('Veri yükleme hatası:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await cargoAPI.create({
                ...formData,
                weight_kg: parseFloat(formData.weight_kg),
                cargo_count: parseInt(formData.cargo_count)
            });
            alert('Kargo siparişi başarıyla oluşturuldu!');
            setShowForm(false);
            setFormData({ station_id: '', weight_kg: '', cargo_count: 1, notes: '' });
            loadData();
        } catch (error) {
            alert('Hata: ' + (error.response?.data?.detail || 'Kargo oluşturulamadı'));
        }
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

    return (
        <div className="container" style={{ paddingTop: '2rem', paddingBottom: '2rem' }}>
            <div className="flex-between mb-3">
                <h1>Hoş Geldiniz, {user?.full_name || user?.username}!</h1>
                <button onClick={() => setShowForm(!showForm)} className="btn btn-primary">
                    <Plus size={18} />
                    Yeni Kargo Gönder
                </button>
            </div>

            {/* Stats */}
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
                    <div className="stats-value">{cargos.filter(c => c.status === 'assigned').length}</div>
                    <div className="stats-label">Atanan</div>
                </div>
            </div>

            {/* New Cargo Form */}
            {showForm && (
                <div className="card">
                    <h2 className="card-header">Yeni Kargo Gönderimi</h2>
                    <form onSubmit={handleSubmit}>
                        <div className="grid grid-2">
                            <div className="form-group">
                                <label className="form-label">İstasyon *</label>
                                <select
                                    className="form-select"
                                    value={formData.station_id}
                                    onChange={(e) => setFormData({ ...formData, station_id: e.target.value })}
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
                                    className="form-input"
                                    value={formData.weight_kg}
                                    onChange={(e) => setFormData({ ...formData, weight_kg: e.target.value })}
                                    required
                                    min="0.01"
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Kargo Adedi</label>
                            <input
                                type="number"
                                className="form-input"
                                value={formData.cargo_count}
                                onChange={(e) => setFormData({ ...formData, cargo_count: e.target.value })}
                                min="1"
                            />
                        </div>

                        <div className="form-group">
                            <label className="form-label">Notlar</label>
                            <textarea
                                className="form-textarea"
                                value={formData.notes}
                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                placeholder="Ek bilgiler..."
                            />
                        </div>

                        <div className="flex gap-2">
                            <button type="submit" className="btn btn-primary">
                                <Package size={18} />
                                Kargo Oluştur
                            </button>
                            <button type="button" onClick={() => setShowForm(false)} className="btn btn-outline">
                                İptal
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Cargo List */}
            <div className="card">
                <h2 className="card-header">Kargolarım</h2>

                {cargos.length === 0 ? (
                    <div className="text-center" style={{ padding: '3rem', color: 'var(--text-secondary)' }}>
                        <Package size={48} style={{ margin: '0 auto 1rem', opacity: 0.3 }} />
                        <p>Henüz kargo göndermediniz.</p>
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
        </div>
    );
};

export default UserDashboard;
