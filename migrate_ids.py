import sqlite3
import json
from datetime import datetime

DB = 'archive.db'
BACKUP = f'archive_backup_before_migrate_{datetime.now().strftime("%Y%m%d_%H%M%S")}.db'

# Step 1: Backup
import shutil
shutil.copy2(DB, BACKUP)
print(f'[OK] 备份已保存: {BACKUP}')

conn = sqlite3.connect(DB)
conn.row_factory = sqlite3.Row
cur = conn.cursor()

# Step 2: Export all archives data (without the id)
cur.execute('SELECT * FROM archives ORDER BY created_at ASC')
archives = [dict(row) for row in cur.fetchall()]
print(f'[DB] 共 {len(archives)} 条档案')

# Step 3: Export business records to update archive_id
cur.execute('SELECT * FROM business ORDER BY id ASC')
business = [dict(row) for row in cur.fetchall()]
print(f'[DB] 共 {len(business)} 条业务记录')

# Step 4: Create old_id -> new_id mapping
old_new_map = {}
for i, arch in enumerate(archives):
    old_new_map[arch['id']] = i + 1
    print(f'  {arch["id"]} → {i+1}  ({arch.get("name","?")} / {arch.get("archive_code","?")})')

print()
print('[RUN] 开始迁移数据库...')

# Step 5: Drop and recreate archives table with AUTOINCREMENT
cur.execute('DROP TABLE IF EXISTS archives_new')
cur.execute('''
CREATE TABLE archives_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    archive_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    gender TEXT,
    id_card TEXT,
    insurance_no TEXT,
    custody_type_main TEXT,
    custody_type_sub TEXT,
    unit_code TEXT,
    unit_name TEXT,
    life_status_main TEXT,
    life_status_sub TEXT,
    custody_date TEXT,
    birth_date TEXT,
    work_date TEXT,
    retire_date TEXT,
    disability_date TEXT,
    death_date TEXT,
    phone TEXT,
    remark TEXT,
    files TEXT,
    created_at TEXT,
    updated_at TEXT,
    storage_location TEXT
)
''')

# Step 6: Insert with new sequential IDs
for arch in archives:
    cur.execute('''
        INSERT INTO archives_new (
            archive_code, name, gender, id_card, insurance_no,
            custody_type_main, custody_type_sub, unit_code, unit_name,
            life_status_main, life_status_sub,
            custody_date, birth_date, work_date, retire_date,
            disability_date, death_date, phone, remark,
            storage_location, files, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        arch['archive_code'], arch['name'], arch['gender'], arch['id_card'], arch['insurance_no'],
        arch['custody_type_main'], arch['custody_type_sub'], arch['unit_code'], arch['unit_name'],
        arch['life_status_main'], arch['life_status_sub'],
        arch['custody_date'], arch['birth_date'], arch['work_date'], arch['retire_date'],
        arch['disability_date'], arch['death_date'], arch['phone'], arch['remark'],
        arch['storage_location'], arch['files'], arch['created_at'], arch['updated_at']
    ))

# Step 7: Update business archive_id
for b in business:
    old_id = b['archive_id']
    new_id = old_new_map.get(old_id)
    if new_id:
        cur.execute('UPDATE business SET archive_id = ? WHERE id = ?', (new_id, b['id']))

# Step 8: Update sqlite_sequence
cur.execute('UPDATE sqlite_sequence SET seq = ? WHERE name = ?', (len(archives), 'archives'))

# Step 9: Drop old table and rename new
cur.execute('DROP TABLE archives')
cur.execute('ALTER TABLE archives_new RENAME TO archives')

conn.commit()

# Verify
cur.execute('SELECT id, archive_code, name, created_at FROM archives ORDER BY id ASC')
new_archives = cur.fetchall()
print()
print('[OK] 迁移完成！新ID分配结果：')
for a in new_archives:
    print(f'  id={a[0]}, code={a[1]}, name={a[2]}, created={a[3]}')

# Check business updates
cur.execute('SELECT id, archive_id, business_type FROM business LIMIT 5')
print()
print('业务记录 archive_id 更新：')
for b in cur.fetchall():
    print(f'  id={b[0]}, archive_id={b[1]}, type={b[2]}')

# Check sqlite_sequence
cur.execute("SELECT * FROM sqlite_sequence WHERE name='archives'")
seq = cur.fetchone()
print(f'sqlite_sequence archives seq = {seq[1]}')

conn.close()

# Step 10: Save the id mapping for localStorage update
mapping_data = {
    'old_new_map': {str(k): v for k, v in old_new_map.items()},
    'archive_count': len(archives)
}
with open('id_mapping.json', 'w', encoding='utf-8') as f:
    json.dump(mapping_data, f, ensure_ascii=False, indent=2)
print()
print('[FILE] ID映射已保存到 id_mapping.json')

