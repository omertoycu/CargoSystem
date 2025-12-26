import bcrypt

# Veritabanındaki hash
db_hash = "$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYIxNzM6nZe"

# Test şifresi
password = "admin123"

# Kontrol et
result = bcrypt.checkpw(password.encode('utf-8'), db_hash.encode('utf-8'))

print(f"Şifre doğru mu? {result}")

# Yeni hash oluştur
new_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
print(f"\nYeni hash: {new_hash.decode('utf-8')}")
