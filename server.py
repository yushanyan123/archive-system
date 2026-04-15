from flask import Flask, request, jsonify, send_from_directory, send_file
from flask_cors import CORS
import sqlite3
import os
import json
from datetime import datetime
from werkzeug.utils import secure_filename
import uuid

app = Flask(__name__)
CORS(app)

# 配置
UPLOAD_FOLDER = 'uploads'
DATABASE = 'archive.db'
ALLOWED_EXTENSIONS = {'pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png', 'gif'}

if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

# 初始化数据库
def init_db():
    conn = sqlite3.connect(DATABASE)
    c = conn.cursor()
    
    # 档案表
    c.execute('''
        CREATE TABLE IF NOT EXISTS archives (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            archive_code TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            gender TEXT,
            id_card TEXT UNIQUE,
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
            storage_location TEXT,
            files TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # 业务办理表
    c.execute('''
        CREATE TABLE IF NOT EXISTS business (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            archive_id INTEGER,
            business_type TEXT NOT NULL,
            business_data TEXT,
            handler TEXT,
            status TEXT DEFAULT '进行中',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (archive_id) REFERENCES archives (id)
        )
    ''')
    
    # 用户表
    c.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            role TEXT DEFAULT 'query',
            name TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # 插入默认用户
    default_users = [
        ('admin', 'admin123', 'admin', '管理员'),
        ('operator', 'op123', 'operator', '业务员'),
        ('query', 'query123', 'query', '查询员')
    ]
    for username, password, role, name in default_users:
        c.execute('''
            INSERT OR IGNORE INTO users (username, password, role, name) 
            VALUES (?, ?, ?, ?)
        ''', (username, password, role, name))
    
    conn.commit()
    conn.close()

def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

# 解析身份证信息
def parse_id_card(id_card):
    if len(id_card) != 18:
        return None, None
    
    # 性别
    gender_code = int(id_card[16])
    gender = '男' if gender_code % 2 == 1 else '女'
    
    # 出生日期
    birth_year = id_card[6:10]
    birth_month = id_card[10:12]
    birth_day = id_card[12:14]
    birth_date = f"{birth_year}-{birth_month}-{birth_day}"
    
    return gender, birth_date

# 登录
@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    conn = get_db()
    user = conn.execute(
        'SELECT * FROM users WHERE username = ? AND password = ?',
        (username, password)
    ).fetchone()
    conn.close()
    
    if user:
        return jsonify({
            'success': True,
            'user': {
                'id': user['id'],
                'username': user['username'],
                'role': user['role'],
                'name': user['name']
            }
        })
    return jsonify({'success': False, 'message': '用户名或密码错误'})

# 获取档案列表
@app.route('/api/archives', methods=['GET'])
def get_archives():
    conn = get_db()
    
    # 构建查询条件
    conditions = []
    params = []
    
    # 多列筛选
    filters = {
        'name': request.args.get('name'),
        'id_card': request.args.get('id_card'),
        'custody_type_main': request.args.get('custody_type_main'),
        'custody_type_sub': request.args.get('custody_type_sub'),
        'life_status_main': request.args.get('life_status_main'),
        'life_status_sub': request.args.get('life_status_sub'),
        'unit_name': request.args.get('unit_name'),
        'archive_code': request.args.get('archive_code'),
        'phone': request.args.get('phone')
    }
    
    match_mode = request.args.get('match_mode', 'contains')
    
    for field, value in filters.items():
        if value:
            if match_mode == 'exact':
                conditions.append(f"{field} = ?")
                params.append(value)
            elif match_mode == 'contains':
                conditions.append(f"{field} LIKE ?")
                params.append(f'%{value}%')
            elif match_mode == 'startswith':
                conditions.append(f"{field} LIKE ?")
                params.append(f'{value}%')
            elif match_mode == 'endswith':
                conditions.append(f"{field} LIKE ?")
                params.append(f'%{value}')
            elif match_mode == 'not_contains':
                conditions.append(f"{field} NOT LIKE ?")
                params.append(f'%{value}%')
    
    query = 'SELECT * FROM archives'
    if conditions:
        query += ' WHERE ' + ' AND '.join(conditions)
    query += ' ORDER BY created_at DESC'
    
    archives = conn.execute(query, params).fetchall()
    conn.close()
    
    result = []
    for row in archives:
        archive = dict(row)
        if archive['files']:
            archive['files'] = json.loads(archive['files'])
        else:
            archive['files'] = []
        result.append(archive)
    
    return jsonify({'success': True, 'data': result})

# 获取单个档案
@app.route('/api/archives/<id>', methods=['GET'])
def get_archive(id):
    conn = get_db()
    archive = conn.execute('SELECT * FROM archives WHERE id = ?', (id,)).fetchone()
    conn.close()
    
    if not archive:
        return jsonify({'success': False, 'message': '档案不存在'})
    
    result = dict(archive)
    if result['files']:
        result['files'] = json.loads(result['files'])
    else:
        result['files'] = []
    
    return jsonify({'success': True, 'data': result})

# 创建档案
@app.route('/api/archives', methods=['POST'])
def create_archive():
    data = request.json
    
    # 支持驼峰和下划线两种命名
    archive_code = data.get('archiveCode') or data.get('archive_code')
    name = data.get('name')
    id_card = data.get('idCard') or data.get('id_card')
    insurance_no = data.get('insuranceNo') or data.get('insurance_no')
    custody_type_main = data.get('custodyTypeMain') or data.get('custody_type_main')
    custody_type_sub = data.get('custodyTypeSub') or data.get('custody_type_sub')
    unit_code = data.get('unitCode') or data.get('unit_code')
    unit_name = data.get('unitName') or data.get('unit_name')
    life_status_main = data.get('lifeStatusMain') or data.get('life_status_main')
    life_status_sub = data.get('lifeStatusSub') or data.get('life_status_sub')
    custody_date = data.get('custodyDate') or data.get('custody_date')
    birth_date = data.get('birthDate') or data.get('birth_date')
    work_date = data.get('workDate') or data.get('work_date')
    retire_date = data.get('retireDate') or data.get('retire_date')
    disability_date = data.get('disabilityDate') or data.get('disability_date')
    death_date = data.get('deathDate') or data.get('death_date')
    phone = data.get('phone')
    remark = data.get('remark')
    storage_location = data.get('storageLocation') or data.get('storage_location')
    files = data.get('files', [])
    
    # 解析身份证信息
    gender = data.get('gender')
    
    if id_card and len(id_card) == 18:
        parsed_gender, parsed_birth = parse_id_card(id_card)
        if not gender:
            gender = parsed_gender
        if not birth_date:
            birth_date = parsed_birth
    
    conn = get_db()
    try:
        # 生成与前端一致的ID格式（日期YYYYMMDD + 5位序号）
        today = datetime.now().strftime('%y%m%d')
        cur = conn.execute('SELECT id FROM archives WHERE CAST(id AS TEXT) LIKE ? ORDER BY id DESC LIMIT 1', (f'{today}%',))
        row = cur.fetchone()
        if row:
            last_id = int(row[0])
            new_seq = int(str(last_id)[-5:]) + 1
        else:
            new_seq = 1
        new_id = int(f'{today}{str(new_seq).zfill(5)}')
        
        c = conn.execute('''
            INSERT INTO archives (id,
                archive_code, name, gender, id_card, insurance_no,
                custody_type_main, custody_type_sub, unit_code, unit_name,
                life_status_main, life_status_sub,
                custody_date, birth_date, work_date, retire_date,
                disability_date, death_date, phone, remark,
                storage_location, files
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            new_id,
            archive_code,
            name,
            gender,
            id_card,
            insurance_no,
            custody_type_main,
            custody_type_sub,
            unit_code,
            unit_name,
            life_status_main,
            life_status_sub,
            custody_date,
            birth_date,
            work_date,
            retire_date,
            disability_date,
            death_date,
            phone,
            remark,
            storage_location,
            json.dumps(files)
        ))
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'id': new_id, 'message': '档案创建成功'})
    except sqlite3.IntegrityError as e:
        conn.close()
        if 'archive_code' in str(e):
            return jsonify({'success': False, 'message': '档案编码已存在'})
        elif 'id_card' in str(e):
            return jsonify({'success': False, 'message': '身份证号已存在'})
        return jsonify({'success': False, 'message': '数据重复'})

