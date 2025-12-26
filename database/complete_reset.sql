-- Veritabanını Tamamen Sıfırlama ve Yeniden Oluşturma
-- Kocaeli Cargo Management System

-- 1. Mevcut veritabanını sil
DROP DATABASE IF EXISTS cargo_system;

-- 2. Yeni veritabanını oluştur
CREATE DATABASE cargo_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. Veritabanını seç
USE cargo_system;

-- 4. Users tablosu
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(200),
    role ENUM('admin', 'user') NOT NULL DEFAULT 'user',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_username (username),
    INDEX idx_role (role)
) ENGINE=InnoDB;

-- 5. Stations tablosu
CREATE TABLE stations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) UNIQUE NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_name (name),
    INDEX idx_active (is_active)
) ENGINE=InnoDB;

-- 6. Vehicles tablosu
CREATE TABLE vehicles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    capacity_kg INT NOT NULL,
    fuel_consumption_per_km DECIMAL(5, 2) DEFAULT 0.5,
    rental_cost DECIMAL(10, 2) DEFAULT 0,
    is_owned BOOLEAN DEFAULT TRUE,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_available (is_available),
    INDEX idx_owned (is_owned)
) ENGINE=InnoDB;

-- 7. Cargo orders tablosu
CREATE TABLE cargo_orders (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    station_id INT NOT NULL,
    weight_kg DECIMAL(10, 2) NOT NULL,
    cargo_count INT DEFAULT 1,
    status ENUM('pending', 'assigned', 'delivered', 'rejected') DEFAULT 'pending',
    delivery_date DATE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (station_id) REFERENCES stations(id) ON DELETE RESTRICT,
    INDEX idx_status (status),
    INDEX idx_delivery_date (delivery_date),
    INDEX idx_user_id (user_id),
    INDEX idx_station_id (station_id)
) ENGINE=InnoDB;

-- 8. Route plans tablosu
CREATE TABLE route_plans (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(200),
    scenario_name VARCHAR(100),
    total_cost DECIMAL(10, 2),
    total_distance_km DECIMAL(10, 2),
    total_fuel_cost DECIMAL(10, 2),
    total_rental_cost DECIMAL(10, 2),
    vehicles_used INT,
    total_cargo_weight DECIMAL(10, 2),
    total_cargo_count INT,
    optimization_type ENUM('unlimited', 'limited') NOT NULL,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_optimization_type (optimization_type),
    INDEX idx_scenario_name (scenario_name),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB;

-- 9. Vehicle routes tablosu
CREATE TABLE vehicle_routes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    route_plan_id INT NOT NULL,
    vehicle_id INT NOT NULL,
    route_order JSON,
    route_coordinates JSON,
    total_distance_km DECIMAL(10, 2),
    total_weight_kg DECIMAL(10, 2),
    total_cargo_count INT,
    fuel_cost DECIMAL(10, 2),
    rental_cost DECIMAL(10, 2),
    total_cost DECIMAL(10, 2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (route_plan_id) REFERENCES route_plans(id) ON DELETE CASCADE,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT,
    INDEX idx_route_plan_id (route_plan_id),
    INDEX idx_vehicle_id (vehicle_id)
) ENGINE=InnoDB;

-- 10. Cargo assignments tablosu
CREATE TABLE cargo_assignments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    vehicle_route_id INT NOT NULL,
    cargo_order_id INT NOT NULL,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (vehicle_route_id) REFERENCES vehicle_routes(id) ON DELETE CASCADE,
    FOREIGN KEY (cargo_order_id) REFERENCES cargo_orders(id) ON DELETE CASCADE,
    UNIQUE KEY unique_cargo_assignment (cargo_order_id),
    INDEX idx_vehicle_route_id (vehicle_route_id)
) ENGINE=InnoDB;

-- 11. Scenarios tablosu
CREATE TABLE scenarios (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    scenario_data JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_name (name)
) ENGINE=InnoDB;

-- 12. Distances tablosu
CREATE TABLE distances (
    id INT PRIMARY KEY AUTO_INCREMENT,
    from_station_id INT NOT NULL,
    to_station_id INT NOT NULL,
    distance_km DECIMAL(10, 2) NOT NULL,
    route_coordinates JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_route (from_station_id, to_station_id),
    FOREIGN KEY (from_station_id) REFERENCES stations(id) ON DELETE CASCADE,
    FOREIGN KEY (to_station_id) REFERENCES stations(id) ON DELETE CASCADE,
    INDEX idx_from_station (from_station_id),
    INDEX idx_to_station (to_station_id)
) ENGINE=InnoDB;

-- ============================================
-- BAŞLANGIÇ VERİLERİ
-- ============================================

