import bcrypt
import pymysql

# MySQL bağlantısı
conn = pymysql.connect(
    host='localhost',
    user='root',
    password='145323',
    database='cargo_system',
    charset='utf8mb4'
)

cursor = conn.cursor()

# Önce admin'i sil
cursor.execute("DELETE FROM users WHERE username = 'admin'")

# Yeni hash oluştur
password = "admin123"
salt = bcrypt.gensalt()
hashed = bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

print(f"Yeni hash: {hashed}")

# Admin kullanıcısı ekle
sql = """
INSERT INTO users (username, email, password_hash, full_name, role) 
VALUES (%s, %s, %s, %s, %s)
"""
cursor.execute(sql, ('admin', 'admin@kocaeli.edu.tr', hashed, 'System Administrator', 'admin'))

conn.commit()

# Kontrol et
cursor.execute("SELECT username, role, password_hash FROM users WHERE username = 'admin'")
result = cursor.fetchone()
print(f"\nAdmin oluşturuldu:")
print(f"Kullanıcı: {result[0]}")
print(f"Role: {result[1]}")
print(f"Hash: {result[2]}")

# Test et
test_result = bcrypt.checkpw(password.encode('utf-8'), result[2].encode('utf-8'))
print(f"\nŞifre testi: {'✅ BAŞARILI' if test_result else '❌ BAŞARISIZ'}")

cursor.close()
conn.close()

print("\n✅ Admin kullanıcısı başarıyla oluşturuldu!")
print("Giriş bilgileri:")
print("  Kullanıcı adı: admin")
print("  Şifre: admin123")
