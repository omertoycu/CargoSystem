import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { scenariosAPI, routesAPI, stationsAPI, vehiclesAPI, cargoAPI } from '../services/api';
import { Play, BarChart3, MapPin, Truck, Package, DollarSign, Map, Users } from 'lucide-react';
import RouteMap from '../components/RouteMap';

const AdminDashboard = () => {
    const { user } = useAuth();
    const [scenarios, setScenarios] = useState([]);
    const [routePlans, setRoutePlans] = useState([]);
    const [stations, setStations] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [allCargos, setAllCargos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('workflow');
    const [selectedPlan, setSelectedPlan] = useState(null);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [scenariosRes, plansRes, stationsRes, vehiclesRes, cargosRes] = await Promise.all([
                scenariosAPI.getPredefined(),
                routesAPI.getPlans(),
                stationsAPI.getAll(),
                vehiclesAPI.getAll(),
                cargoAPI.getAll()
            ]);
            setScenarios(scenariosRes.data);
            setRoutePlans(plansRes.data);
            setStations(stationsRes.data);
            setVehicles(vehiclesRes.data);
            setAllCargos(cargosRes.data);

            // Auto-select latest plan
            if (plansRes.data.length > 0) {
                setSelectedPlan(plansRes.data[0]);
            }
        } catch (error) {
            console.error('Veri yükleme hatası:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleLoadScenario = async (scenarioId, scenarioName) => {
        if (!confirm(`"${scenarioName}" senaryosunu yüklemek istediğinizden emin misiniz?\n\nMevcut tüm kargolar silinecek ve yeni kargolar oluşturulacak.`)) {
            return;
        }

        try {
            const response = await scenariosAPI.load(scenarioId);
            alert(`✅ Başarılı!\n\n${response.data.cargo_orders_created} kargo siparişi oluşturuldu.\n\nŞimdi "Rota Optimizasyonu" sekmesine geçip optimizasyon yapabilirsiniz.`);
            loadData();
            setActiveTab('optimize');
        } catch (error) {
            alert('❌ Hata: ' + (error.response?.data?.detail || 'Senaryo yüklenemedi'));
        }
    };

    const handleOptimize = async (type) => {
        const typeName = type === 'unlimited' ? 'Sınırsız Araç' : 'Sınırlı Araç';

        if (!confirm(`${typeName} optimizasyonunu başlatmak istediğinizden emin misiniz?`)) {
            return;
        }

        try {
            const response = await routesAPI.optimize({
                optimization_type: type,
                max_cargo_objective: 'weight'
            });

            const result = response.data;
            alert(`✅ Optimizasyon Tamamlandı!\n\n` +
                `📊 Sonuçlar:\n` +
                `• Kullanılan Araç: ${result.vehicles_used}\n` +
                `• Toplam Mesafe: ${result.total_distance_km.toFixed(2)} km\n` +
                `• Yakıt Maliyeti: ${result.total_fuel_cost.toFixed(2)} TL\n` +
                `• Kiralama Maliyeti: ${result.total_rental_cost.toFixed(2)} TL\n` +
                `• TOPLAM MALİYET: ${result.total_cost.toFixed(2)} TL\n\n` +
                `"Sonuçlar" sekmesinde detayları görebilirsiniz.`
            );

            loadData();
            setActiveTab('results');
        } catch (error) {
            alert('❌ Hata: ' + (error.response?.data?.detail || 'Optimizasyon başarısız'));
        }
    };

    if (loading) {
        return (
            <div className="loading">
                <div className="spinner"></div>
            </div>
        );
    }

    const pendingCargos = allCargos.filter(c => c.status === 'pending');
    const assignedCargos = allCargos.filter(c => c.status === 'assigned');

    return (
        <div className="container" style={{ paddingTop: '2rem', paddingBottom: '2rem' }}>
            <h1 className="mb-3">🎯 Admin Kontrol Paneli</h1>

            {/* Quick Stats */}
            <div className="grid grid-4 mb-3">
                <div className="stats-card" style={{ background: 'linear-gradient(135deg, #667eea, #764ba2)' }}>
                    <div className="stats-value">{stations.length}</div>
                    <div className="stats-label">İstasyon</div>
                </div>
                <div className="stats-card" style={{ background: 'linear-gradient(135deg, #f093fb, #f5576c)' }}>
                    <div className="stats-value">{vehicles.length}</div>
                    <div className="stats-label">Araç</div>
                </div>
                <div className="stats-card" style={{ background: 'linear-gradient(135deg, #4facfe, #00f2fe)' }}>
                    <div className="stats-value">{pendingCargos.length}</div>
                    <div className="stats-label">Bekleyen Kargo</div>
                </div>
                <div className="stats-card" style={{ background: 'linear-gradient(135deg, #43e97b, #38f9d7)' }}>
                    <div className="stats-value">{routePlans.length}</div>
                    <div className="stats-label">Rota Planı</div>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="card mb-3">
                <div className="flex gap-2" style={{ borderBottom: '2px solid var(--border-color)', paddingBottom: '1rem', flexWrap: 'wrap' }}>
                    <button
                        onClick={() => setActiveTab('workflow')}
                        className={`btn ${activeTab === 'workflow' ? 'btn-primary' : 'btn-outline'}`}
                    >
                        📋 İş Akışı
                    </button>
                    <button
                        onClick={() => setActiveTab('optimize')}
                        className={`btn ${activeTab === 'optimize' ? 'btn-primary' : 'btn-outline'}`}
                    >
                        ⚡ Optimizasyon
                    </button>
                    <button
                        onClick={() => setActiveTab('results')}
                        className={`btn ${activeTab === 'results' ? 'btn-primary' : 'btn-outline'}`}
                        disabled={routePlans.length === 0}
                    >
                        📊 Sonuçlar {routePlans.length > 0 && `(${routePlans.length})`}
                    </button>
                    <button
                        onClick={() => setActiveTab('map')}
                        className={`btn ${activeTab === 'map' ? 'btn-primary' : 'btn-outline'}`}
                        disabled={!selectedPlan}
                    >
                        🗺️ Harita
                    </button>
                    <button
                        onClick={() => setActiveTab('cargos')}
                        className={`btn ${activeTab === 'cargos' ? 'btn-primary' : 'btn-outline'}`}
                    >
                        📦 Tüm Kargolar ({allCargos.length})
                    </button>
                </div>
            </div>

            {/* Workflow Tab */}
            {activeTab === 'workflow' && (
                <div className="card">
                    <h2 className="card-header">📋 İş Akışı Rehberi</h2>

                    <div style={{ background: '#f0f9ff', padding: '1.5rem', borderRadius: '0.5rem', marginBottom: '2rem', border: '2px solid #3b82f6' }}>
                        <h3 style={{ color: '#1e40af', marginBottom: '1rem' }}>🎯 Adım Adım Kullanım:</h3>
                        <ol style={{ paddingLeft: '1.5rem', lineHeight: '2' }}>
                            <li><strong>Senaryo Yükle:</strong> Aşağıdaki hazır senaryolardan birini seçip yükleyin</li>
                            <li><strong>Optimizasyon Yap:</strong> "Optimizasyon" sekmesine geçip sınırsız veya sınırlı araç optimizasyonu yapın</li>
                            <li><strong>Sonuçları İncele:</strong> "Sonuçlar" sekmesinde detaylı raporları görün</li>
                            <li><strong>Haritada Gör:</strong> "Harita" sekmesinde rotaları görselleştirin</li>
                        </ol>
                    </div>

                    <h3 style={{ marginBottom: '1rem' }}>📦 Hazır Test Senaryoları</h3>
                    <div className="grid grid-2">
                        {scenarios.map(scenario => {
                            const scenarioData = scenario.scenario_data || {};
                            const totalCargo = Object.values(scenarioData).reduce((sum, data) => sum + (data.cargo_count || 0), 0);
                            const totalWeight = Object.values(scenarioData).reduce((sum, data) => sum + (data.weight_kg || 0), 0);

                            return (
                                <div key={scenario.id} className="card" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
                                    <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', color: 'white' }}>{scenario.name}</h3>
                                    <p style={{ fontSize: '0.875rem', marginBottom: '1rem', opacity: 0.9 }}>
                                        {scenario.description}
                                    </p>

                                    <div style={{ background: 'rgba(255,255,255,0.15)', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1rem' }}>
                                        <div className="flex-between mb-1">
                                            <span>Toplam Kargo:</span>
                                            <strong>{totalCargo} adet</strong>
                                        </div>
                                        <div className="flex-between mb-1">
                                            <span>Toplam Ağırlık:</span>
                                            <strong>{totalWeight} kg</strong>
                                        </div>
                                        <div className="flex-between">
                                            <span>İstasyon:</span>
                                            <strong>{Object.keys(scenarioData).length}</strong>
                                        </div>
                                    </div>

                                    <details style={{ marginBottom: '1rem' }}>
                                        <summary style={{ cursor: 'pointer', fontWeight: '500', marginBottom: '0.5rem' }}>
                                            📦 Detaylı Dağılım
                                        </summary>
                                        <div style={{ background: 'rgba(255,255,255,0.1)', padding: '0.75rem', borderRadius: '0.5rem', maxHeight: '200px', overflowY: 'auto' }}>
                                            {Object.entries(scenarioData).map(([station, data]) => (
                                                data.cargo_count > 0 && (
                                                    <div key={station} className="flex-between" style={{ padding: '0.25rem 0', fontSize: '0.875rem' }}>
                                                        <span>{station}</span>
                                                        <span>{data.cargo_count} adet / {data.weight_kg} kg</span>
                                                    </div>
                                                )
                                            ))}
                                        </div>
                                    </details>

                                    <button
                                        onClick={() => handleLoadScenario(scenario.id, scenario.name)}
                                        className="btn btn-secondary"
                                        style={{ width: '100%', background: 'white', color: '#667eea', fontWeight: '600' }}
                                    >
                                        <Play size={18} />
                                        Senaryoyu Yükle
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Optimization Tab */}
            {activeTab === 'optimize' && (
                <div className="card">
                    <h2 className="card-header">⚡ Rota Optimizasyonu</h2>

                    {pendingCargos.length === 0 ? (
                        <div className="alert alert-info">
                            <strong>ℹ️ Bekleyen kargo yok!</strong><br />
                            Önce "İş Akışı" sekmesinden bir senaryo yükleyin.
                        </div>
                    ) : (
                        <>
                            <div className="alert alert-success">
                                <strong>✅ {pendingCargos.length} bekleyen kargo var!</strong><br />
                                Optimizasyon yapmaya hazırsınız.
                            </div>

                            <div className="grid grid-2">
                                <div className="card" style={{ background: 'var(--bg-color)', border: '2px solid #3b82f6' }}>
                                    <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', color: '#1e40af' }}>
                                        <Truck size={24} style={{ display: 'inline', marginRight: '0.5rem' }} />
                                        Sınırsız Araç Problemi
                                    </h3>
                                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                                        Tüm kargoları minimum maliyetle taşıyın. Gerekirse ek araç kiralayın.
                                    </p>
                                    <ul style={{ marginBottom: '1.5rem', paddingLeft: '1.5rem', fontSize: '0.875rem', lineHeight: '1.8' }}>
                                        <li>✅ Tüm kargolar kabul edilir</li>
                                        <li>✅ Ek araç kiralama mümkün (200 TL/araç)</li>
                                        <li>✅ Minimum toplam maliyet hedeflenir</li>
                                        <li>✅ OSRM ile gerçek yol mesafesi</li>
                                    </ul>
                                    <button
                                        onClick={() => handleOptimize('unlimited')}
                                        className="btn btn-primary"
                                        style={{ width: '100%', fontSize: '1rem', padding: '0.75rem' }}
                                    >
                                        <Play size={20} />
                                        Optimizasyonu Başlat
                                    </button>
                                </div>

                                <div className="card" style={{ background: 'var(--bg-color)', border: '2px solid #f59e0b' }}>
                                    <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', color: '#92400e' }}>
                                        <Package size={24} style={{ display: 'inline', marginRight: '0.5rem' }} />
                                        Sınırlı Araç Problemi
                                    </h3>
                                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                                        Mevcut araçlarla maksimum kargo taşıyın. Bazı kargolar reddedilebilir.
                                    </p>
                                    <ul style={{ marginBottom: '1.5rem', paddingLeft: '1.5rem', fontSize: '0.875rem', lineHeight: '1.8' }}>
                                        <li>⚠️ Sadece mevcut 3 araç kullanılır</li>
                                        <li>⚠️ Maksimum kargo ağırlığı hedeflenir</li>
                                        <li>⚠️ Bazı kargolar reddedilebilir</li>
                                        <li>✅ OSRM ile gerçek yol mesafesi</li>
                                    </ul>
                                    <button
                                        onClick={() => handleOptimize('limited')}
                                        className="btn"
                                        style={{ width: '100%', fontSize: '1rem', padding: '0.75rem', background: '#f59e0b', color: 'white' }}
                                    >
                                        <Play size={20} />
                                        Optimizasyonu Başlat
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Results Tab */}
            {activeTab === 'results' && (
                <div className="card">
                    <h2 className="card-header">📊 Optimizasyon Sonuçları</h2>

                    {routePlans.length === 0 ? (
                        <div className="alert alert-info">
                            <strong>ℹ️ Henüz optimizasyon yapılmamış!</strong><br />
                            "Optimizasyon" sekmesine geçip bir optimizasyon yapın.
                        </div>
                    ) : (
                        <>
                            <div style={{ marginBottom: '1.5rem' }}>
                                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                                    Görüntülenecek Plan:
                                </label>
                                <select
                                    value={selectedPlan?.id || ''}
                                    onChange={(e) => {
                                        const plan = routePlans.find(p => p.id === parseInt(e.target.value));
                                        setSelectedPlan(plan);
                                    }}
                                    className="input"
                                    style={{ maxWidth: '400px' }}
                                >
                                    {routePlans.map(plan => (
                                        <option key={plan.id} value={plan.id}>
                                            #{plan.id} - {plan.name} ({new Date(plan.created_at).toLocaleString('tr-TR')})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {selectedPlan && (
                                <div>
                                    <div className="grid grid-4 mb-3">
                                        <div className="card" style={{ background: '#dbeafe', padding: '1rem' }}>
                                            <div style={{ fontSize: '1.5rem', fontWeight: '700', color: '#1e40af' }}>
                                                {selectedPlan.vehicles_used}
                                            </div>
                                            <div style={{ fontSize: '0.875rem', color: '#1e40af' }}>Kullanılan Araç</div>
                                        </div>
                                        <div className="card" style={{ background: '#fef3c7', padding: '1rem' }}>
                                            <div style={{ fontSize: '1.5rem', fontWeight: '700', color: '#92400e' }}>
                                                {selectedPlan.total_distance_km.toFixed(2)} km
                                            </div>
                                            <div style={{ fontSize: '0.875rem', color: '#92400e' }}>Toplam Mesafe</div>
                                        </div>
                                        <div className="card" style={{ background: '#d1fae5', padding: '1rem' }}>
                                            <div style={{ fontSize: '1.5rem', fontWeight: '700', color: '#065f46' }}>
                                                {selectedPlan.total_cargo_weight.toFixed(2)} kg
                                            </div>
                                            <div style={{ fontSize: '0.875rem', color: '#065f46' }}>Toplam Ağırlık</div>
                                        </div>
                                        <div className="card" style={{ background: '#fee2e2', padding: '1rem' }}>
                                            <div style={{ fontSize: '1.5rem', fontWeight: '700', color: '#991b1b' }}>
                                                {selectedPlan.total_cost.toFixed(2)} TL
                                            </div>
                                            <div style={{ fontSize: '0.875rem', color: '#991b1b' }}>Toplam Maliyet</div>
                                        </div>
                                    </div>

                                    <div className="card" style={{ background: '#f9fafb' }}>
                                        <h3 style={{ marginBottom: '1rem' }}>💰 Maliyet Detayları</h3>
                                        <div className="grid grid-3">
                                            <div>
                                                <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Yakıt Maliyeti</div>
                                                <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{selectedPlan.total_fuel_cost.toFixed(2)} TL</div>
                                            </div>
                                            <div>
                                                <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Kiralama Maliyeti</div>
                                                <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{selectedPlan.total_rental_cost.toFixed(2)} TL</div>
                                            </div>
                                            <div>
                                                <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Optimizasyon Tipi</div>
                                                <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>
                                                    {selectedPlan.optimization_type === 'unlimited' ? '♾️ Sınırsız' : '🔒 Sınırlı'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}

            {/* Map Tab */}
            {activeTab === 'map' && (
                <div className="card">
                    <h2 className="card-header">🗺️ Rota Haritası</h2>
                    {selectedPlan ? (
                        <>
                            <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                                <strong>Plan #{selectedPlan.id}</strong> - {selectedPlan.name}<br />
                                OSRM ile hesaplanmış gerçek yol rotaları gösteriliyor.
                            </p>
                            <RouteMap planId={selectedPlan.id} />
                        </>
                    ) : (
                        <div className="alert alert-info">
                            <strong>ℹ️ Görüntülenecek rota yok!</strong><br />
                            Önce bir optimizasyon yapın.
                        </div>
                    )}
                </div>
            )}

            {/* All Cargos Tab */}
            {activeTab === 'cargos' && (
                <div className="card">
                    <h2 className="card-header">📦 Tüm Kargo Siparişleri</h2>

                    <div className="grid grid-3 mb-3">
                        <div className="card" style={{ background: '#fef3c7', padding: '1rem' }}>
                            <div style={{ fontSize: '1.5rem', fontWeight: '700', color: '#92400e' }}>{pendingCargos.length}</div>
                            <div style={{ fontSize: '0.875rem', color: '#92400e' }}>Bekleyen</div>
                        </div>
                        <div className="card" style={{ background: '#dbeafe', padding: '1rem' }}>
                            <div style={{ fontSize: '1.5rem', fontWeight: '700', color: '#1e40af' }}>{assignedCargos.length}</div>
                            <div style={{ fontSize: '0.875rem', color: '#1e40af' }}>Atanan</div>
                        </div>
                        <div className="card" style={{ background: '#d1fae5', padding: '1rem' }}>
                            <div style={{ fontSize: '1.5rem', fontWeight: '700', color: '#065f46' }}>{allCargos.length}</div>
                            <div style={{ fontSize: '0.875rem', color: '#065f46' }}>Toplam</div>
                        </div>
                    </div>

                    {allCargos.length === 0 ? (
                        <div className="alert alert-info">
                            <strong>ℹ️ Henüz kargo yok!</strong><br />
                            "İş Akışı" sekmesinden bir senaryo yükleyin.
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
                                        <th>Oluşturulma</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {allCargos.map(cargo => (
                                        <tr key={cargo.id}>
                                            <td>#{cargo.id}</td>
                                            <td>{cargo.station?.name || 'N/A'}</td>
                                            <td>{cargo.weight_kg} kg</td>
                                            <td>{cargo.cargo_count}</td>
                                            <td>
                                                <span className={`badge ${cargo.status === 'pending' ? 'badge-warning' :
                                                        cargo.status === 'assigned' ? 'badge-info' :
                                                            cargo.status === 'delivered' ? 'badge-success' : 'badge-danger'
                                                    }`}>
                                                    {cargo.status === 'pending' ? 'Bekliyor' :
                                                        cargo.status === 'assigned' ? 'Atandı' :
                                                            cargo.status === 'delivered' ? 'Teslim' : 'Reddedildi'}
                                                </span>
                                            </td>
                                            <td>{new Date(cargo.created_at).toLocaleDateString('tr-TR')}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default AdminDashboard;
