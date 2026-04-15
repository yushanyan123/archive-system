import sqlite3

# 检查两个备份数据库
dbs = [
    r"C:\Users\PC\.qclaw\workspace\archive-system-broken-20260409-083514\archive.db",
    r"C:\Users\PC\.qclaw\workspace\archive-backup-20260326-093927\archive.db"
]

for db_path in dbs:
    print(f"\n=== {db_path.split(chr(92))[-2]} ===")
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT COUNT(*) FROM archives')
        count = cursor.fetchone()[0]
        print(f'archives表记录数: {count}')
        
        if count > 0:
            cursor.execute('SELECT id, archive_code, name, unit_name FROM archives LIMIT 5')
            rows = cursor.fetchall()
            for row in rows:
                print(f'  ID:{row[0]}, 编码:{row[1]}, 姓名:{row[2]}, 单位:{row[3]}')
        conn.close()
    except Exception as e:
        print(f'错误: {e}')
