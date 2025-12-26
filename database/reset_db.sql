-- Veritabanını yeniden oluşturmak için bu komutları çalıştırın

-- 1. Mevcut veritabanını sil
DROP DATABASE IF EXISTS cargo_system;

-- 2. Yeni veritabanını oluştur
CREATE DATABASE cargo_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. Veritabanını seç
USE cargo_system;

-- Ardından schema.sql dosyasını çalıştırın veya aşağıdaki komutu kullanın:
-- source C:/Users/omerf/PycharmProjects/CargoSystem/database/schema.sql