# 更新档案
@app.route('/api/archives/<id>', methods=['PUT'])
def update_archive(id):
    data = request.json
    
    try:
        # 支持驼峰和下划线两种命名
        archive_code = data.get('archiveCode') or data.get('archive_code')
        name = data.get('name')
        id_card = data.get('idCard') or data.get('id_card')
        insurance_no = data.get('insuranceNo') or data.get('insurance_no')
        custody_type_main = data.get('custodyTypeMain') or data.get('custody_type_main')
        custody_type_sub = data.get('custodyTypeSub') or data.get('custody_type_sub')
        unit_code = data.get('unitCode') or data.get('unit_code')
        unit_name = data.get('unitName') or data.get('unit_name')
        life_status_main = data.get('lifeStatusMain') or data.get('life_status_main')
        life_status_sub = data.get('lifeStatusSub') or data.get('life_status_sub')
        custody_date = data.get('custodyDate') or data.get('custody_date')
        birth_date = data.get('birthDate') or data.get('birth_date')
        work_date = data.get('workDate') or data.get('work_date')
        retire_date = data.get('retireDate') or data.get('retire_date')
        disability_date = data.get('disabilityDate') or data.get('disability_date')
        death_date = data.get('deathDate') or data.get('death_date')
        phone = data.get('phone')
        remark = data.get('remark')
        files = data.get('files') or []
        
        # 解析身份证信息
        gender = data.get('gender')
        
        if id_card and len(id_card) == 18:
            parsed_gender, parsed_birth = parse_id_card(id_card)
            if not gender:
                gender = parsed_gender
            if not birth_date:
                birth_date = parsed_birth
        
        conn = get_db()
        conn.execute('''
            UPDATE archives SET
                archive_code = ?, name = ?, gender = ?, id_card = ?, insurance_no = ?,
                custody_type_main = ?, custody_type_sub = ?, unit_code = ?, unit_name = ?,
                life_status_main = ?, life_status_sub = ?,
                custody_date = ?, birth_date = ?, work_date = ?, retire_date = ?,
                disability_date = ?, death_date = ?, phone = ?, remark = ?,
                storage_location = ?, files = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (
            archive_code,
            name,
            gender,
            id_card,
            insurance_no,
            custody_type_main,
            custody_type_sub,
            unit_code,
            unit_name,
            life_status_main,
            life_status_sub,
            custody_date,
            birth_date,
            work_date,
            retire_date,
            disability_date,
            death_date,
            phone,
            remark,
            data.get('storageLocation') or data.get('storage_location'),
            json.dumps(files) if files else '[]',
            id
        ))
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'message': '档案更新成功'})
    except Exception as e:
        print(f'更新档案错误: {e}')
        return jsonify({'success': False, 'message': str(e)}), 500

# 删除档案
@app.route('/api/archives/<id>', methods=['DELETE'])
def delete_archive(id):
    conn = get_db()
    conn.execute('DELETE FROM archives WHERE id = ?', (id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': '档案删除成功'})

# 批量导入档案（服务器自动判断新增/更新）
@app.route('/api/archives/batch-import', methods=['POST'])
def batch_import_archives():
    data = request.json
    records = data.get('records', [])
    if not records:
        return jsonify({'success': False, 'message': '没有数据'})

    conn = get_db()
    inserted, updated, failed = 0, 0, []
    
    for item in records:
        archive_code = (item.get('archiveCode') or item.get('archive_code') or '').strip()
        if not archive_code:
            failed.append({'code': '', 'error': '档案编码为空'})
            continue
        
        # 检查是否已存在
        cur = conn.execute('SELECT id FROM archives WHERE archive_code = ?', (archive_code,))
        existing = cur.fetchone()
        
        id_card = (item.get('idCard') or item.get('id_card') or '').strip()
        name = (item.get('name') or '').strip()
        gender = (item.get('gender') or '').strip()
        
        # 从身份证号解析性别和出生日期
        if id_card and len(id_card) == 18:
            parsed_gender, parsed_birth = parse_id_card(id_card)
            if not gender:
                gender = parsed_gender
        
        try:
            if existing:
                # 更新现有档案
                conn.execute('''
                    UPDATE archives SET
                        name=?, gender=?, id_card=?,
                        insurance_no=?, custody_type_main=?, custody_type_sub=?,
                        unit_code=?, unit_name=?,
                        life_status_main=?, life_status_sub=?,
                        custody_date=?, birth_date=?, work_date=?, retire_date=?,
                        disability_date=?, death_date=?, phone=?, remark=?,
                        updated_at=CURRENT_TIMESTAMP
                    WHERE archive_code=?
                ''', (
                    name, gender, id_card,
                    (item.get('insuranceNo') or item.get('insurance_no') or '').strip(),
                    (item.get('custodyTypeMain') or item.get('custody_type_main') or '').strip(),
                    (item.get('custodyTypeSub') or item.get('custody_type_sub') or '').strip(),
                    (item.get('unitCode') or item.get('unit_code') or '').strip(),
                    (item.get('unitName') or item.get('unit_name') or '').strip(),
                    (item.get('lifeStatusMain') or item.get('life_status_main') or '').strip(),
                    (item.get('lifeStatusSub') or item.get('life_status_sub') or '').strip(),
                    (item.get('custodyDate') or item.get('custody_date') or '').strip(),
                    (item.get('birthDate') or item.get('birth_date') or '').strip(),
                    (item.get('workDate') or item.get('work_date') or '').strip(),
                    (item.get('retireDate') or item.get('retire_date') or '').strip(),
                    (item.get('disabilityDate') or item.get('disability_date') or '').strip(),
                    (item.get('deathDate') or item.get('death_date') or '').strip(),
                    (item.get('phone') or '').strip(),
                    (item.get('remark') or '').strip(),
                    archive_code
                ))
                updated += 1
            else:
                # 新增档案
                today = datetime.now().strftime('%y%m%d')
                cur2 = conn.execute('SELECT id FROM archives WHERE CAST(id AS TEXT) LIKE ? ORDER BY id DESC LIMIT 1', (f'{today}%',))
                row = cur2.fetchone()
                if row:
                    last_id = int(row[0])
                    new_seq = int(str(last_id)[-5:]) + 1
                else:
                    new_seq = 1
                new_id = int(f'{today}{str(new_seq).zfill(5)}')
                
                conn.execute('''
                    INSERT INTO archives (id, archive_code, name, gender, id_card,
                        insurance_no, custody_type_main, custody_type_sub,
                        unit_code, unit_name, life_status_main, life_status_sub,
                        custody_date, birth_date, work_date, retire_date,
                        disability_date, death_date, phone, remark, storage_location, files,
                        created_at, updated_at)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'),datetime('now'))
                ''', (
                    new_id, archive_code, name, gender, id_card,
                    (item.get('insuranceNo') or item.get('insurance_no') or '').strip(),
                    (item.get('custodyTypeMain') or item.get('custody_type_main') or '').strip(),
                    (item.get('custodyTypeSub') or item.get('custody_type_sub') or '').strip(),
                    (item.get('unitCode') or item.get('unit_code') or '').strip(),
                    (item.get('unitName') or item.get('unit_name') or '').strip(),
                    (item.get('lifeStatusMain') or item.get('life_status_main') or '').strip(),
                    (item.get('lifeStatusSub') or item.get('life_status_sub') or '').strip(),
                    (item.get('custodyDate') or item.get('custody_date') or '').strip(),
                    (item.get('birthDate') or item.get('birth_date') or '').strip(),
                    (item.get('workDate') or item.get('work_date') or '').strip(),
                    (item.get('retireDate') or item.get('retire_date') or '').strip(),
                    (item.get('disabilityDate') or item.get('disability_date') or '').strip(),
                    (item.get('deathDate') or item.get('death_date') or '').strip(),
                    (item.get('phone') or '').strip(),
                    (item.get('remark') or '').strip(),
                    (item.get('storageLocation') or item.get('storage_location') or '').strip(),
                    json.dumps(item.get('files') or [])
                ))
                inserted += 1
        except sqlite3.IntegrityError as e:
            failed.append({'code': archive_code, 'error': str(e)})
        except Exception as e:
            failed.append({'code': archive_code, 'error': str(e)})
    
    conn.commit()
    conn.close()
    return jsonify({
        'success': True,
        'inserted': inserted,
        'updated': updated,
        'failed': failed,
        'message': f'导入完成：新增 {inserted} 条，更新 {updated} 条' + (f'，失败 {len(failed)} 条' if failed else '')
    })

# 批量删除档案
@app.route('/api/archives/batch-delete', methods=['POST'])
def batch_delete_archives():
    data = request.json
    ids = data.get('ids', [])
    if not ids:
        return jsonify({'success': False, 'message': '未选择要删除的档案'})
    
    conn = get_db()
    placeholders = ','.join('?' * len(ids))
    conn.execute(f'DELETE FROM archives WHERE id IN ({placeholders})', ids)
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': f'成功删除 {len(ids)} 条档案'})

# 文件上传
@app.route('/api/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({'success': False, 'message': '没有文件'})
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'success': False, 'message': '未选择文件'})
    
    if file:
        filename = secure_filename(file.filename)
        unique_name = f"{uuid.uuid4()}_{filename}"
        file.save(os.path.join(UPLOAD_FOLDER, unique_name))
        return jsonify({
            'success': True,
            'filename': unique_name,
            'original_name': filename
        })

# 文件下载
@app.route('/api/download/<filename>')
def download_file(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)

# 业务办理
@app.route('/api/business', methods=['POST'])
def create_business():
    data = request.json
    conn = get_db()
    c = conn.execute('''
        INSERT INTO business (archive_id, business_type, business_data, handler)
        VALUES (?, ?, ?, ?)
    ''', (
        data.get('archive_id'),
        data.get('business_type'),
        json.dumps(data.get('business_data', {})),
        data.get('handler')
    ))
    conn.commit()
    new_id = c.lastrowid
    conn.close()
    return jsonify({'success': True, 'id': new_id, 'message': '业务办理成功'})

# 获取业务列表
@app.route('/api/business', methods=['GET'])
def get_business():
    archive_id = request.args.get('archive_id')
    conn = get_db()
    
    if archive_id:
        business = conn.execute(
            'SELECT * FROM business WHERE archive_id = ? ORDER BY created_at DESC',
            (archive_id,)
        ).fetchall()
    else:
        business = conn.execute('SELECT * FROM business ORDER BY created_at DESC').fetchall()
    
    conn.close()
    
    result = []
    for row in business:
        item = dict(row)
        if item['business_data']:
            item['business_data'] = json.loads(item['business_data'])
        result.append(item)
    
    return jsonify({'success': True, 'data': result})

# Excel导入
@app.route('/api/import', methods=['POST'])
def import_excel():
    data = request.json
    imported = 0
    failed = 0
    errors = []
    
    conn = get_db()
    for row in data.get('data', []):
        try:
            # 解析身份证
            gender, birth_date = None, None
            if row.get('身份证号') and len(row['身份证号']) == 18:
                gender, birth_date = parse_id_card(row['身份证号'])
            
            conn.execute('''
                INSERT INTO archives (
                    archive_code, name, gender, id_card, insurance_no,
                    custody_type_main, custody_type_sub, unit_code, unit_name,
                    life_status_main, life_status_sub,
                    custody_date, birth_date, work_date, phone, remark
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                row.get('档案编码'),
                row.get('姓名'),
                gender or row.get('性别'),
                row.get('身份证号'),
                row.get('保险编号'),
                row.get('托管主类型'),
                row.get('托管子类型'),
                row.get('单位编码'),
                row.get('单位名称'),
                row.get('生存状态主类型'),
                row.get('生存状态子类型'),
                row.get('托管时间'),
                birth_date or row.get('出生日期'),
                row.get('参加工作时间'),
                row.get('联系电话'),
                row.get('备注')
            ))
            imported += 1
        except Exception as e:
            failed += 1
            errors.append(f"{row.get('姓名', '未知')}: {str(e)}")
    
    conn.commit()
    conn.close()
    
    return jsonify({
        'success': True,
        'imported': imported,
        'failed': failed,
        'errors': errors
    })

