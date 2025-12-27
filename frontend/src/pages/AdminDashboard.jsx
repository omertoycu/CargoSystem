import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { scenariosAPI, routesAPI, stationsAPI, vehiclesAPI, cargoAPI, adminAPI } from '../services/api';
import { Play, BarChart3, MapPin, Truck, Package, DollarSign, Map, Users, Trash2, RefreshCw, Plus } from 'lucide-react';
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
    const [parameters, setParameters] = useState({
        fuel_cost_per_km: '1.0',
        rental_vehicle_capacity: '500',
        rental_vehicle_cost: '200'
    });
    const [newStation, setNewStation] = useState({ name: '', latitude: '', longitude: '' });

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

            // Auto-select latest plan with full details
            if (plansRes.data.length > 0) {
                loadPlanDetails(plansRes.data[0].id);
            }
        } catch (error) {
            console.error('Veri yükleme hatası:', error);
        } finally {
            setLoading(false)
        }
    };

    const loadPlanDetails = async (planId) => {
        try {
            const response = await routesAPI.getPlan(planId);
            setSelectedPlan(response.data);
        } catch (error) {
            console.error('Plan detayları yüklenemedi:', error);
            // Fallback to basic plan data
            const basicPlan = routePlans.find(p => p.id === planId);
            if (basicPlan) setSelectedPlan(basicPlan);
        }
    };

    const handleResetCargo = async () => {
        if (!confirm('TÜM KARGOLARI SİLMEK İSTEDİĞİNİZDEN EMİN MİSİNİZ?\n\nBu işlem geri alınamaz!')) {
            return;
        }

        try {
            const response = await adminAPI.resetCargo();
            alert(`✅ Başarılı!\n\n${response.data.deleted_count} kargo silindi.\n\nSistem sıfırlandı.`);
            loadData();
        } catch (error) {
            alert('❌ Hata: ' + (error.response?.data?.detail || 'Kargolar silinemedi'));
        }
    };

    const handleLoadScenario = async (scenarioId, scenarioName) => {
        if (!confirm(`"${scenarioName}" senaryosunu yüklemek istediğinizden emin misiniz?\n\nMevcut tüm kargolar silinecek ve yeni kargolar oluşturulacak.`)) {
            return;
        }

        try {
            const response = await scenariosAPI.load(scenarioId);
            alert(`✅ Başarılı!\n\n${response.data.cargo_orders_created} kargo siparişi oluşturuldu.\n\nŞimdi "Optimizasyon" sekmesine geçip optimizasyon yapabilirsiniz.`);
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

        setLoading(true);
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
        } finally {
            setLoading(false);
        }
    };

    const handleAddStation = async () => {
        if (!newStation.name || !newStation.latitude || !newStation.longitude) {
            alert('Lütfen tüm alanları doldurun');
            return;
        }

        try {
            await stationsAPI.create(newStation);
            alert('✅ İstasyon başarıyla eklendi!\nMesafeler hesaplanıyor...');
            setNewStation({ name: '', latitude: '', longitude: '' });
            loadData(); // Refresh list
        } catch (error) {
            alert('❌ Hata: ' + (error.response?.data?.detail || 'Station eklenemedi'));
        }
    };

    const handleDeleteStation = async (id, name) => {
        if (!confirm(`"${name}" istasyonunu silmek istediğinizden emin misiniz?`)) {
            return;
        }

        try {
            await stationsAPI.delete(id);
            alert('✅ İstasyon silindi');
            loadData();
        } catch (error) {
            alert('❌ Hata: ' + (error.response?.data?.detail || 'Silme işlemi başarısız'));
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
            <div className="flex-between mb-3">
                <h1>🎯 Admin Kontrol Paneli</h1>
                <button
                    onClick={handleResetCargo}
                    className="btn"
                    style={{ background: '#ef4444', color: 'white' }}
                    title="Tüm kargoları sil ve sistemi sıfırla"
                >
                    <Trash2 size={18} />
                    Tüm Kargoları Sil
                </button>
            </div>


            <div className="grid grid-4 mb-3">
                <div className="stats-card" style={{ background: 'linear-gradient(135deg, #667eea, #764ba2)' }}>
                    <div className="stats-value">{stations.length}</div>
                    <div className="stats-label">İstasyon</div>
                </div>
                <div className="stats-card" style={{ background: 'linear-gradient(135deg, #f093fb, #f5576c)' }}>
                    <div className="stats-value">
                        {vehicles.filter(v => v.is_owned).length}
                        <span style={{ fontSize: '0.5em', opacity: 0.8, marginLeft: '5px' }}>
                            (+{vehicles.filter(v => !v.is_owned).length} Kiralık)
                        </span>
                    </div>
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
                    <button
                        onClick={() => setActiveTab('settings')}
                        className={`btn ${activeTab === 'settings' ? 'btn-primary' : 'btn-outline'}`}
                    >
                        ⚙️ Ayarlar
                    </button>
                </div>
            </div>


            {activeTab === 'workflow' && (
                <div className="card">
                    <h2 className="card-header">📋 Admin İş Akışı</h2>

                    <div style={{ background: '#f0f9ff', padding: '1.5rem', borderRadius: '0.5rem', marginBottom: '2rem', border: '2px solid #3b82f6' }}>
                        <h3 style={{ color: '#1e40af', marginBottom: '1rem' }}>🎯 Admin Görevleri:</h3>
                        <ol style={{ paddingLeft: '1.5rem', lineHeight: '2' }}>
                            <li><strong>Kullanıcı Kargolarını İzle:</strong> Kullanıcılar kargo gönderir, siz "Tüm Kargolar" sekmesinde görebilirsiniz</li>
                            <li><strong>Optimizasyon Yap:</strong> Bekleyen kargolar için "Optimizasyon" sekmesinde rota planlaması yapın</li>
                            <li><strong>Sonuçları İncele:</strong> "Sonuçlar" sekmesinde detaylı raporları görün</li>
                            <li><strong>Haritada Kontrol:</strong> "Harita" sekmesinde tüm araç rotalarını görselleştirin</li>
                            <li><strong>İstasyon Yönetimi:</strong> Gerekirse yeni istasyon ekleyin veya düzenleyin</li>
                        </ol>
                    </div>

                    <div className="grid grid-2">

                        <div className="card" style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white' }}>
                            <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', color: 'white' }}>✅ Gerçek Sistem</h3>
                            <p style={{ fontSize: '0.875rem', marginBottom: '1rem', opacity: 0.9 }}>
                                Kullanıcılar kendi kargolarını gönderir
                            </p>

                            <div style={{ background: 'rgba(255,255,255,0.15)', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1rem' }}>
                                <div className="flex-between mb-1">
                                    <span>Bekleyen Kargo:</span>
                                    <strong>{pendingCargos.length} adet</strong>
                                </div>
                                <div className="flex-between mb-1">
                                    <span>Atanan Kargo:</span>
                                    <strong>{assignedCargos.length} adet</strong>
                                </div>
                                <div className="flex-between">
                                    <span>Toplam:</span>
                                    <strong>{allCargos.length} adet</strong>
                                </div>
                            </div>

                            <p style={{ fontSize: '0.875rem', opacity: 0.9 }}>
                                💡 Kullanıcılar kendi panellerinden kargo gönderir. Siz burada tüm kargoları görüp optimizasyon yaparsınız.
                            </p>
                        </div>


                        <div className="card" style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: 'white' }}>
                            <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', color: 'white' }}>🧪 Test Senaryoları</h3>
                            <p style={{ fontSize: '0.875rem', marginBottom: '1rem', opacity: 0.9 }}>
                                Sistemi test etmek için hazır senaryolar
                            </p>

                            <div style={{ background: 'rgba(255,255,255,0.15)', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1rem' }}>
                                <div style={{ fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                                    ⚠️ Senaryolar sadece test amaçlıdır
                                </div>
                                <div style={{ fontSize: '0.875rem' }}>
                                    Gerçek sistemde kullanıcılar kendi kargolarını gönderir
                                </div>
                            </div>

                            <details style={{ marginBottom: '1rem' }}>
                                <summary style={{ cursor: 'pointer', fontWeight: '500', marginBottom: '0.5rem' }}>
                                    📦 Mevcut Senaryolar ({scenarios.length})
                                </summary>
                                <div style={{ background: 'rgba(255,255,255,0.1)', padding: '0.75rem', borderRadius: '0.5rem', maxHeight: '200px', overflowY: 'auto' }}>
                                    {scenarios.map(scenario => (
                                        <div key={scenario.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid rgba(255,255,255,0.2)' }}>
                                            <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>{scenario.name}</div>
                                            <div style={{ fontSize: '0.75rem', opacity: 0.9 }}>{scenario.description}</div>
                                            <button
                                                onClick={() => handleLoadScenario(scenario.id, scenario.name)}
                                                className="btn btn-secondary"
                                                style={{ marginTop: '0.5rem', fontSize: '0.75rem', padding: '0.25rem 0.5rem', background: 'white', color: '#f59e0b' }}
                                            >
                                                Yükle
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </details>
                        </div>
                    </div>
                </div>
            )}


            {activeTab === 'optimize' && (
                <div className="card">
                    <h2 className="card-header">⚡ Rota Optimizasyonu</h2>

                    {pendingCargos.length === 0 ? (
                        <div className="alert alert-info">
                            <strong>ℹ️ Bekleyen kargo yok!</strong><br />
                            Önce "İş Akışı" sekmesinden bir senaryo yükleyin veya kullanıcıların kargo göndermesini bekleyin.
                        </div>
                    ) : (
                        <>
                            <div className="alert alert-success">
                                <strong>✅ {pendingCargos.length} bekleyen kargo var!</strong><br />
                                Optimizasyon yapmaya hazırsınız. Gerçek yol mesafeleri kullanılacak (OSRM).
                            </div>


                            <div style={{
                                background: 'linear-gradient(135deg, #1e3a5f, #2d5a87)',
                                color: 'white',
                                padding: '1.25rem',
                                borderRadius: '0.75rem',
                                marginBottom: '1.5rem',
                                border: '1px solid rgba(255,255,255,0.2)'
                            }}>
                                <h4 style={{ marginBottom: '0.75rem', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    🧠 Kullanılan Sezgisel Algoritma
                                </h4>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', fontSize: '0.875rem' }}>
                                    <div style={{ background: 'rgba(255,255,255,0.1)', padding: '0.75rem', borderRadius: '0.5rem' }}>
                                        <strong style={{ color: '#60a5fa' }}>📍 Nearest Neighbor</strong>
                                        <div style={{ opacity: 0.9, marginTop: '0.25rem' }}>En yakın komşu rota optimizasyonu</div>
                                    </div>
                                    <div style={{ background: 'rgba(255,255,255,0.1)', padding: '0.75rem', borderRadius: '0.5rem' }}>
                                        <strong style={{ color: '#34d399' }}>📦 Greedy Allocation</strong>
                                        <div style={{ opacity: 0.9, marginTop: '0.25rem' }}>Açgözlü kapasite ataması</div>
                                    </div>
                                    <div style={{ background: 'rgba(255,255,255,0.1)', padding: '0.75rem', borderRadius: '0.5rem' }}>
                                        <strong style={{ color: '#fbbf24' }}>🛣️ OSRM Routing</strong>
                                        <div style={{ opacity: 0.9, marginTop: '0.25rem' }}>Gerçek yol mesafesi</div>
                                    </div>
                                </div>
                                <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(255,255,255,0.05)', borderRadius: '0.5rem', fontSize: '0.8rem' }}>
                                    <span style={{ color: '#86efac' }}>✓</span> Brute-force yerine sezgisel yaklaşım kullanılır
                                    <span style={{ margin: '0 0.75rem', opacity: 0.5 }}>|</span>
                                    <span style={{ color: '#86efac' }}>✓</span> O(n²) karmaşıklık - hızlı sonuç
                                    <span style={{ margin: '0 0.75rem', opacity: 0.5 }}>|</span>
                                    <span style={{ color: '#86efac' }}>✓</span> Büyük veri setleriyle ölçeklenebilir
                                </div>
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
                                        <li>✅ Gerçek yol mesafesi (OSRM)</li>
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
                                        <li>✅ Gerçek yol mesafesi (OSRM)</li>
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
                                        const planId = parseInt(e.target.value);
                                        if (planId) loadPlanDetails(planId);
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
                                            <div style={{ fontSize: '0.875rem', color: '#92400e' }}>Toplam Mesafe (Gerçek Yol)</div>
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


                                    {selectedPlan.vehicle_routes && selectedPlan.vehicle_routes.length > 0 && (
                                        <div className="card" style={{ background: '#f9fafb', marginTop: '1rem' }}>
                                            <h3 style={{ marginBottom: '1rem' }}>🚛 Araç Bazlı Detaylar</h3>
                                            <div className="table-container">
                                                <table className="table">
                                                    <thead>
                                                        <tr>
                                                            <th>Araç</th>
                                                            <th>Atanan İlçeler</th>
                                                            <th>Mesafe</th>
                                                            <th>Ağırlık</th>
                                                            <th>Kapasite</th>
                                                            <th>Kargo</th>
                                                            <th>Yakıt</th>
                                                            <th>Kiralama</th>
                                                            <th>Toplam</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {selectedPlan.vehicle_routes.map((route, idx) => (
                                                            <tr key={route.id || idx}>
                                                                <td>
                                                                    <strong>{route.vehicle_name || `Araç ${idx + 1}`}</strong>
                                                                    {route.rental_cost > 0 && (
                                                                        <span className="badge badge-warning" style={{ marginLeft: '0.5rem' }}>Kiralık</span>
                                                                    )}
                                                                </td>
                                                                <td>
                                                                    {route.route_order && route.route_order.length > 0 ? (
                                                                        <div style={{ fontSize: '0.8rem' }}>
                                                                            {route.route_order.map((stationId, i) => {
                                                                                const station = stations.find(s => s.id === stationId);
                                                                                return (
                                                                                    <span key={stationId}>
                                                                                        {station?.name || `ID:${stationId}`}
                                                                                        {i < route.route_order.length - 1 && ' → '}
                                                                                    </span>
                                                                                );
                                                                            })}
                                                                            <span style={{ color: '#059669', fontWeight: '600' }}> → Umuttepe</span>
                                                                        </div>
                                                                    ) : 'N/A'}
                                                                </td>
                                                                <td><strong>{route.total_distance_km?.toFixed(2) || 0} km</strong></td>
                                                                <td>{route.total_weight_kg?.toFixed(1) || 0} kg</td>
                                                                <td>
                                                                    {(() => {
                                                                        // Check if rental by rental_cost
                                                                        const isRental = route.rental_cost > 0;
                                                                        let capacity;
                                                                        if (isRental) {
                                                                            capacity = 500; // Rental vehicle capacity
                                                                        } else {
                                                                            const vehicle = vehicles.find(v => v.id === route.vehicle_id);
                                                                            capacity = vehicle?.capacity_kg || 500;
                                                                        }
                                                                        let usage = Math.min(100, (route.total_weight_kg / capacity * 100)).toFixed(0);
                                                                        const color = usage >= 80 ? '#059669' : usage >= 50 ? '#f59e0b' : '#ef4444';
                                                                        return <span style={{ color, fontWeight: '600' }}>{usage}%</span>;
                                                                    })()}
                                                                </td>
                                                                <td>{route.total_cargo_count || 0}</td>
                                                                <td style={{ color: '#2563eb' }}>{route.fuel_cost?.toFixed(2) || 0} TL</td>
                                                                <td style={{ color: route.rental_cost > 0 ? '#dc2626' : '#666' }}>
                                                                    {route.rental_cost?.toFixed(2) || 0} TL
                                                                </td>
                                                                <td><strong style={{ color: '#059669' }}>{route.total_cost?.toFixed(2) || 0} TL</strong></td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                    <tfoot>
                                                        <tr style={{ background: '#e5e7eb', fontWeight: '700' }}>
                                                            <td>TOPLAM</td>
                                                            <td>{selectedPlan.vehicle_routes.length} araç kullanıldı</td>
                                                            <td>{selectedPlan.total_distance_km?.toFixed(2)} km</td>
                                                            <td>{selectedPlan.total_cargo_weight?.toFixed(1)} kg</td>
                                                            <td>{selectedPlan.total_cargo_count}</td>
                                                            <td style={{ color: '#2563eb' }}>{selectedPlan.total_fuel_cost?.toFixed(2)} TL</td>
                                                            <td style={{ color: selectedPlan.total_rental_cost > 0 ? '#dc2626' : '#666' }}>
                                                                {selectedPlan.total_rental_cost?.toFixed(2)} TL
                                                            </td>
                                                            <td><strong style={{ color: '#059669', fontSize: '1.1rem' }}>{selectedPlan.total_cost?.toFixed(2)} TL</strong></td>
                                                        </tr>
                                                    </tfoot>
                                                </table>
                                            </div>
                                        </div>
                                    )}


                                    <div className="card" style={{
                                        background: 'linear-gradient(135deg, #0f172a, #1e293b)',
                                        color: 'white',
                                        marginTop: '1rem'
                                    }}>
                                        <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                            🎯 Optimizasyon Mantığı
                                        </h3>

                                        <div className="grid grid-2" style={{ gap: '1rem', marginBottom: '1rem' }}>
                                            <div style={{ background: 'rgba(255,255,255,0.1)', padding: '1rem', borderRadius: '0.5rem' }}>
                                                <div style={{ fontWeight: '600', color: '#60a5fa', marginBottom: '0.5rem' }}>
                                                    📊 Kullanılan Algoritma
                                                </div>
                                                <ul style={{ paddingLeft: '1.25rem', fontSize: '0.875rem', lineHeight: '1.8' }}>
                                                    <li><strong>Nearest Neighbor:</strong> En yakın komşu rota optimizasyonu</li>
                                                    <li><strong>Greedy Allocation:</strong> Kapasite bazlı açgözlü atama</li>
                                                    <li><strong>Geographic Clustering:</strong> Yakın ilçeleri gruplama</li>
                                                </ul>
                                            </div>

                                            <div style={{ background: 'rgba(255,255,255,0.1)', padding: '1rem', borderRadius: '0.5rem' }}>
                                                <div style={{ fontWeight: '600', color: '#34d399', marginBottom: '0.5rem' }}>
                                                    💡 Neden Bu Yapılandırma?
                                                </div>
                                                <ul style={{ paddingLeft: '1.25rem', fontSize: '0.875rem', lineHeight: '1.8' }}>
                                                    <li>Maliyet minimize edildi (yakıt + kiralama)</li>
                                                    <li>İlçeler mesafeye göre araçlara atandı</li>
                                                    <li>{selectedPlan.vehicles_used} araç en düşük toplam maliyeti sağladı</li>
                                                </ul>
                                            </div>
                                        </div>

                                        <div style={{ background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '0.5rem' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', fontSize: '0.875rem' }}>
                                                <div>
                                                    <span style={{ color: '#fbbf24' }}>⚡ Karmaşıklık:</span>
                                                    <span style={{ marginLeft: '0.5rem' }}>O(n²) - Sezgisel</span>
                                                </div>
                                                <div>
                                                    <span style={{ color: '#fbbf24' }}>📍 Mesafe Kaynağı:</span>
                                                    <span style={{ marginLeft: '0.5rem' }}>OSRM (Gerçek Yol)</span>
                                                </div>
                                                <div>
                                                    <span style={{ color: '#fbbf24' }}>🎯 Hedef:</span>
                                                    <span style={{ marginLeft: '0.5rem' }}>Minimum toplam maliyet</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(34, 197, 94, 0.2)', borderRadius: '0.5rem', borderLeft: '4px solid #22c55e' }}>
                                            <span style={{ fontWeight: '600' }}>✓ Brute-force kullanılmadı</span>
                                            <span style={{ marginLeft: '1rem', opacity: 0.9 }}>- Sezgisel yaklaşım ile hızlı ve etkili sonuç</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}


            {activeTab === 'map' && (
                <div className="card">
                    <h2 className="card-header">🗺️ Rota Haritası</h2>
                    {selectedPlan ? (
                        <>
                            <div style={{ background: '#f0f9ff', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1.5rem', border: '1px solid #3b82f6' }}>
                                <strong>Plan #{selectedPlan.id}</strong> - {selectedPlan.name}<br />
                                <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                                    OSRM ile hesaplanmış gerçek yol rotaları gösteriliyor. Her rota üzerine tıklayarak detaylı bilgi alabilirsiniz.
                                </span>
                            </div>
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
                            "İş Akışı" sekmesinden bir senaryo yükleyin veya kullanıcıların kargo göndermesini bekleyin.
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


            {activeTab === 'settings' && (
                <div className="card">
                    <h2 className="card-header">⚙️ Sistem Parametreleri</h2>

                    <div style={{ background: '#f0f9ff', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1.5rem' }}>
                        <p style={{ margin: 0, color: '#1e40af' }}>
                            <strong>ℹ️ Not:</strong> Bu parametreler optimizasyon hesaplamalarında kullanılır.
                        </p>
                    </div>

                    <div className="grid grid-3" style={{ gap: '1.5rem' }}>
                        <div className="form-group">
                            <label>💰 Yakıt Maliyeti (TL/km)</label>
                            <input
                                type="number"
                                step="0.1"
                                min="0"
                                value={parameters.fuel_cost_per_km}
                                onChange={(e) => setParameters({ ...parameters, fuel_cost_per_km: e.target.value })}
                                className="form-control"
                            />
                            <small style={{ color: '#666' }}>Km başına yakıt maliyeti</small>
                        </div>

                        <div className="form-group">
                            <label>🚛 Kiralık Araç Kapasitesi (kg)</label>
                            <input
                                type="number"
                                step="50"
                                min="100"
                                value={parameters.rental_vehicle_capacity}
                                onChange={(e) => setParameters({ ...parameters, rental_vehicle_capacity: e.target.value })}
                                className="form-control"
                            />
                            <small style={{ color: '#666' }}>Kiralanan araçların kapasitesi</small>
                        </div>

                        <div className="form-group">
                            <label>💵 Kiralık Araç Maliyeti (TL)</label>
                            <input
                                type="number"
                                step="10"
                                min="0"
                                value={parameters.rental_vehicle_cost}
                                onChange={(e) => setParameters({ ...parameters, rental_vehicle_cost: e.target.value })}
                                className="form-control"
                            />
                            <small style={{ color: '#666' }}>Araç kiralama ücreti</small>
                        </div>
                    </div>

                    <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
                        <button
                            onClick={async () => {
                                try {
                                    await adminAPI.updateParameters(parameters);
                                    alert('✅ Parametreler kaydedildi!');
                                } catch (error) {
                                    alert('❌ Hata: ' + (error.response?.data?.detail || 'Parametreler kaydedilemedi'));
                                }
                            }}
                            className="btn btn-primary"
                        >
                            💾 Kaydet
                        </button>
                        <button
                            onClick={async () => {
                                try {
                                    const response = await adminAPI.getParameters();
                                    setParameters({
                                        fuel_cost_per_km: response.data.fuel_cost_per_km?.value || '1.0',
                                        rental_vehicle_capacity: response.data.rental_vehicle_capacity?.value || '500',
                                        rental_vehicle_cost: response.data.rental_vehicle_cost?.value || '200'
                                    });
                                } catch (error) {
                                    console.error('Parametreler yüklenemedi:', error);
                                }
                            }}
                            className="btn btn-outline"
                        >
                            🔄 Yenile
                        </button>
                    </div>

                    <div style={{ marginTop: '2rem', padding: '1rem', background: '#f8fafc', borderRadius: '0.5rem' }}>
                        <h4 style={{ marginBottom: '1rem' }}>📋 Mevcut Araçlar</h4>
                        <div className="table-container">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Araç</th>
                                        <th>Kapasite</th>
                                        <th>Tip</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {vehicles.filter(v => v.is_owned).map(v => (
                                        <tr key={v.id}>
                                            <td>{v.name}</td>
                                            <td>{v.capacity_kg} kg</td>
                                            <td><span className="badge badge-success">Sahip</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <p style={{ marginTop: '1rem', color: '#666', fontSize: '0.875rem' }}>
                            Toplam kapasite: <strong>{vehicles.filter(v => v.is_owned).reduce((sum, v) => sum + v.capacity_kg, 0)} kg</strong>
                        </p>

                    </div>


                    <div style={{ marginTop: '2rem', padding: '1rem', background: '#fff', borderRadius: '0.5rem', border: '1px solid #e2e8f0' }}>
                        <h4 style={{ marginBottom: '1rem', color: '#1e40af' }}>📍 İstasyon Yönetimi</h4>


                        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '1rem', marginBottom: '1.5rem', alignItems: 'end' }}>
                            <div className="form-group">
                                <label>İstasyon Adı</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    placeholder="Örn: Yeni İlçe"
                                    value={newStation.name}
                                    onChange={e => setNewStation({ ...newStation, name: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label>Enlem (Latitude)</label>
                                <input
                                    type="number"
                                    className="form-control"
                                    placeholder="40.xxxx"
                                    step="0.000001"
                                    value={newStation.latitude}
                                    onChange={e => setNewStation({ ...newStation, latitude: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label>Boylam (Longitude)</label>
                                <input
                                    type="number"
                                    className="form-control"
                                    placeholder="29.xxxx"
                                    step="0.000001"
                                    value={newStation.longitude}
                                    onChange={e => setNewStation({ ...newStation, longitude: e.target.value })}
                                />
                            </div>
                            <button className="btn btn-primary" onClick={handleAddStation}>
                                <Plus size={18} /> Ekle
                            </button>
                        </div>


                        <div className="table-container" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>İstasyon Adı</th>
                                        <th>Koordinatlar</th>
                                        <th>Durum</th>
                                        <th>İşlem</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {stations.map(station => (
                                        <tr key={station.id}>
                                            <td>#{station.id}</td>
                                            <td>{station.name}</td>
                                            <td>{Number(station.latitude).toFixed(4)}, {Number(station.longitude).toFixed(4)}</td>
                                            <td>
                                                <span className={`badge ${station.is_active ? 'badge-success' : 'badge-danger'}`}>
                                                    {station.is_active ? 'Aktif' : 'Pasif'}
                                                </span>
                                            </td>
                                            <td>
                                                <button
                                                    className="btn btn-sm btn-outline-danger"
                                                    title="Sil"
                                                    onClick={() => handleDeleteStation(station.id, station.name)}
                                                    disabled={!station.is_active} // Optional: Prevent deleting system stations if needed, but requirements say "delete button needed"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
};

export default AdminDashboard;
