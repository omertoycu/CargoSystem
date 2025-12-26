# -*- coding: utf-8 -*-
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

# Senaryoları sil ve yeniden ekle
cursor.execute("DELETE FROM scenarios")

scenarios = [
    {
        'name': 'Senaryo 1',
        'description': 'Dengeli dağılım - Balanced distribution',
        'data': {
            'Başiskele': {'cargo_count': 10, 'weight_kg': 120},
            'Çayırova': {'cargo_count': 8, 'weight_kg': 80},
            'Darıca': {'cargo_count': 15, 'weight_kg': 200},
            'Derince': {'cargo_count': 10, 'weight_kg': 150},
            'Dilovası': {'cargo_count': 12, 'weight_kg': 180},
            'Gebze': {'cargo_count': 5, 'weight_kg': 70},
            'Gölcük': {'cargo_count': 7, 'weight_kg': 90},
            'Kandıra': {'cargo_count': 6, 'weight_kg': 60},
            'Karamürsel': {'cargo_count': 9, 'weight_kg': 110},
            'Kartepe': {'cargo_count': 11, 'weight_kg': 130},
            'Körfez': {'cargo_count': 6, 'weight_kg': 75},
            'İzmit': {'cargo_count': 14, 'weight_kg': 160}
        }
    },
    {
        'name': 'Senaryo 2',
        'description': 'Dengesiz dağılım - Unbalanced distribution',
        'data': {
            'Başiskele': {'cargo_count': 40, 'weight_kg': 200},
            'Çayırova': {'cargo_count': 35, 'weight_kg': 175},
            'Darıca': {'cargo_count': 10, 'weight_kg': 150},
            'Derince': {'cargo_count': 5, 'weight_kg': 100},
            'Dilovası': {'cargo_count': 0, 'weight_kg': 0},
            'Gebze': {'cargo_count': 8, 'weight_kg': 120},
            'Gölcük': {'cargo_count': 0, 'weight_kg': 0},
            'Kandıra': {'cargo_count': 0, 'weight_kg': 0},
            'Karamürsel': {'cargo_count': 0, 'weight_kg': 0},
            'Kartepe': {'cargo_count': 0, 'weight_kg': 0},
            'Körfez': {'cargo_count': 0, 'weight_kg': 0},
            'İzmit': {'cargo_count': 20, 'weight_kg': 160}
        }
    },
    {
        'name': 'Senaryo 3',
        'description': 'Kapasite aşımı - Capacity exceeding',
        'data': {
            'Başiskele': {'cargo_count': 0, 'weight_kg': 0},
            'Çayırova': {'cargo_count': 3, 'weight_kg': 700},
            'Darıca': {'cargo_count': 0, 'weight_kg': 0},
            'Derince': {'cargo_count': 0, 'weight_kg': 0},
            'Dilovası': {'cargo_count': 4, 'weight_kg': 800},
            'Gebze': {'cargo_count': 5, 'weight_kg': 900},
            'Gölcük': {'cargo_count': 0, 'weight_kg': 0},
            'Kandıra': {'cargo_count': 0, 'weight_kg': 0},
            'Karamürsel': {'cargo_count': 0, 'weight_kg': 0},
            'Kartepe': {'cargo_count': 0, 'weight_kg': 0},
            'Körfez': {'cargo_count': 0, 'weight_kg': 0},
            'İzmit': {'cargo_count': 5, 'weight_kg': 300}
        }
    },
    {
        'name': 'Senaryo 4',
        'description': 'Uzak ilçeler - Distant districts',
        'data': {
            'Başiskele': {'cargo_count': 30, 'weight_kg': 300},
            'Çayırova': {'cargo_count': 0, 'weight_kg': 0},
            'Darıca': {'cargo_count': 0, 'weight_kg': 0},
            'Derince': {'cargo_count': 0, 'weight_kg': 0},
            'Dilovası': {'cargo_count': 0, 'weight_kg': 0},
            'Gebze': {'cargo_count': 0, 'weight_kg': 0},
            'Gölcük': {'cargo_count': 15, 'weight_kg': 220},
            'Kandıra': {'cargo_count': 5, 'weight_kg': 250},
            'Karamürsel': {'cargo_count': 20, 'weight_kg': 180},
            'Kartepe': {'cargo_count': 10, 'weight_kg': 200},
            'Körfez': {'cargo_count': 8, 'weight_kg': 400},
            'İzmit': {'cargo_count': 0, 'weight_kg': 0}
        }
    }
]

import json

for scenario in scenarios:
    sql = """
    INSERT INTO scenarios (name, description, scenario_data) 
    VALUES (%s, %s, %s)
    """
    cursor.execute(sql, (
        scenario['name'],
        scenario['description'],
        json.dumps(scenario['data'], ensure_ascii=False)
    ))

conn.commit()

# Kontrol et
cursor.execute("SELECT name, description FROM scenarios")
results = cursor.fetchall()

print("✅ Senaryolar başarıyla güncellendi:\n")
for row in results:
    print(f"  {row[0]}: {row[1]}")

cursor.close()
conn.close()

print("\n✅ Türkçe karakterler düzeltildi!")
print("Backend'i yeniden başlatın ve tarayıcıyı yenileyin.")
