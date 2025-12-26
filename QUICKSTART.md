# Hızlı Başlangıç Kılavuzu

## Adım 1: Veritabanını Oluştur

MySQL'de veritabanını oluşturun:

```bash
mysql -u root -p
```

Sonra SQL dosyasını çalıştırın:

```sql
source C:/Users/omerf/PycharmProjects/CargoSystem/database/schema.sql
```

Veya doğrudan:

```bash
mysql -u root -p < C:/Users/omerf/PycharmProjects/CargoSystem/database/schema.sql
```

## Adım 2: Backend'i Başlat

```bash
cd C:/Users/omerf/PycharmProjects/CargoSystem/backend
pip install -r requirements.txt
python main.py
```

Backend çalışıyor mu kontrol edin: http://localhost:8000/docs

## Adım 3: Frontend'i Başlat

Yeni bir terminal açın:

```bash
cd C:/Users/omerf/PycharmProjects/CargoSystem/frontend
npm install
npm run dev
```

Frontend çalışıyor mu kontrol edin: http://localhost:5173

## Adım 4: Giriş Yap

**Yönetici Girişi:**
- Kullanıcı adı: `admin`
- Şifre: `admin123`

## Adım 5: Senaryo Test Et

1. Yönetici paneline giriş yapın
2. "Senaryolar" menüsüne gidin
3. "Senaryo 1" için "Yükle" butonuna tıklayın
4. "Rota Planlama" menüsüne gidin
5. "Sınırsız Araç" seçin ve "Optimizasyon Başlat" butonuna tıklayın
6. Sonuçları harita ve tablolarda görüntüleyin

## Sorun Giderme

### Backend çalışmıyor
- MySQL'in çalıştığından emin olun
- `.env` dosyasındaki veritabanı bilgilerini kontrol edin
- `pip install -r requirements.txt` komutunu tekrar çalıştırın

### Frontend çalışmıyor
- Node.js'in kurulu olduğundan emin olun
- `npm install` komutunu tekrar çalıştırın
- Backend'in çalıştığından emin olun (http://localhost:8000)

### Veritabanı hatası
- MySQL kullanıcı adı ve şifresini kontrol edin
- `cargo_system` veritabanının oluşturulduğundan emin olun
- SQL dosyasını tekrar çalıştırın

## Önemli Notlar

- Backend port: 8000
- Frontend port: 5173
- Veritabanı: MySQL (cargo_system)
- Varsayılan admin şifresi: admin123 (değiştirin!)

## Sonraki Adımlar

Frontend geliştirme devam ediyor. Şu an için:

✅ Veritabanı şeması hazır
✅ Backend API'leri hazır
✅ Optimizasyon algoritmaları hazır
✅ Senaryo yükleme sistemi hazır

🔄 Frontend bileşenleri oluşturuluyor...