-- Admin kullanıcısı (şifre: admin123)
INSERT INTO users (username, email, password_hash, full_name, role) VALUES
('admin', 'admin@kocaeli.edu.tr', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYIxNzM6nZe', 'System Administrator', 'admin');

-- Kocaeli ilçeleri
INSERT INTO stations (name, latitude, longitude) VALUES
('Başiskele', 40.7667, 29.8167),
('Çayırova', 40.8167, 29.3667),
('Darıca', 40.7667, 29.3833),
('Derince', 40.7667, 29.8333),
('Dilovası', 40.7833, 29.5333),
('Gebze', 40.8000, 29.4333),
('Gölcük', 40.7167, 29.8167),
('Kandıra', 41.0667, 30.1500),
('Karamürsel', 40.6833, 29.6167),
('Kartepe', 40.7500, 30.0333),
('Körfez', 40.7667, 29.7500),
('İzmit', 40.7654, 29.9404);

-- Başlangıç araçları
INSERT INTO vehicles (name, capacity_kg, fuel_consumption_per_km, rental_cost, is_owned) VALUES
('Araç 1', 500, 0.5, 0, TRUE),
('Araç 2', 750, 0.5, 0, TRUE),
('Araç 3', 1000, 0.5, 0, TRUE);

-- Hazır senaryolar
INSERT INTO scenarios (name, description, scenario_data) VALUES
('Senaryo 1', 'Dengeli dağılım - Balanced distribution', JSON_OBJECT(
    'Başiskele', JSON_OBJECT('cargo_count', 10, 'weight_kg', 120),
    'Çayırova', JSON_OBJECT('cargo_count', 8, 'weight_kg', 80),
    'Darıca', JSON_OBJECT('cargo_count', 15, 'weight_kg', 200),
    'Derince', JSON_OBJECT('cargo_count', 10, 'weight_kg', 150),
    'Dilovası', JSON_OBJECT('cargo_count', 12, 'weight_kg', 180),
    'Gebze', JSON_OBJECT('cargo_count', 5, 'weight_kg', 70),
    'Gölcük', JSON_OBJECT('cargo_count', 7, 'weight_kg', 90),
    'Kandıra', JSON_OBJECT('cargo_count', 6, 'weight_kg', 60),
    'Karamürsel', JSON_OBJECT('cargo_count', 9, 'weight_kg', 110),
    'Kartepe', JSON_OBJECT('cargo_count', 11, 'weight_kg', 130),
    'Körfez', JSON_OBJECT('cargo_count', 6, 'weight_kg', 75),
    'İzmit', JSON_OBJECT('cargo_count', 14, 'weight_kg', 160)
)),
('Senaryo 2', 'Dengesiz dağılım - Unbalanced distribution', JSON_OBJECT(
    'Başiskele', JSON_OBJECT('cargo_count', 40, 'weight_kg', 200),
    'Çayırova', JSON_OBJECT('cargo_count', 35, 'weight_kg', 175),
    'Darıca', JSON_OBJECT('cargo_count', 10, 'weight_kg', 150),
    'Derince', JSON_OBJECT('cargo_count', 5, 'weight_kg', 100),
    'Dilovası', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Gebze', JSON_OBJECT('cargo_count', 8, 'weight_kg', 120),
    'Gölcük', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Kandıra', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Karamürsel', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Kartepe', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Körfez', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'İzmit', JSON_OBJECT('cargo_count', 20, 'weight_kg', 160)
)),
('Senaryo 3', 'Kapasite aşımı - Capacity exceeding', JSON_OBJECT(
    'Başiskele', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Çayırova', JSON_OBJECT('cargo_count', 3, 'weight_kg', 700),
    'Darıca', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Derince', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Dilovası', JSON_OBJECT('cargo_count', 4, 'weight_kg', 800),
    'Gebze', JSON_OBJECT('cargo_count', 5, 'weight_kg', 900),
    'Gölcük', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Kandıra', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Karamürsel', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Kartepe', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Körfez', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'İzmit', JSON_OBJECT('cargo_count', 5, 'weight_kg', 300)
)),
('Senaryo 4', 'Uzak ilçeler - Distant districts', JSON_OBJECT(
    'Başiskele', JSON_OBJECT('cargo_count', 30, 'weight_kg', 300),
    'Çayırova', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Darıca', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Derince', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Dilovası', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Gebze', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0),
    'Gölcük', JSON_OBJECT('cargo_count', 15, 'weight_kg', 220),
    'Kandıra', JSON_OBJECT('cargo_count', 5, 'weight_kg', 250),
    'Karamürsel', JSON_OBJECT('cargo_count', 20, 'weight_kg', 180),
    'Kartepe', JSON_OBJECT('cargo_count', 10, 'weight_kg', 200),
    'Körfez', JSON_OBJECT('cargo_count', 8, 'weight_kg', 400),
    'İzmit', JSON_OBJECT('cargo_count', 0, 'weight_kg', 0)
));

-- Başarı mesajı
SELECT 'Veritabanı başarıyla oluşturuldu!' as Durum;
SELECT COUNT(*) as istasyon_sayisi FROM stations;
SELECT COUNT(*) as arac_sayisi FROM vehicles;
SELECT COUNT(*) as senaryo_sayisi FROM scenarios;
SELECT username, role FROM users;