# Excel导出
@app.route('/api/export', methods=['GET'])
def export_excel():
    conn = get_db()
    archives = conn.execute('SELECT * FROM archives').fetchall()
    conn.close()
    
    data = []
    for row in archives:
        data.append({
            'ID': row['id'],
            '档案编码': row['archive_code'],
            '姓名': row['name'],
            '性别': row['gender'],
            '身份证号': row['id_card'],
            '保险编号': row['insurance_no'],
            '托管主类型': row['custody_type_main'],
            '托管子类型': row['custody_type_sub'],
            '单位编码': row['unit_code'],
            '单位名称': row['unit_name'],
            '生存状态主类型': row['life_status_main'],
            '生存状态子类型': row['life_status_sub'],
            '托管时间': row['custody_date'],
            '出生日期': row['birth_date'],
            '参加工作时间': row['work_date'],
            '退休时间': row['retire_date'],
            '联系电话': row['phone'],
            '备注': row['remark']
        })
    
    return jsonify({'success': True, 'data': data})

# 数据库ID迁移端点（将旧的YYYYMMDD+N序号ID更新为新的1-N序号）
@app.route('/api/migrate-ids', methods=['POST'])
def migrate_ids_endpoint():
    """将客户端旧的ID（如26041000001）映射到新的服务器自增ID（1,2,3...）
    前端需要传入 { oldId: newId } 映射来更新本地数据
    """
    conn = get_db()
    cur = conn.execute('SELECT id, archive_code FROM archives ORDER BY id ASC')
    rows = cur.fetchall()
    conn.close()
    
    # 生成映射：按created_at顺序，旧的ID -> 新的顺序ID
    mapping = {}
    new_id = 1
    for row in rows:
        old_id = str(row['id'])
        mapping[old_id] = new_id
        new_id += 1
    
    return jsonify({
        'success': True,
        'mapping': mapping,
        'count': len(mapping),
        'message': 'ID映射生成成功，请更新本地localStorage'
    })

