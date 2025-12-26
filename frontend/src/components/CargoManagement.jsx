import { useState, useEffect } from 'react';
import { cargoAPI, stationsAPI } from '../services/api';
import { Package, User, MapPin, Calendar } from 'lucide-react';

const CargoManagement = () => {
    const [cargos, setCargos] = useState([]);
    const [stations, setStations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [cargosRes, stationsRes] = await Promise.all([
                cargoAPI.getAll(),
                stationsAPI.getAll()
            ]);
            setCargos(cargosRes.data);
            setStations(stationsRes.data);
        } catch (error) {
            console.error('Veri yükleme hatası:', error);
        } finally {
            setLoading(false);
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

    const filteredCargos = filter === 'all'
        ? cargos
        : cargos.filter(c => c.status === filter);

    const stats = {
        total: cargos.length,
        pending: cargos.filter(c => c.status === 'pending').length,
        assigned: cargos.filter(c => c.status === 'assigned').length,
        delivered: cargos.filter(c => c.status === 'delivered').length,
    };

    if (loading) {
        return (
            <div className="loading">
                <div className="spinner"></div>
            </div>
        );
    }

    return (
        <div>
            <h2 className="card-header">Kargo Yönetimi</h2>

            {/* Stats */}
            <div className="grid grid-4 mb-3">
                <div className="card" style={{ background: 'linear-gradient(135deg, #667eea, #764ba2)', color: 'white', cursor: 'pointer' }} onClick={() => setFilter('all')}>
                    <div style={{ fontSize: '2rem', fontWeight: '700' }}>{stats.total}</div>
                    <div style={{ fontSize: '0.875rem', opacity: 0.9 }}>Toplam Kargo</div>
                </div>
                <div className="card" style={{ background: 'linear-gradient(135deg, #f093fb, #f5576c)', color: 'white', cursor: 'pointer' }} onClick={() => setFilter('pending')}>
                    <div style={{ fontSize: '2rem', fontWeight: '700' }}>{stats.pending}</div>
                    <div style={{ fontSize: '0.875rem', opacity: 0.9 }}>Bekleyen</div>
                </div>
                <div className="card" style={{ background: 'linear-gradient(135deg, #4facfe, #00f2fe)', color: 'white', cursor: 'pointer' }} onClick={() => setFilter('assigned')}>
                    <div style={{ fontSize: '2rem', fontWeight: '700' }}>{stats.assigned}</div>
                    <div style={{ fontSize: '0.875rem', opacity: 0.9 }}>Atanan</div>
                </div>
                <div className="card" style={{ background: 'linear-gradient(135deg, #43e97b, #38f9d7)', color: 'white', cursor: 'pointer' }} onClick={() => setFilter('delivered')}>
                    <div style={{ fontSize: '2rem', fontWeight: '700' }}>{stats.delivered}</div>
                    <div style={{ fontSize: '0.875rem', opacity: 0.9 }}>Teslim Edilen</div>
                </div>
            </div>

            {/* Cargo Table */}
            <div className="card">
                <div className="flex-between mb-2">
                    <h3>Tüm Kargo Siparişleri</h3>
                    <div className="flex gap-2">
                        <button onClick={() => setFilter('all')} className={`btn ${filter === 'all' ? 'btn-primary' : 'btn-outline'}`}>
                            Tümü
                        </button>
                        <button onClick={() => setFilter('pending')} className={`btn ${filter === 'pending' ? 'btn-primary' : 'btn-outline'}`}>
                            Bekleyen
                        </button>
                        <button onClick={() => setFilter('assigned')} className={`btn ${filter === 'assigned' ? 'btn-primary' : 'btn-outline'}`}>
                            Atanan
                        </button>
                    </div>
                </div>

                {filteredCargos.length === 0 ? (
                    <div className="text-center" style={{ padding: '3rem', color: 'var(--text-secondary)' }}>
                        <Package size={48} style={{ margin: '0 auto 1rem', opacity: 0.3 }} />
                        <p>Kargo bulunamadı.</p>
                    </div>
                ) : (
                    <div className="table-container">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Kullanıcı</th>
                                    <th>İstasyon</th>
                                    <th>Ağırlık</th>
                                    <th>Adet</th>
                                    <th>Durum</th>
                                    <th>Teslimat Tarihi</th>
                                    <th>Oluşturulma</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCargos.map(cargo => (
                                    <tr key={cargo.id}>
                                        <td>#{cargo.id}</td>
                                        <td>
                                            <div className="flex gap-1" style={{ alignItems: 'center' }}>
                                                <User size={16} />
                                                Kullanıcı #{cargo.user_id}
                                            </div>
                                        </td>
                                        <td>
                                            <div className="flex gap-1" style={{ alignItems: 'center' }}>
                                                <MapPin size={16} />
                                                {cargo.station?.name || 'N/A'}
                                            </div>
                                        </td>
                                        <td>{cargo.weight_kg} kg</td>
                                        <td>{cargo.cargo_count}</td>
                                        <td>{getStatusBadge(cargo.status)}</td>
                                        <td>
                                            {cargo.delivery_date ? (
                                                <div className="flex gap-1" style={{ alignItems: 'center' }}>
                                                    <Calendar size={16} />
                                                    {new Date(cargo.delivery_date).toLocaleDateString('tr-TR')}
                                                </div>
                                            ) : '-'}
                                        </td>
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

export default CargoManagement;
