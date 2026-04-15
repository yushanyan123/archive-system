import sqlite3
from datetime import datetime

conn = sqlite3.connect('archive.db')
cursor = conn.cursor()

# 测试数据 - 18个字段
test_data = [
    ('A00001', '张三', '男', '110101199001011234', 'INS001', '个人托管', '失业', 'BJ001', '北京市残联', '在库', '正常', '1990-01-01', '1980-05-15', '2010-03-01', '2020-06-01', None, '13800138001', '测试数据1'),
    ('A00002', '李四', '女', '110101199202022345', 'INS002', '单位托管', '在职', 'BJ002', '天津残联', '在库', '正常', '1992-02-02', '1982-06-20', '2012-04-01', None, None, '13800138002', '测试数据2'),
    ('A00003', '王五', '男', '110101199303033456', 'INS003', '个人托管', '退休', 'BJ001', '北京市残联', '借出', '正常', '1993-03-03', '1983-07-25', '2013-05-01', '2023-08-01', None, '13800138003', '测试数据3'),
    ('A00004', '赵六', '女', '110101199404044567', 'INS004', '单位托管', '失业', 'SH001', '上海残联', '在库', '死亡', '1994-04-04', '1984-08-30', '2014-06-01', None, '2024-01-01', '13800138004', '测试数据4'),
    ('A00005', '钱七', '男', '110101199505055678', 'INS005', '个人托管', '在职', 'GZ001', '广州残联', '在库', '正常', '1995-05-05', '1985-09-10', '2015-07-01', None, None, '13800138005', '测试数据5'),
]

for data in test_data:
    cursor.execute('''
        INSERT INTO archives (archive_code, name, gender, id_card, insurance_no, 
            custody_type_main, custody_type_sub, unit_code, unit_name, 
            life_status_main, life_status_sub, custody_date, birth_date, 
            work_date, retire_date, death_date, phone, remark)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', data)

conn.commit()
print(f'已添加 {len(test_data)} 条测试数据')

# 验证
cursor.execute('SELECT archive_code, name FROM archives')
rows = cursor.fetchall()
print('\n当前数据:')
for row in rows:
    print(f'  {row[0]} - {row[1]}')

conn.close()