# 查找电子档案PDF和图片
@app.route('/find-pdf')
def find_pdf():
    folder = request.args.get('folder', '')
    prefix = request.args.get('prefix', '')
    
    if not folder or not prefix:
        return jsonify({'success': False, 'files': []})
    
    files = []
    # 支持的文件类型
    supported_extensions = ('.pdf', '.jpg', '.jpeg', '.png', '.gif', '.bmp')
    
    try:
        if os.path.exists(folder):
            for f in os.listdir(folder):
                if f.lower().endswith(supported_extensions) and f.startswith(prefix):
                    files.append(os.path.join(folder, f))
    except Exception as e:
        print(f"查找文件失败: {e}")
    
    return jsonify({'success': True, 'files': files})

# 按单位批量查找电子档案PDF和图片
@app.route('/find-pdfs-by-unit')
def find_pdfs_by_unit():
    unit_name = request.args.get('unit', '')
    
    if not unit_name:
        return jsonify({'success': False, 'files': []})
    
    result = {}
    # 支持的文件类型
    supported_extensions = ('.pdf', '.jpg', '.jpeg', '.png', '.gif', '.bmp')
    
    # 检查 D:\电子档案\单位名称 文件夹
    d_folder = os.path.join('D:\\电子档案', unit_name)
    g_folder = os.path.join('G:\\电子档案', unit_name)
    
    folders_to_check = []
    if os.path.exists(d_folder):
        folders_to_check.append(('D', d_folder))
    if os.path.exists(g_folder):
        folders_to_check.append(('G', g_folder))
    
    # 如果单位文件夹不存在，检查根目录
    if not folders_to_check:
        d_root = 'D:\\电子档案'
        g_root = 'G:\\电子档案'
        if os.path.exists(d_root):
            folders_to_check.append(('D', d_root))
        if os.path.exists(g_root):
            folders_to_check.append(('G', g_root))
    
    for source, folder in folders_to_check:
        try:
            for f in os.listdir(folder):
                if f.lower().endswith(supported_extensions):
                    # 提取前5位作为prefix
                    prefix = f[:5] if len(f) >= 5 else f
                    key = f"{unit_name}_{prefix}"
                    if key not in result:
                        result[key] = {
                            'prefix': prefix,
                            'files': []
                        }
                    result[key]['files'].append({
                        'name': f,
                        'path': os.path.join(folder, f),
                        'source': source
                    })
        except Exception as e:
            print(f"查找文件失败 ({folder}): {e}")
    
    return jsonify({'success': True, 'files': list(result.values())})

