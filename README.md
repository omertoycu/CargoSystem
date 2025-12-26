# Kocaeli Üniversitesi Kargo Yönetim Sistemi

Kocaeli'nin ilçelerinden Kocaeli Üniversitesi'ne gelen kargo araçları için yük ve rota planlaması yapan web uygulaması.

## Özellikler

### Yönetici Paneli
- ✅ İstasyon yönetimi (ekleme, güncelleme, silme)
- ✅ Araç yönetimi
- ✅ Rota optimizasyonu (sınırsız/sınırlı araç)
- ✅ Senaryo simülasyonu (tek tıkla yükleme)
- ✅ Harita üzerinde tüm araç rotalarını görüntüleme
- ✅ Maliyet raporları ve özet tablolar
- ✅ Kullanıcı listesi ve kargo atamaları

### Kullanıcı Paneli
- ✅ Kargo gönderimi
- ✅ İstasyon seçimi
- ✅ Kargo durumu takibi
- ✅ Atanan araç ve rota bilgisi
- ✅ Harita üzerinde rota görüntüleme

### Optimizasyon Algoritmaları
- ✅ **Sınırsız Araç Problemi**: Minimum maliyetle kaç araç ile taşıma tamamlanabilir?
- ✅ **Sınırlı Araç Problemi**: Maksimum kargo ile minimum maliyet
- ✅ Clarke-Wright Savings algoritması
- ✅ Greedy heuristic yaklaşımı
- ✅ Nearest Neighbor rota optimizasyonu

## Teknoloji Stack

### Backend
- FastAPI (Python)
- MySQL
- SQLAlchemy ORM
- JWT Authentication
- Pydantic validation

### Frontend
- React 18
- Vite
- React Router
- Leaflet.js (harita)
- Axios
- Recharts (grafikler)

## Kurulum

### 1. Veritabanı Kurulumu

MySQL'i çalıştırın ve veritabanını oluşturun:

```bash
mysql -u root -p < database/schema.sql
```

### 2. Backend Kurulumu

```bash
cd backend
pip install -r requirements.txt
```

`.env` dosyasını düzenleyin:
```
DATABASE_URL=mysql+pymysql://root:YOUR_PASSWORD@localhost:3306/cargo_system
```

Backend'i çalıştırın:
```bash
python main.py
```

Backend şu adreste çalışacak: http://localhost:8000
API Dokümantasyonu: http://localhost:8000/docs

### 3. Frontend Kurulumu

```bash
cd frontend
npm install
npm run dev
```

Frontend şu adreste çalışacak: http://localhost:5173

## Varsayılan Giriş Bilgileri

**Yönetici:**
- Kullanıcı adı: `admin`
- Şifre: `admin123`

## Kullanım

### 1. Senaryo Yükleme (Yönetici)

1. Yönetici olarak giriş yapın
2. "Senaryolar" sayfasına gidin
3. 4 hazır senaryodan birini seçin ve "Yükle" butonuna tıklayın
4. Kargo siparişleri otomatik olarak oluşturulur

### 2. Rota Optimizasyonu (Yönetici)

1. "Rota Planlama" sayfasına gidin
2. Optimizasyon tipini seçin:
   - **Sınırsız Araç**: Tüm kargoları minimum maliyetle taşı
   - **Sınırlı Araç**: Mevcut araçlarla maksimum kargo taşı
3. "Optimizasyon Başlat" butonuna tıklayın
4. Sonuçları harita ve tablolarda görüntüleyin

### 3. Kargo Gönderimi (Kullanıcı)

1. Kullanıcı olarak giriş yapın veya kayıt olun
2. "Kargo Gönder" sayfasına gidin
3. İstasyon seçin ve kargo bilgilerini girin
4. "Gönder" butonuna tıklayın
5. Kargonuz yönetici tarafından rotaya atandığında bildirim alırsınız

## Proje Yapısı

```
CargoSystem/
├── database/
│   └── schema.sql              # MySQL veritabanı şeması
├── backend/
│   ├── app/
│   │   ├── routers/           # API endpoint'leri
│   │   ├── models.py          # Veritabanı modelleri
│   │   ├── schemas.py         # Pydantic şemaları
│   │   ├── auth.py            # Kimlik doğrulama
│   │   ├── database.py        # Veritabanı bağlantısı
│   │   └── optimization.py    # Rota optimizasyon algoritmaları
│   ├── main.py                # FastAPI uygulaması
│   ├── requirements.txt       # Python bağımlılıkları
│   └── .env                   # Ortam değişkenleri
└── frontend/
    ├── src/
    │   ├── components/        # React bileşenleri
    │   ├── pages/             # Sayfa bileşenleri
    │   ├── services/          # API servisleri
    │   ├── context/           # React context
    │   └── App.jsx            # Ana uygulama
    ├── package.json
    └── vite.config.js
```

## Senaryolar

### Senaryo 1: Dengeli Dağılım
- Toplam: 113 kargo, 1445 kg
- Tüm ilçelerde kargo var
- Mevcut araçlar yeterli

### Senaryo 2: Dengesiz Dağılım
- Toplam: 118 kargo, 905 kg
- Sadece bazı ilçelerde kargo var
- Rota optimizasyonu kritik

### Senaryo 3: Kapasite Aşımı
- Toplam: 17 kargo, 2700 kg
- Mevcut kapasite yetersiz
- Ek araç kiralama gerekli

### Senaryo 4: Uzak İlçeler
- Toplam: 88 kargo, 1150 kg
- Uzak ilçelere kargo var
- Mesafe optimizasyonu önemli

## API Endpoints

### Authentication
- `POST /api/auth/login` - Giriş yap
- `POST /api/auth/register` - Kayıt ol
- `GET /api/auth/me` - Mevcut kullanıcı bilgisi

### Stations (Admin)
- `GET /api/stations` - İstasyonları listele
- `POST /api/stations` - İstasyon ekle
- `PUT /api/stations/{id}` - İstasyon güncelle
- `DELETE /api/stations/{id}` - İstasyon sil

### Vehicles (Admin)
- `GET /api/vehicles` - Araçları listele
- `POST /api/vehicles` - Araç ekle
- `PUT /api/vehicles/{id}` - Araç güncelle
- `DELETE /api/vehicles/{id}` - Araç sil

### Cargo
- `GET /api/cargo` - Kargo siparişlerini listele
- `POST /api/cargo` - Kargo siparişi oluştur
- `GET /api/cargo/my-route/info` - Kullanıcının rota bilgisi

### Routes (Admin)
- `POST /api/routes/optimize` - Rota optimizasyonu çalıştır
- `GET /api/routes/plans` - Rota planlarını listele
- `GET /api/routes/plans/{id}` - Plan detayları
- `GET /api/routes/plans/{id}/summary` - Plan özeti

### Scenarios (Admin)
- `GET /api/scenarios/predefined` - 4 hazır senaryoyu getir
- `POST /api/scenarios/load/{id}` - Senaryoyu yükle

### Map
- `GET /api/map/stations` - İstasyon koordinatları
- `GET /api/map/routes/{plan_id}` - Rota görselleştirme verileri

## Geliştirme Notları

- Yol maliyeti: 1 birim/km
- Başlangıç araçları: 3 adet (500kg, 750kg, 1000kg)
- Kiralık araç maliyeti: 200 birim (500kg kapasiteli)
- Tüm parametreler değiştirilebilir

## Lisans

Bu proje Kocaeli Üniversitesi için geliştirilmiştir.