# 查看PDF或图片文件 - 使用 /view-file 避免被下载工具拦截
@app.route('/view-file')
def view_file():
    path = request.args.get('path', '')
    
    if not path:
        return "未指定文件路径", 400
    
    if not os.path.exists(path):
        return f"文件不存在: {path}", 404
    
    try:
        # 获取文件扩展名
        ext = path.lower().split('.')[-1] if '.' in path else ''
        
        # 根据扩展名设置 MIME 类型
        mime_types = {
            'pdf': 'application/pdf',
            'jpg': 'image/jpeg',
            'jpeg': 'image/jpeg',
            'png': 'image/png',
            'gif': 'image/gif',
            'bmp': 'image/bmp'
        }
        
        mimetype = mime_types.get(ext, 'application/pdf')
        
        # 读取文件
        with open(path, 'rb') as f:
            data = f.read()
        
        # 直接返回数据，不设置 Content-Disposition
        # 让浏览器根据 Content-Type 自动决定是显示还是下载
        from flask import Response
        response = Response(
            data,
            mimetype=mimetype,
            direct_passthrough=False
        )
        
        # 只设置必要的头信息
        response.headers['Content-Length'] = len(data)
        response.headers['X-Content-Type-Options'] = 'nosniff'
        # 不设置 Content-Disposition，让浏览器根据 mimetype 决定行为
        
        return response
    except Exception as e:
        print(f"读取文件失败: {e}")
        return f"读取文件失败: {e}", 500

# 静态文件服务
@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def static_files(path):
    return send_from_directory('.', path)

if __name__ == '__main__':
    init_db()
    print("=" * 50)
    print("人事档案托管管理系统已启动")
    print("=" * 50)
    print(f"数据库: {DATABASE}")
    print(f"上传目录: {UPLOAD_FOLDER}")
    print("-" * 50)
    print("默认用户:")
    print("  管理员: admin / admin123")
    print("  业务员: operator / op123")
    print("  查询员: query / query123")
    print("=" * 50)
    print("访问地址: http://localhost:5000")
    print("=" * 50)
    app.run(host='0.0.0.0', port=5000, debug=False, threaded=True)
