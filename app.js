// 数据存储
let archives = [];
let businessRecords = [];
let uploadedFiles = [];
let currentUser = null;
let queryMode = 'contains';
let electronicArchiveCache = {}; // 电子档案缓存

// 从服务器加载档案数据
async function loadArchivesFromServer() {
    try {
        const response = await fetch('/api/archives?t=' + Date.now());
        const result = await response.json();
        const data = result.data || result;
        if (data && data.length > 0) {
            archives = data.map(item => ({
                id: item.id,
                archiveCode: item.archive_code,
                name: item.name,
                gender: item.gender,
                idCard: item.id_card,
                insuranceNo: item.insurance_no,
                custodyTypeMain: item.custody_type_main,
                custodyTypeSub: item.custody_type_sub,
                unitCode: item.unit_code,
                unitName: item.unit_name,
                lifeStatusMain: item.life_status_main,
                lifeStatusSub: item.life_status_sub,
                custodyDate: item.custody_date,
                birthDate: item.birth_date,
                workDate: item.work_date,
                retireDate: item.retire_date,
                disabilityDate: item.disability_date,
                deathDate: item.death_date,
                phone: item.phone,
                remark: item.remark,
                files: item.files,
                storageLocation: item.storage_location,
                createdAt: item.created_at,
                updatedAt: item.updated_at
            }));
            // 数据加载后按档案编码升序排列
            archives.sort((a, b) => (a.archiveCode || '').localeCompare(b.archiveCode, undefined, { numeric: true }));
            // 从服务器获取ID映射并同步旧格式ID
            try {
                const mapResp = await fetch('/api/migrate-ids', { method: 'POST' });
                const mapResult = await mapResp.json();
                if (mapResult.success && mapResult.mapping) {
                    const mapping = mapResult.mapping;
                    let migratedCount = 0;
                    archives.forEach(archive => {
                        const oldId = String(archive.id);
                        const newId = mapping[oldId];
                        if (newId && oldId !== String(newId)) {
                            // 更新业务记录中的引用
                            businessRecords.forEach(r => { if (r.archiveId === oldId) r.archiveId = newId; });
                            // 更新操作日志中的引用
                            operationLogs.forEach(l => { if (l.archiveId === oldId) l.archiveId = newId; });
                            archive.id = newId;
                            migratedCount++;
                        }
                    });
                    if (migratedCount > 0) {
                        localStorage.setItem('businessRecords', JSON.stringify(businessRecords));
                        localStorage.setItem('operationLogs', JSON.stringify(operationLogs));
                        console.log(`已迁移 ${migratedCount} 条旧格式ID`);
                    }
                }
            } catch (e) {
                console.log('ID映射获取失败，跳过迁移:', e);
            }
            localStorage.setItem('archives', JSON.stringify(archives));
            console.log(`已从服务器加载 ${archives.length} 条档案数据`);
        }
    } catch (error) {
        console.error('从服务器加载失败，使用本地数据:', error);
        // 从本地加载时，检测并修复旧格式ID（1-58 → YYMMDDNNNNN）
        archives = JSON.parse(localStorage.getItem('archives')) || [];
        archives.sort((a, b) => (a.archiveCode || '').localeCompare(b.archiveCode, undefined, { numeric: true }));
        // 检测是否有旧格式ID（1-58等短数字）
        const needsMigration = archives.some(a => a.id && String(a.id).length <= 3);
        if (needsMigration && archives.length > 0) {
            console.warn('检测到旧格式ID，开始本地迁移...');
            // 从服务器获取映射
            fetch('/api/migrate-ids', { method: 'POST' })
                .then(r => r.json())
                .then(result => {
                    if (result.success && result.mapping) {
                        const mapping = result.mapping;
                        archives.forEach(archive => {
                            const oldId = String(archive.id);
                            const newId = mapping[oldId];
                            if (newId) {
                                businessRecords.forEach(r => { if (String(r.archiveId) === oldId) r.archiveId = newId; });
                                operationLogs.forEach(l => { if (String(l.archiveId) === oldId) l.archiveId = newId; });
                                archive.id = newId;
                            }
                        });
                        localStorage.setItem('businessRecords', JSON.stringify(businessRecords));
                        localStorage.setItem('operationLogs', JSON.stringify(operationLogs));
                        localStorage.setItem('archives', JSON.stringify(archives));
                        console.log(`本地ID迁移完成，共迁移 ${Object.keys(mapping).length} 条`);
                    }
                })
                .catch(() => {
                    console.warn('无法获取ID映射，尝试本地重新生成');
                    // 最后手段：基于今日日期重新生成所有ID（本地模式）
                    const today = new Date();
                    const yymmdd = String(today.getFullYear()).slice(2) +
                        String(today.getMonth() + 1).padStart(2, '0') +
                        String(today.getDate()).padStart(2, '0');
                    archives.forEach((archive, i) => {
                        const newId = parseInt(yymmdd + String(i + 1).padStart(5, '0'));
                        businessRecords.forEach(r => { if (r.archiveId === archive.id) r.archiveId = newId; });
                        operationLogs.forEach(l => { if (l.archiveId === archive.id) l.archiveId = newId; });
                        archive.id = newId;
                    });
                    localStorage.setItem('businessRecords', JSON.stringify(businessRecords));
                    localStorage.setItem('operationLogs', JSON.stringify(operationLogs));
                    localStorage.setItem('archives', JSON.stringify(archives));
                    console.log('本地ID重新生成完成');
                });
        }
    }
}

// 级联选项数据
const custodyTypeData = {
    '企改': [],
    '代理': ['职工', '57工', '灵活就业', '99补费', '失地农民'],
    '灵活就业': ['灵活就业', '99补费', '失地农民', '其他']
};

const lifeStatusData = {
    '在世人员': ['在职人员', '退休人员', '特殊保障人员'],
    '已故人员': ['在职死亡', '退休死亡']
};

const businessTypeNames = {
    'borrow': '档案借阅',
    'transfer': '档案转递',
    'insurance': '保险补费申请',
    'retire': '退休申请',
    'disability': '劳动能力鉴定申请',
    'allowance': '残病津贴申领',
    'funeral': '丧葬费申领'
};

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    document.getElementById('loginForm').addEventListener('submit', function(e) {
        e.preventDefault();
        login();
    });
    document.querySelectorAll('.header-nav-item').forEach(item => {
        item.addEventListener('click', function() {
            const page = this.dataset.page;
            switchPage(page);
        });
    });
    
    // ESC键清空查询
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            const queryPage = document.getElementById('queryPage');
            if (queryPage && queryPage.classList.contains('active')) {
                clearQuery();
            }
            // 关闭右键菜单
            hideContextMenu();
        }
    });
    
    // 点击其他地方关闭右键菜单
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.context-menu')) {
            hideContextMenu();
        }
    });
    
    // 复选框事件委托（支持Shift区间选择）
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('row-checkbox')) {
            const id = parseInt(e.target.dataset.id);
            const isChecked = e.target.checked;
            toggleSelect(id, isChecked, e);
        }
    });
    
    // 身份证号输入自动填充性别和出生日期（新增档案弹窗）
    document.getElementById('idCard').addEventListener('input', function() {
        parseIdCard();
    });
    
    // 身份证号输入自动填充性别和出生日期（快捷编辑弹窗）
    document.getElementById('quickEditIdCard').addEventListener('input', function() {
        parseQuickEditIdCard();
    });
    
    // 性别修改校验（新增档案弹窗）
    document.getElementById('gender').addEventListener('change', function() {
        validateGenderInput('idCard', 'gender');
    });
    
    // 出生日期修改校验（新增档案弹窗）
    document.getElementById('birthDate').addEventListener('change', function() {
        validateBirthDateInput('idCard', 'birthDate');
    });
    
    // 性别修改校验（快捷编辑弹窗）
    document.getElementById('quickEditGender').addEventListener('change', function() {
        validateGenderInput('quickEditIdCard', 'quickEditGender');
    });
    
    // 出生日期修改校验（快捷编辑弹窗）
    document.getElementById('quickEditBirthDate').addEventListener('change', function() {
        validateBirthDateInput('quickEditIdCard', 'quickEditBirthDate');
    });
});

// 登录
function login() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const users = {
        'admin': { name: '管理员', role: 'admin', password: 'admin123' },
        'operator': { name: '业务员', role: 'operator', password: 'op123' },
        'query': { name: '查询员', role: 'query', password: 'query123' }
    };
    const user = users[username];
    if (user && user.password === password) {
        currentUser = { username, ...user };
        document.getElementById('currentUserName').textContent = user.name;
        document.getElementById('currentUserRole').textContent = user.name;
        document.getElementById('loginPage').style.display = 'none';
        document.getElementById('appContainer').style.display = 'block';
        setupPermissions();
        // 从服务器加载数据，然后加载电子档案缓存，最后渲染表格
        loadArchivesFromServer().then(() => {
            loadElectronicArchivesCache().then(() => {
                renderArchiveTable();
                renderBusinessTable();
                renderQueryTable(null); // 初始化显示全部档案
            });
        });
        showToast('登录成功');
    } else {
        showToast('用户名或密码错误', 'error');
    }
}

function logout() {
    currentUser = null;
    document.getElementById('loginPage').style.display = 'flex';
    document.getElementById('appContainer').style.display = 'none';
    document.getElementById('loginForm').reset();
}

function setupPermissions() {
    if (currentUser.role === 'query') {
        document.getElementById('navArchives').style.display = 'none';
        document.getElementById('navBusiness').style.display = 'none';
    }
}

function switchPage(page) {
    document.querySelectorAll('.header-nav-item').forEach(item => item.classList.remove('active'));
    const navItem = document.querySelector(`[data-page="${page}"]`);
    if (navItem) navItem.classList.add('active');
    document.querySelectorAll('.page-section').forEach(section => section.classList.remove('active'));
    const pageSection = document.getElementById(page + 'Page');
    if (pageSection) pageSection.classList.add('active');
}

// 从身份证号解析性别和出生日期（支持15位和18位）
// 参数：idCardStr - 身份证号字符串
// 返回：{ gender, birthDate } 或 null
function extractFromIdCard(idCardStr) {
    if (!idCardStr) return null;
    const idCard = idCardStr.trim();
    
    let gender = null;
    let birthDate = null;
    
    if (idCard.length === 18) {
        // 18位身份证：第17位是性别码，第7-14位是出生日期
        const genderCode = parseInt(idCard.charAt(16));
        gender = genderCode % 2 === 1 ? '男' : '女';
        birthDate = `${idCard.substring(6, 10)}-${idCard.substring(10, 12)}-${idCard.substring(12, 14)}`;
    } else if (idCard.length === 15) {
        // 15位身份证：第15位是性别码，第7-12位是出生日期（年份为2位，默认19XX）
        const genderCode = parseInt(idCard.charAt(14));
        gender = genderCode % 2 === 1 ? '男' : '女';
        birthDate = `19${idCard.substring(6, 8)}-${idCard.substring(8, 10)}-${idCard.substring(10, 12)}`;
    }
    
    if (gender && birthDate) {
        return { gender, birthDate };
    }
    return null;
}

// 校验性别是否与身份证号一致（禁止修改为错误值）
function validateGenderInput(idCardFieldId, genderFieldId) {
    const idCard = document.getElementById(idCardFieldId).value.trim();
    const genderField = document.getElementById(genderFieldId);
    const gender = genderField.value;
    
    if (!idCard || idCard.length < 15) return; // 身份证号不足则不校验
    
    const extracted = extractFromIdCard(idCard);
    if (!extracted) return;
    
    // 如果有身份证号推导的性别，且用户修改为不一致的值，立即纠正
    if (extracted.gender) {
        if (gender && gender !== extracted.gender) {
            showToast(`错误：根据身份证号，性别应为"${extracted.gender}"，不允许修改为"${gender}"`, 'error');
            genderField.value = extracted.gender;
        }
    }
}

// 校验出生日期是否与身份证号一致（禁止修改为错误值）
function validateBirthDateInput(idCardFieldId, birthDateFieldId) {
    const idCard = document.getElementById(idCardFieldId).value.trim();
    const birthDateField = document.getElementById(birthDateFieldId);
    const birthDate = birthDateField.value;
    
    if (!idCard || idCard.length < 15) return; // 身份证号不足则不校验
    
    const extracted = extractFromIdCard(idCard);
    if (!extracted) return;
    
    // 如果有身份证号推导的出生日期，且用户修改为不一致的值，立即纠正
    if (extracted.birthDate) {
        if (birthDate && birthDate !== extracted.birthDate) {
            showToast(`错误：根据身份证号，出生日期应为"${extracted.birthDate}"，不允许修改为"${birthDate}"`, 'error');
            birthDateField.value = extracted.birthDate;
        }
    }
}

// 新增档案弹窗：身份证号输入后自动填充性别和出生日期
function parseIdCard() {
    const idCard = document.getElementById('idCard').value;
    const result = extractFromIdCard(idCard);
    if (result) {
        // 有有效身份证号时，强制填充正确的值
        const genderField = document.getElementById('gender');
        const birthDateField = document.getElementById('birthDate');
        
        // 如果当前值与身份证号推导的值不一致，提示并纠正
        if (genderField.value && genderField.value !== result.gender) {
            showToast(`已根据身份证号自动纠正性别：${result.gender}`, 'error');
        }
        if (birthDateField.value && birthDateField.value !== result.birthDate) {
            showToast(`已根据身份证号自动纠正出生日期：${result.birthDate}`, 'error');
        }
        
        genderField.value = result.gender;
        birthDateField.value = result.birthDate;
    }
}

// 快捷编辑弹窗：身份证号输入后自动填充性别和出生日期
function parseQuickEditIdCard() {
    const idCard = document.getElementById('quickEditIdCard').value;
    const result = extractFromIdCard(idCard);
    if (result) {
        const genderField = document.getElementById('quickEditGender');
        const birthDateField = document.getElementById('quickEditBirthDate');
        
        // 如果当前值与身份证号推导的值不一致，提示并纠正
        if (genderField.value && genderField.value !== result.gender) {
            showToast(`已根据身份证号自动纠正性别：${result.gender}`, 'error');
        }
        if (birthDateField.value && birthDateField.value !== result.birthDate) {
            showToast(`已根据身份证号自动纠正出生日期：${result.birthDate}`, 'error');
        }
        
        genderField.value = result.gender;
        birthDateField.value = result.birthDate;
    }
}

function updateCustodySub() {
    const mainType = document.getElementById('custodyTypeMain').value;
    const subSelect = document.getElementById('custodyTypeSub');
    subSelect.innerHTML = '<option value="">请选择子类型</option>';
    if (custodyTypeData[mainType]) {
        custodyTypeData[mainType].forEach(sub => {
            subSelect.innerHTML += `<option value="${sub}">${sub}</option>`;
        });
    }
}

function updateLifeStatusSub() {
    const mainType = document.getElementById('lifeStatusMain').value;
    const subSelect = document.getElementById('lifeStatusSub');
    subSelect.innerHTML = '<option value="">请选择子类型</option>';
    if (lifeStatusData[mainType]) {
        lifeStatusData[mainType].forEach(sub => {
            subSelect.innerHTML += `<option value="${sub}">${sub}</option>`;
        });
    }
}

// 保存所有档案到localStorage
function saveArchives() {
    localStorage.setItem('archives', JSON.stringify(archives));
}

// 15位身份证转18位
function idCard15to18(idCard15) {
    if (!idCard15 || idCard15.length !== 15) return idCard15;
    const factors = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
    const checkCodes = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
    let id17 = idCard15.substring(0, 6) + '19' + idCard15.substring(6);
    let sum = 0;
    for (let i = 0; i < 17; i++) {
        sum += parseInt(id17.charAt(i)) * factors[i];
    }
    return id17 + checkCodes[sum % 11];
}

async function saveArchive() {
    const id = document.getElementById('archiveId').value;
    const archiveCode = document.getElementById('archiveCode').value;
    const name = document.getElementById('personName').value;
    if (!archiveCode || !name) {
        showToast('请填写必填字段', 'error');
        return;
    }
    const existingIndex = archives.findIndex(a => a.archiveCode === archiveCode && a.id !== id);
    if (existingIndex !== -1 && !id) {
        showToast('档案编码已存在', 'error');
        return;
    }
    const filesToSave = Array.isArray(uploadedFiles) ? uploadedFiles : [];
    // 身份证15位自动转18位
    let idCardInput = document.getElementById('idCard').value.trim();
    if (idCardInput.length === 15) {
        idCardInput = idCard15to18(idCardInput);
        document.getElementById('idCard').value = idCardInput;
    }
    
    // 从身份证号强制填充正确的性别和出生日期
    let gender = document.getElementById('gender').value;
    let birthDate = document.getElementById('birthDate').value;
    const extracted = extractFromIdCard(idCardInput);
    
    if (extracted) {
        // 强制使用身份证号推导的值
        gender = extracted.gender;
        birthDate = extracted.birthDate;
        document.getElementById('gender').value = gender;
        document.getElementById('birthDate').value = birthDate;
    }
    
    const archive = {
        archiveCode: archiveCode,
        name: name,
        gender: gender,
        idCard: idCardInput,
        storageLocation: document.getElementById('storageLocation').value,
        insuranceNo: document.getElementById('insuranceNo').value,
        custodyTypeMain: document.getElementById('custodyTypeMain').value,
        custodyTypeSub: document.getElementById('custodyTypeSub').value,
        unitCode: document.getElementById('unitCode').value,
        unitName: document.getElementById('unitName').value,
        lifeStatusMain: document.getElementById('lifeStatusMain').value,
        lifeStatusSub: document.getElementById('lifeStatusSub').value,
        custodyDate: document.getElementById('custodyDate').value,
        birthDate: birthDate,
        workDate: document.getElementById('workDate').value,
        retireDate: document.getElementById('retireDate').value,
        disabilityDate: document.getElementById('disabilityDate').value,
        deathDate: document.getElementById('deathDate').value,
        phone: document.getElementById('phone').value,
        remark: document.getElementById('remark').value,
        files: filesToSave.map(f => ({ name: f.name, url: f.url, size: f.size, type: f.type })),
        createdAt: id ? archives.find(a => a.id === id)?.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    if (id) {
        // 编辑模式：同时更新本地和服务器
        archive.id = id;
        const index = archives.findIndex(a => a.id === id);
        if (index !== -1) archives[index] = archive;
        localStorage.setItem('archives', JSON.stringify(archives));
        renderArchiveTable();
        // 同步服务器
        fetch(`/api/archives/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(archive)
        }).then(res => res.json()).then(result => {
            if (result.success) showToast('档案更新成功');
            else showToast('档案更新失败：' + result.message, 'error');
        }).catch(() => showToast('档案更新成功（服务器同步失败）'));
    } else {
        // 新建模式：先发到服务器获取真实ID，再更新本地
        fetch('/api/archives', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(archive)
        }).then(res => res.json()).then(result => {
            if (result.success) {
                archive.id = result.id;
                archives.push(archive);
                localStorage.setItem('archives', JSON.stringify(archives));
                clearArchiveForm();
                renderArchiveTable();
                showToast('档案添加成功');
            } else {
                showToast('添加失败：' + result.message, 'error');
            }
        }).catch(err => {
            console.error('添加失败:', err);
            showToast('添加失败：服务器错误', 'error');
        });
    }
}

function clearArchiveForm() {
    document.getElementById('archiveForm').reset();
    document.getElementById('archiveId').value = '';
    document.getElementById('archiveIdDisplay').value = '';
    uploadedFiles = [];
    renderFileList();
}

function editArchive(id) {
    const archive = archives.find(a => a.id === id);
    if (!archive) return;
    document.getElementById('archiveId').value = archive.id;
    document.getElementById('archiveIdDisplay').value = archive.id;
    document.getElementById('archiveCode').value = archive.archiveCode;
    document.getElementById('personName').value = archive.name;
    document.getElementById('gender').value = archive.gender || '';
    document.getElementById('idCard').value = archive.idCard || '';
    document.getElementById('storageLocation').value = archive.storageLocation || '';
    document.getElementById('insuranceNo').value = archive.insuranceNo || '';
    document.getElementById('custodyTypeMain').value = archive.custodyTypeMain || '';
    updateCustodySub();
    document.getElementById('custodyTypeSub').value = archive.custodyTypeSub || '';
    document.getElementById('unitCode').value = archive.unitCode || '';
    document.getElementById('unitName').value = archive.unitName || '';
    document.getElementById('lifeStatusMain').value = archive.lifeStatusMain || '';
    updateLifeStatusSub();
    document.getElementById('lifeStatusSub').value = archive.lifeStatusSub || '';
    document.getElementById('custodyDate').value = archive.custodyDate || '';
    document.getElementById('birthDate').value = archive.birthDate || '';
    document.getElementById('workDate').value = archive.workDate || '';
    document.getElementById('retireDate').value = archive.retireDate || '';
    document.getElementById('disabilityDate').value = archive.disabilityDate || '';
    document.getElementById('deathDate').value = archive.deathDate || '';
    document.getElementById('phone').value = archive.phone || '';
    document.getElementById('remark').value = archive.remark || '';
    uploadedFiles = [];
    if (archive.files && Array.isArray(archive.files)) {
        uploadedFiles = archive.files.map(f => ({ name: f.name || '', url: f.url || '', size: f.size || 0, type: f.type || '' }));
    }
    renderFileList();
    // 根据身份证号自动纠正性别和出生日期
    parseIdCard();
    document.getElementById('archiveForm').scrollIntoView({ behavior: 'smooth' });
}

function deleteArchive(id) {
    if (currentUser.role === 'operator') {
        showToast('您没有删除权限', 'error');
        return;
    }
    if (!confirm('确定要删除该档案吗？')) return;
    
    // 调用服务器API删除
    fetch(`/api/archives/${id}`, {
        method: 'DELETE'
    })
    .then(response => response.json())
    .then(result => {
        if (result.success) {
            archives = archives.filter(a => a.id !== id);
            localStorage.setItem('archives', JSON.stringify(archives));
            renderArchiveTable();
            renderQueryTable(null);
            showToast('档案已删除');
        } else {
            showToast(result.message || '删除失败', 'error');
        }
    })
    .catch(error => {
        console.error('删除失败:', error);
        showToast('删除失败，请检查网络连接', 'error');
    });
}

function renderArchiveTable(data = archives) {
    // 显示所有档案（不再限制近10日）
    const tbody = document.getElementById('archiveTable');
    const recordCount = document.getElementById('archiveRecordCount');
    if (recordCount) recordCount.textContent = `共 ${data.length} 条记录`;
    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="23" style="text-align:center;padding:0.5rem;color:var(--text-light);white-space:nowrap;">暂无数据</td></tr>';
        return;
    }
    
    // 预处理：检测重复身份证号
    const idCardMap = {};
    data.forEach(archive => {
        if (archive.idCard && archive.idCard.trim()) {
            const idCard = archive.idCard.trim();
            if (!idCardMap[idCard]) {
                idCardMap[idCard] = [];
            }
            idCardMap[idCard].push(archive.archiveCode);
        }
    });
    
    // 预处理：检测重复档案编码
    const archiveCodeMap = {};
    data.forEach(a => {
        const code = a.archiveCode;
        if (code) {
            if (!archiveCodeMap[code]) archiveCodeMap[code] = [];
            archiveCodeMap[code].push(a);
        }
    });
    const archiveDupIds = new Set();
    Object.values(archiveCodeMap).forEach(arr => {
        if (arr.length > 1) arr.forEach(a => archiveDupIds.add(a.id));
    });
    
    // 预处理：检测重复单位编码（仅在同一单位内比对）
    const unitCodeMap = {};
    data.forEach(a => {
        const key = (a.unitName || '') + '||' + (a.unitCode || '');
        if (a.unitCode) {
            if (!unitCodeMap[key]) unitCodeMap[key] = [];
            unitCodeMap[key].push(a);
        }
    });
    const unitDupIds = new Set();
    Object.values(unitCodeMap).forEach(arr => {
        if (arr.length > 1) arr.forEach(a => unitDupIds.add(a.id));
    });
    
    // 预处理：检测档案编码不连续
    const archiveGapIds = new Set();
    for (let i = 1; i < data.length; i++) {
        const prev = parseInt(data[i-1].archiveCode);
        const curr = parseInt(data[i].archiveCode);
        if (!isNaN(prev) && !isNaN(curr) && Math.abs(curr - prev) > 1) {
            archiveGapIds.add(data[i-1].id);
            archiveGapIds.add(data[i].id);
        }
    }
    
    // 预处理：检测单位编码不连续（同一单位内）
    const unitGapIds = new Set();
    for (let i = 1; i < data.length; i++) {
        if (data[i].unitName === data[i-1].unitName) {
            const prev = parseInt(data[i-1].unitCode);
            const curr = parseInt(data[i].unitCode);
            if (!isNaN(prev) && !isNaN(curr) && Math.abs(curr - prev) > 1) {
                unitGapIds.add(data[i-1].id);
                unitGapIds.add(data[i].id);
            }
        }
    }
    
    tbody.innerHTML = data.map((archive, index) => {
        // 存放位置链接
        let storageHtml = archive.storageLocation || '-';
        if (archive.storageLocation) {
            const prefix = archive.storageLocation.match(/^[A-Z]\d+/);
            if (prefix) {
                const pdfPath = `G:\\${prefix[0]}.pdf`;
                storageHtml = `<a href="javascript:void(0)" onclick="openPdfByPath('${pdfPath.replace(/\\/g, '\\\\')}')" style="color:var(--primary);text-decoration:underline;cursor:pointer;">${archive.storageLocation}</a>`;
            }
        }
        
        // 电子档案链接 - 使用缓存显示实际文件名
        let electronicHtml = getElectronicArchiveHtml(archive.unitName, archive.archiveCode);
        
        // 身份证号显示 - 检测重复和位数
        let idCardHtml = archive.idCard || '-';
        if (archive.idCard && archive.idCard.trim()) {
            const idCard = archive.idCard.trim();
            const idCardLength = idCard.replace(/^'/, '').length; // 去除前缀单引号后计算长度
            const cleanIdCard = idCard.replace(/^'/, '');
            
            // 检查位数是否正确（15位或18位）
            const isValidLength = cleanIdCard.length === 15 || cleanIdCard.length === 18;
            
            // 检查是否重复
            const duplicates = idCardMap[idCard] || [];
            const isDuplicate = duplicates.length > 1;
            
            if (!isValidLength || isDuplicate) {
                let bgColor = '';
                let tooltip = '';
                
                if (!isValidLength && isDuplicate) {
                    // 既有位数问题又有重复
                    bgColor = 'background:linear-gradient(90deg,#ff6b6b 50%,#ffa500 50%);color:white;';
                    tooltip = `位数错误(${cleanIdCard.length}位)，与档案编码 ${duplicates.filter(c => c !== archive.archiveCode).join('、')} 重复`;
                } else if (!isValidLength) {
                    // 只有位数问题
                    bgColor = 'background:#ffa500;color:white;';
                    tooltip = `身份证位数错误：${cleanIdCard.length}位（应为15或18位）`;
                } else if (isDuplicate) {
                    // 只有重复
                    bgColor = 'background:#ff6b6b;color:white;';
                    tooltip = `与档案编码 ${duplicates.filter(c => c !== archive.archiveCode).join('、')} 重复`;
                }
                
                idCardHtml = `<span style="${bgColor}padding:2px 6px;border-radius:3px;cursor:help;" title="${tooltip}">${archive.idCard}</span>`;
            }
        }
        
        return `<tr oncontextmenu="showContextMenu(event, ${archive.id})">
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${index + 1}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.id}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;${archiveDupIds.has(archive.id) ? 'background:rgba(220,53,69,0.12);' : ''}${archiveGapIds.has(archive.id) ? 'border-left:3px solid #8b5cf6;border-right:3px solid #8b5cf6;' : ''}">${archive.archiveCode}${archiveDupIds.has(archive.id) ? '<span style="display:inline-block;background:#dc3545;color:white;border-radius:50%;width:18px;height:18px;line-height:18px;text-align:center;font-size:11px;margin-left:4px;cursor:help;vertical-align:middle;" title="档案编码重复：' + archiveCodeMap[archive.archiveCode].filter(a => a.id !== archive.id).map(a => a.name).join('、') + '">!</span>' : ''}${archiveGapIds.has(archive.id) && !archiveDupIds.has(archive.id) ? '<span style="display:inline-block;background:#8b5cf6;color:white;border-radius:50%;width:18px;height:18px;line-height:18px;text-align:center;font-size:11px;margin-left:4px;cursor:help;vertical-align:middle;" title="档案编码不连续">⚡</span>' : ''}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;${unitDupIds.has(archive.id) ? 'background:rgba(255,193,7,0.18);' : ''}${unitGapIds.has(archive.id) ? 'border-left:3px solid #6366f1;border-right:3px solid #6366f1;' : ''}">${archive.unitCode || '-'}${unitDupIds.has(archive.id) ? '<span style="display:inline-block;background:#ffc107;color:#333;border-radius:50%;width:18px;height:18px;line-height:18px;text-align:center;font-size:11px;margin-left:4px;cursor:help;vertical-align:middle;" title="单位编码重复（同单位内）：' + unitCodeMap[(archive.unitName||'')+'||'+(archive.unitCode||'')].filter(a => a.id !== archive.id).map(a => a.name).join('、') + '">!</span>' : ''}${unitGapIds.has(archive.id) && !unitDupIds.has(archive.id) ? '<span style="display:inline-block;background:#6366f1;color:white;border-radius:50%;width:18px;height:18px;line-height:18px;text-align:center;font-size:11px;margin-left:4px;cursor:help;vertical-align:middle;" title="单位编码不连续">⚡</span>' : ''}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.unitName || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.name}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.gender || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${idCardHtml}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${storageHtml}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.insuranceNo || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.custodyTypeMain || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.custodyTypeSub || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.lifeStatusMain || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.lifeStatusSub || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.custodyDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.birthDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.workDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.retireDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.disabilityDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.deathDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.phone || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;max-width:150px;overflow:hidden;text-overflow:ellipsis;">${archive.remark || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${electronicHtml}</td>
        </tr>`;
    }).join('');
}

function viewArchiveDetail(id) {
    const archive = archives.find(a => a.id === id);
    if (!archive) return;
    const content = document.getElementById('archiveDetailContent');
    content.innerHTML = `<div class="form-grid">
        <div class="form-group"><label class="form-label">ID</label><div class="form-input" style="background:var(--bg)">${archive.id}</div></div>
        <div class="form-group"><label class="form-label">档案编码</label><div class="form-input" style="background:var(--bg)">${archive.archiveCode}</div></div>
        <div class="form-group"><label class="form-label">姓名</label><div class="form-input" style="background:var(--bg)">${archive.name}</div></div>
        <div class="form-group"><label class="form-label">性别</label><div class="form-input" style="background:var(--bg)">${archive.gender || '-'}</div></div>
        <div class="form-group"><label class="form-label">身份证号</label><div class="form-input" style="background:var(--bg)">${archive.idCard || '-'}</div></div>
        <div class="form-group"><label class="form-label">保险编号</label><div class="form-input" style="background:var(--bg)">${archive.insuranceNo || '-'}</div></div>
        <div class="form-group"><label class="form-label">托管类型</label><div class="form-input" style="background:var(--bg)">${archive.custodyTypeMain || '-'} ${archive.custodyTypeSub || ''}</div></div>
        <div class="form-group"><label class="form-label">生存状态</label><div class="form-input" style="background:var(--bg)">${archive.lifeStatusMain || '-'} ${archive.lifeStatusSub || ''}</div></div>
        <div class="form-group"><label class="form-label">单位编码</label><div class="form-input" style="background:var(--bg)">${archive.unitCode || '-'}</div></div>
        <div class="form-group"><label class="form-label">单位名称</label><div class="form-input" style="background:var(--bg)">${archive.unitName || '-'}</div></div>
        <div class="form-group"><label class="form-label">出生日期</label><div class="form-input" style="background:var(--bg)">${archive.birthDate || '-'}</div></div>
        <div class="form-group"><label class="form-label">联系电话</label><div class="form-input" style="background:var(--bg)">${archive.phone || '-'}</div></div>
    </div>`;
    document.getElementById('archiveModal').classList.add('active');
}

function closeArchiveModal() {
    document.getElementById('archiveModal').classList.remove('active');
}

function handleFileUpload(event) {
    const files = event.target.files;
    for (let file of files) {
        const existingIndex = uploadedFiles.findIndex(f => f.name === file.name);
        const fileObj = { name: file.name, url: URL.createObjectURL(file), size: file.size, type: file.type };
        if (existingIndex !== -1) {
            uploadedFiles[existingIndex] = fileObj;
        } else {
            uploadedFiles.push(fileObj);
        }
    }
    document.getElementById('fileInput').value = '';
    renderFileList();
}

function renderFileList() {
    const list = document.getElementById('fileList');
    if (!uploadedFiles || uploadedFiles.length === 0) {
        list.innerHTML = '';
        return;
    }
    list.innerHTML = uploadedFiles.map((f, index) => {
        const sizeStr = f.size ? `(${(f.size / 1024).toFixed(2)}KB)` : '';
        return `<div class="file-item"><span>${f.name} ${sizeStr}</span><button type="button" class="btn btn-danger" style="padding:0.25rem 0.5rem;font-size:0.75rem;" onclick="removeFile(${index})">删除</button></div>`;
    }).join('');
}

function removeFile(index) {
    if (uploadedFiles[index] && uploadedFiles[index].url) URL.revokeObjectURL(uploadedFiles[index].url);
    uploadedFiles.splice(index, 1);
    renderFileList();
}

function selectBusinessType(type) {
    document.querySelectorAll('.business-type-card').forEach(card => card.classList.remove('selected'));
    event.currentTarget.classList.add('selected');
    document.getElementById('businessType').value = type;
    document.getElementById('businessFormTitle').textContent = businessTypeNames[type];
    document.getElementById('businessFormCard').style.display = 'block';
    document.getElementById('businessForm').reset();
}

function cancelBusiness() {
    document.getElementById('businessFormCard').style.display = 'none';
    document.querySelectorAll('.business-type-card').forEach(card => card.classList.remove('selected'));
}

function loadArchiveByCode() {
    const code = document.getElementById('businessArchiveCode').value;
    const archive = archives.find(a => a.archiveCode === code);
    if (archive) {
        document.getElementById('businessName').value = archive.name;
        document.getElementById('businessIdCard').value = archive.idCard || '';
    } else {
        document.getElementById('businessName').value = '';
        document.getElementById('businessIdCard').value = '';
    }
}

function submitBusiness() {
    const type = document.getElementById('businessType').value;
    const archiveCode = document.getElementById('businessArchiveCode').value;
    const handler = document.getElementById('businessHandler').value;
    if (!archiveCode || !handler) {
        showToast('请填写必填字段', 'error');
        return;
    }
    const archive = archives.find(a => a.archiveCode === archiveCode);
    if (!archive) {
        showToast('档案编码不存在', 'error');
        return;
    }
    const record = {
        id: Date.now().toString(),
        type: type,
        typeName: businessTypeNames[type],
        archiveCode: archiveCode,
        archiveId: archive.id,
        name: archive.name,
        handler: handler,
        remark: document.getElementById('businessRemark').value,
        status: '进行中',
        createdAt: new Date().toISOString()
    };
    businessRecords.push(record);
    localStorage.setItem('businessRecords', JSON.stringify(businessRecords));
    showToast('业务办理成功');
    cancelBusiness();
    renderBusinessTable();
}

function renderBusinessTable() {
    const tbody = document.getElementById('businessTable');
    if (businessRecords.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--text-light);">暂无记录</td></tr>';
        return;
    }
    tbody.innerHTML = businessRecords.slice().reverse().map(record => `<tr>
        <td>${new Date(record.createdAt).toLocaleString()}</td>
        <td>${record.typeName}</td>
        <td>${record.archiveCode}</td>
        <td>${record.name}</td>
        <td>${record.handler}</td>
        <td><span class="badge badge-warning">${record.status}</span></td>
    </tr>`).join('');
}

function setQueryMode(mode) { queryMode = mode; }
function setQueryModeFromSelect(mode) { queryMode = mode; }
function handleQueryKeyPress(event) { if (event.key === 'Enter') applyQuery(); }

function updateQueryCustodySub() {
    const mainType = document.getElementById('queryCustodyMain').value;
    const subSelect = document.getElementById('queryCustodySub');
    subSelect.innerHTML = '<option value="">全部</option>';
    if (custodyTypeData[mainType]) {
        custodyTypeData[mainType].forEach(sub => { subSelect.innerHTML += `<option value="${sub}">${sub}</option>`; });
    }
}

function updateQueryLifeSub() {
    const mainType = document.getElementById('queryLifeMain').value;
    const subSelect = document.getElementById('queryLifeSub');
    subSelect.innerHTML = '<option value="">全部</option>';
    if (lifeStatusData[mainType]) {
        lifeStatusData[mainType].forEach(sub => { subSelect.innerHTML += `<option value="${sub}">${sub}</option>`; });
    }
}

function applyQuery() {
    const filters = {
        name: document.getElementById('queryName').value,
        idCard: document.getElementById('queryIdCard').value,
        custodyTypeMain: document.getElementById('queryCustodyMain').value,
        custodyTypeSub: document.getElementById('queryCustodySub').value,
        lifeStatusMain: document.getElementById('queryLifeMain').value,
        lifeStatusSub: document.getElementById('queryLifeSub').value,
        unitName: document.getElementById('queryUnitName').value,
        archiveCode: document.getElementById('queryArchiveCode').value,
        phone: document.getElementById('queryPhone').value
    };
    
    // 检查是否有查询条件
    const hasFilters = Object.values(filters).some(v => v && v.trim() !== '');
    
    if (!hasFilters) {
        // 没有查询条件，显示全部档案
        renderQueryTable(null);
        return;
    }
    
    let result = archives.filter(archive => {
        for (let [key, value] of Object.entries(filters)) {
            if (!value) continue;
            let archiveValue = '';
            switch(key) {
                case 'name': archiveValue = archive.name; break;
                case 'idCard': archiveValue = archive.idCard; break;
                case 'custodyTypeMain': archiveValue = archive.custodyTypeMain; break;
                case 'custodyTypeSub': archiveValue = archive.custodyTypeSub; break;
                case 'lifeStatusMain': archiveValue = archive.lifeStatusMain; break;
                case 'lifeStatusSub': archiveValue = archive.lifeStatusSub; break;
                case 'unitName': archiveValue = archive.unitName; break;
                case 'archiveCode': archiveValue = archive.archiveCode; break;
                case 'phone': archiveValue = archive.phone; break;
            }
            archiveValue = (archiveValue || '').toLowerCase();
            value = value.toLowerCase();
            switch(queryMode) {
                case 'exact': if (archiveValue !== value) return false; break;
                case 'contains': if (!archiveValue.includes(value)) return false; break;
                case 'startswith': if (!archiveValue.startsWith(value)) return false; break;
                case 'endswith': if (!archiveValue.endsWith(value)) return false; break;
                case 'not_contains': if (archiveValue.includes(value)) return false; break;
            }
        }
        return true;
    });
    renderQueryTable(result);
    // 查询完成后隐藏侧边栏
    collapseQuerySidebar();
}

function clearQuery() {
    // 清空查询输入框，但保留匹配模式
    document.querySelectorAll('#querySidebar .form-input').forEach(input => { 
        if (input.id !== 'queryModeSelect') input.value = ''; 
    });
    document.querySelectorAll('#querySidebar .form-select').forEach(select => { 
        if (select.id !== 'queryModeSelect' && select.id !== 'queryCustodySub' && select.id !== 'queryLifeSub') select.value = ''; 
    });
    // 重置子类型下拉框
    document.getElementById('queryCustodySub').innerHTML = '<option value="">全部</option>';
    document.getElementById('queryLifeSub').innerHTML = '<option value="">全部</option>';
    // 清空后显示全部档案
    renderQueryTable(null);
}

function renderQueryTable(matchedData = null) {
    const tbody = document.getElementById('queryTable');
    
    // 显示全部档案，查询结果排在前面并高亮显示
    let displayData;
    let matchedIds = new Set();
    
    // 保存当前显示的档案列表，用于Shift区间选择
    currentDisplayArchives = [];
    
    if (matchedData !== null && matchedData.length > 0) {
        matchedIds = new Set(matchedData.map(a => a.id));
        const matched = matchedData;
        const unmatched = archives.filter(a => !matchedIds.has(a.id));
        displayData = [...matched, ...unmatched];
    } else if (matchedData !== null && matchedData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="23" style="text-align:center;padding:0.5rem;color:var(--text-light);white-space:nowrap;">无匹配记录</td></tr>';
        document.getElementById('queryResultCount').textContent = `共 0 条匹配（显示全部 ${archives.length} 条）`;
        return;
    } else {
        displayData = archives;
    }
    
    // 保存当前显示的档案列表和查询结果
    currentDisplayArchives = displayData;
    lastMatchedData = matchedData;
    
    const matchCount = matchedData ? matchedData.length : archives.length;
    document.getElementById('queryResultCount').textContent = matchedData 
        ? `共 ${matchCount} 条匹配（显示全部 ${archives.length} 条）` 
        : `共 ${archives.length} 条记录`;
    
    if (displayData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="23" style="text-align:center;padding:0.5rem;color:var(--text-light);white-space:nowrap;">暂无数据</td></tr>';
        return;
    }
    
    // 预处理：检测重复身份证号（基于全部档案）
    const idCardMap = {};
    archives.forEach(archive => {
        if (archive.idCard && archive.idCard.trim()) {
            const idCard = archive.idCard.trim();
            if (!idCardMap[idCard]) {
                idCardMap[idCard] = [];
            }
            idCardMap[idCard].push(archive.archiveCode);
        }
    });
    
    // 预处理：检测重复档案编码（基于当前显示数据）
    const archiveCodeMap = {};
    displayData.forEach(a => {
        const code = a.archiveCode;
        if (code) {
            if (!archiveCodeMap[code]) archiveCodeMap[code] = [];
            archiveCodeMap[code].push(a);
        }
    });
    const archiveDupIds = new Set();
    Object.values(archiveCodeMap).forEach(arr => {
        if (arr.length > 1) arr.forEach(a => archiveDupIds.add(a.id));
    });
    
    // 预处理：检测重复单位编码（仅在同一单位内比对）
    const unitCodeMap = {};
    displayData.forEach(a => {
        const key = (a.unitName || '') + '||' + (a.unitCode || '');
        if (a.unitCode) {
            if (!unitCodeMap[key]) unitCodeMap[key] = [];
            unitCodeMap[key].push(a);
        }
    });
    const unitDupIds = new Set();
    Object.values(unitCodeMap).forEach(arr => {
        if (arr.length > 1) arr.forEach(a => unitDupIds.add(a.id));
    });
    
    // 预处理：检测档案编码不连续（相邻行差值>1）
    const archiveGapIds = new Set();
    for (let i = 1; i < displayData.length; i++) {
        const prev = parseInt(displayData[i-1].archiveCode);
        const curr = parseInt(displayData[i].archiveCode);
        if (!isNaN(prev) && !isNaN(curr) && Math.abs(curr - prev) > 1) {
            archiveGapIds.add(displayData[i-1].id);
            archiveGapIds.add(displayData[i].id);
        }
    }
    
    // 预处理：检测单位编码不连续（同一单位内相邻行差值>1）
    const unitGapIds = new Set();
    for (let i = 1; i < displayData.length; i++) {
        if (displayData[i].unitName === displayData[i-1].unitName) {
            const prev = parseInt(displayData[i-1].unitCode);
            const curr = parseInt(displayData[i].unitCode);
            if (!isNaN(prev) && !isNaN(curr) && Math.abs(curr - prev) > 1) {
                unitGapIds.add(displayData[i-1].id);
                unitGapIds.add(displayData[i].id);
            }
        }
    }
    
    tbody.innerHTML = displayData.map((archive, index) => {
        const isMatched = matchedData === null || matchedIds.has(archive.id);
        const bgStyle = matchedData !== null && isMatched 
            ? 'background-color: rgba(56, 161, 105, 0.1);' 
            : '';
        const isChecked = selectedIds.has(archive.id);
        
        // 存放位置链接
        let storageHtml = archive.storageLocation || '-';
        if (archive.storageLocation) {
            const prefix = archive.storageLocation.match(/^[A-Z]\d+/);
            if (prefix) {
                const pdfPath = `G:\\${prefix[0]}.pdf`;
                storageHtml = `<a href="javascript:void(0)" onclick="openPdfByPath('${pdfPath.replace(/\\/g, '\\\\')}')" style="color:var(--primary);text-decoration:underline;cursor:pointer;">${archive.storageLocation}</a>`;
            }
        }
        
        // 电子档案链接 - 使用缓存显示实际文件名
        let electronicHtml = getElectronicArchiveHtml(archive.unitName, archive.archiveCode);
        
        // 身份证号显示 - 检测重复和位数
        let idCardHtml = archive.idCard || '-';
        if (archive.idCard && archive.idCard.trim()) {
            const idCard = archive.idCard.trim();
            const cleanIdCard = idCard.replace(/^'/, '');
            
            // 检查位数是否正确（15位或18位）
            const isValidLength = cleanIdCard.length === 15 || cleanIdCard.length === 18;
            
            // 检查是否重复
            const duplicates = idCardMap[idCard] || [];
            const isDuplicate = duplicates.length > 1;
            
            if (!isValidLength || isDuplicate) {
                let bgColor = '';
                let tooltip = '';
                
                if (!isValidLength && isDuplicate) {
                    bgColor = 'background:linear-gradient(90deg,#ff6b6b 50%,#ffa500 50%);color:white;';
                    tooltip = `位数错误(${cleanIdCard.length}位)，与档案编码 ${duplicates.filter(c => c !== archive.archiveCode).join('、')} 重复`;
                } else if (!isValidLength) {
                    bgColor = 'background:#ffa500;color:white;';
                    tooltip = `身份证位数错误：${cleanIdCard.length}位（应为15或18位）`;
                } else if (isDuplicate) {
                    bgColor = 'background:#ff6b6b;color:white;';
                    tooltip = `与档案编码 ${duplicates.filter(c => c !== archive.archiveCode).join('、')} 重复`;
                }
                
                idCardHtml = `<span style="${bgColor}padding:2px 6px;border-radius:3px;cursor:help;" title="${tooltip}">${archive.idCard}</span>`;
            }
        }
        
        return `<tr style="${bgStyle}" oncontextmenu="showContextMenu(event, ${archive.id})">
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;"><input type="checkbox" class="row-checkbox" data-id="${archive.id}" ${isChecked ? 'checked' : ''}></td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${index + 1}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.id}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;${archiveDupIds.has(archive.id) ? 'background:rgba(220,53,69,0.12);' : ''}${archiveGapIds.has(archive.id) ? 'border-left:3px solid #8b5cf6;border-right:3px solid #8b5cf6;' : ''}">${archive.archiveCode}${archiveDupIds.has(archive.id) ? '<span style="display:inline-block;background:#dc3545;color:white;border-radius:50%;width:18px;height:18px;line-height:18px;text-align:center;font-size:11px;margin-left:4px;cursor:help;vertical-align:middle;" title="档案编码重复：' + archiveCodeMap[archive.archiveCode].filter(a => a.id !== archive.id).map(a => a.name).join('、') + '">!</span>' : ''}${archiveGapIds.has(archive.id) && !archiveDupIds.has(archive.id) ? '<span style="display:inline-block;background:#8b5cf6;color:white;border-radius:50%;width:18px;height:18px;line-height:18px;text-align:center;font-size:11px;margin-left:4px;cursor:help;vertical-align:middle;" title="档案编码不连续">⚡</span>' : ''}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;${unitDupIds.has(archive.id) ? 'background:rgba(255,193,7,0.18);' : ''}${unitGapIds.has(archive.id) ? 'border-left:3px solid #6366f1;border-right:3px solid #6366f1;' : ''}">${archive.unitCode || '-'}${unitDupIds.has(archive.id) ? '<span style="display:inline-block;background:#ffc107;color:#333;border-radius:50%;width:18px;height:18px;line-height:18px;text-align:center;font-size:11px;margin-left:4px;cursor:help;vertical-align:middle;" title="单位编码重复（同单位内）：' + unitCodeMap[(archive.unitName||'')+'||'+(archive.unitCode||'')].filter(a => a.id !== archive.id).map(a => a.name).join('、') + '">!</span>' : ''}${unitGapIds.has(archive.id) && !unitDupIds.has(archive.id) ? '<span style="display:inline-block;background:#6366f1;color:white;border-radius:50%;width:18px;height:18px;line-height:18px;text-align:center;font-size:11px;margin-left:4px;cursor:help;vertical-align:middle;" title="单位编码不连续">⚡</span>' : ''}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.unitName || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.name}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.gender || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${idCardHtml}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${storageHtml}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.insuranceNo || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.custodyTypeMain || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.custodyTypeSub || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.lifeStatusMain || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.lifeStatusSub || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.custodyDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.birthDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.workDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.retireDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.disabilityDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.deathDate || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${archive.phone || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;max-width:150px;overflow:hidden;text-overflow:ellipsis;">${archive.remark || '-'}</td>
            <td style="white-space:nowrap;padding:0.5rem;text-align:center;">${electronicHtml}</td>
        </tr>`;
    }).join('');
}

// Excel导入导出
function importExcel() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.xlsx,.xls';
    input.onchange = function(e) {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function(event) {
            try {
                const data = new Uint8Array(event.target.result);
                const workbook = XLSX.read(data, { type: 'array', cellDates: true, cellNF: true });
                const worksheet = workbook.Sheets[workbook.SheetNames[0]];
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
                if (jsonData.length === 0) {
                    showToast('Excel文件为空', 'error');
                    return;
                }
                console.log('Excel总行数:', jsonData.length);
                console.log('Excel列名:', Object.keys(jsonData[0]));
                console.log('第1行数据:', jsonData[0]);
                let importCount = 0, updateCount = 0, skipCount = 0;
                const newArchives = [];
                const updateArchives = [];
                
                jsonData.forEach((row, idx) => {
                    // 尝试多种列名匹配
                    const archiveCode = String(row['档案编码'] || row['archiveCode'] || row['archive_code'] || '').trim();
                    if (!archiveCode) {
                        console.log(`第${idx+2}行跳过: 档案编码为空`);
                        skipCount++;
                        return;
                    }
                    
                    // 清理身份证号（去除前缀单引号）
                    let idCard = String(row['身份证号'] || '').trim();
                    if (idCard.startsWith("'")) idCard = idCard.substring(1);
                    
                    const existingIndex = archives.findIndex(a => String(a.archiveCode || '').trim() === archiveCode);
                    const archive = {
                        archiveCode: archiveCode,
                        name: String(row['姓名'] || '').trim(),
                        gender: String(row['性别'] || '').trim(),
                        idCard: idCard,
                        insuranceNo: String(row['保险编号'] || '').trim(),
                        custodyTypeMain: String(row['托管主类型'] || '').trim(),
                        custodyTypeSub: String(row['托管子类型'] || '').trim(),
                        unitCode: String(row['单位编码'] || '').trim(),
                        unitName: String(row['单位名称'] || '').trim(),
                        lifeStatusMain: String(row['生存状态主类型'] || '').trim(),
                        lifeStatusSub: String(row['生存状态子类型'] || '').trim(),
                        custodyDate: String(row['托管时间'] || '').trim(),
                        birthDate: String(row['出生日期'] || '').trim(),
                        workDate: String(row['参加工作时间'] || '').trim(),
                        retireDate: String(row['退休时间'] || '').trim(),
                        disabilityDate: String(row['残病津贴时间'] || '').trim(),
                        deathDate: String(row['死亡时间'] || '').trim(),
                        phone: String(row['联系电话'] || '').trim(),
                        remark: String(row['备注'] || '').trim()
                    };
                    if (existingIndex !== -1) {
                        // 更新现有档案
                        archive.id = archives[existingIndex].id;
                        updateArchives.push(archive);
                        updateCount++;
                    } else {
                        // 新增档案
                        newArchives.push(archive);
                        importCount++;
                    }
                });
                
                // 同步到服务器
                let completed = 0;
                const total = newArchives.length + updateArchives.length;
                
                console.log(`准备导入: 新增${newArchives.length}条, 更新${updateArchives.length}条, 跳过${skipCount}条`);
                
                const checkComplete = () => {
                    completed++;
                    console.log(`进度: ${completed}/${total}`);
                    if (completed === total) {
                        // 重新从服务器加载数据
                        loadArchivesFromServer().then(() => {
                            renderArchiveTable();
                            renderQueryTable(null);
                            let msg = `导入完成：新增 ${importCount - failedCount} 条，更新 ${updateCount} 条`;
                            if (failedCount > 0) {
                                msg += `，失败 ${failedCount} 条`;
                                console.log('失败详情:', failedArchives);
                            }
                            showToast(msg);
                        });
                    }
                };
                
                if (total === 0) {
                    showToast(`没有数据需要导入（跳过${skipCount}条空编码记录）`);
                    return;
                }
                
                let failedCount = 0;
                const failedArchives = [];
                
                // 新增档案
                newArchives.forEach(archive => {
                    fetch('/api/archives', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(archive)
                    }).then(res => res.json()).then(result => {
                        if (!result.success) {
                            console.error(`新增失败 [${archive.archiveCode}]:`, result.message);
                            failedCount++;
                            failedArchives.push({ code: archive.archiveCode, error: result.message });
                        }
                        checkComplete();
                    }).catch(err => {
                        console.error('新增失败:', err);
                        failedCount++;
                        checkComplete();
                    });
                });
                
                // 更新档案
                updateArchives.forEach(archive => {
                    fetch(`/api/archives/${archive.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(archive)
                    }).then(res => res.json()).then(result => {
                        if (!result.success) {
                            console.error(`更新失败 [${archive.archiveCode}]:`, result.message);
                            failedCount++;
                            failedArchives.push({ code: archive.archiveCode, error: result.message });
                        }
                        checkComplete();
                    }).catch(err => {
                        console.error('更新失败:', err);
                        failedCount++;
                        checkComplete();
                    });
                });
            } catch (error) {
                showToast('导入失败：' + error.message, 'error');
            }
        };
        reader.readAsArrayBuffer(file);
    };
    input.click();
}

function exportExcel() {
    if (archives.length === 0) {
        showToast('没有数据可导出', 'error');
        return;
    }
    exportToExcel(archives, `档案导出_${new Date().toISOString().slice(0,10)}.xlsx`);
}

function exportQueryResults() {
    const tbody = document.getElementById('queryTable');
    if (!tbody || tbody.children.length === 0) {
        showToast('没有查询结果可导出', 'error');
        return;
    }
    const filters = {
        name: document.getElementById('queryName').value,
        idCard: document.getElementById('queryIdCard').value,
        custodyTypeMain: document.getElementById('queryCustodyMain').value,
        custodyTypeSub: document.getElementById('queryCustodySub').value,
        lifeStatusMain: document.getElementById('queryLifeMain').value,
        lifeStatusSub: document.getElementById('queryLifeSub').value,
        unitName: document.getElementById('queryUnitName').value,
        archiveCode: document.getElementById('queryArchiveCode').value,
        phone: document.getElementById('queryPhone').value
    };
    let result = archives.filter(archive => {
        for (let [key, value] of Object.entries(filters)) {
            if (!value) continue;
            let archiveValue = '';
            switch(key) {
                case 'name': archiveValue = archive.name; break;
                case 'idCard': archiveValue = archive.idCard; break;
                case 'custodyTypeMain': archiveValue = archive.custodyTypeMain; break;
                case 'custodyTypeSub': archiveValue = archive.custodyTypeSub; break;
                case 'lifeStatusMain': archiveValue = archive.lifeStatusMain; break;
                case 'lifeStatusSub': archiveValue = archive.lifeStatusSub; break;
                case 'unitName': archiveValue = archive.unitName; break;
                case 'archiveCode': archiveValue = archive.archiveCode; break;
                case 'phone': archiveValue = archive.phone; break;
            }
            archiveValue = (archiveValue || '').toLowerCase();
            value = value.toLowerCase();
            switch(queryMode) {
                case 'exact': if (archiveValue !== value) return false; break;
                case 'contains': if (!archiveValue.includes(value)) return false; break;
                case 'startswith': if (!archiveValue.startsWith(value)) return false; break;
                case 'endswith': if (!archiveValue.endsWith(value)) return false; break;
                case 'not_contains': if (archiveValue.includes(value)) return false; break;
            }
        }
        return true;
    });
    if (result.length === 0) {
        showToast('没有匹配的数据可导出', 'error');
        return;
    }
    exportToExcel(result, `查询结果导出_${new Date().toISOString().slice(0,10)}.xlsx`);
}

function exportToExcel(data, fileName) {
    if (!window.XLSX) {
        showToast('Excel库未加载，请刷新页面重试', 'error');
        return;
    }
    try {
        // 创建工作簿
        const wb = XLSX.utils.book_new();
        
        // 构建单元格对象
        const cells = {};
        
        // 表头 - 单位编码和单位名称移到档案编码后面
        const headers = ['ID', '档案编码', '单位编码', '单位名称', '姓名', '性别', '身份证号', '保险编号', '托管主类型', '托管子类型', '生存状态主类型', '生存状态子类型', '托管时间', '出生日期', '参加工作时间', '退休时间', '残病津贴时间', '死亡时间', '联系电话', '备注'];
        headers.forEach((h, i) => {
            const addr = XLSX.utils.encode_cell({ r: 0, c: i });
            cells[addr] = { t: 's', v: h };
        });
        
        // 数据行
        data.forEach((a, rowIdx) => {
            const r = rowIdx + 1;
            
            // 从身份证号提取性别和出生日期（用于填充空值）
            const extracted = extractFromIdCard(a.idCard);
            
            // A列: ID
            cells[XLSX.utils.encode_cell({ r, c: 0 })] = { t: 's', v: a.id || '' };
            // B列: 档案编码
            cells[XLSX.utils.encode_cell({ r, c: 1 })] = { t: 's', v: a.archiveCode || '' };
            // C列: 单位编码
            cells[XLSX.utils.encode_cell({ r, c: 2 })] = { t: 's', v: a.unitCode || '' };
            // D列: 单位名称
            cells[XLSX.utils.encode_cell({ r, c: 3 })] = { t: 's', v: a.unitName || '' };
            // E列: 姓名
            cells[XLSX.utils.encode_cell({ r, c: 4 })] = { t: 's', v: a.name || '' };
            // F列: 性别（优先使用手动值，否则从身份证号提取）
            const gender = a.gender || (extracted ? extracted.gender : '');
            cells[XLSX.utils.encode_cell({ r, c: 5 })] = { t: 's', v: gender };
            // G列: 身份证号（文本格式）
            const idCard = a.idCard || '';
            cells[XLSX.utils.encode_cell({ r, c: 6 })] = { t: 's', v: idCard, z: '@' };
            // H列: 保险编号
            cells[XLSX.utils.encode_cell({ r, c: 7 })] = { t: 's', v: a.insuranceNo || '' };
            // I列: 托管主类型
            cells[XLSX.utils.encode_cell({ r, c: 8 })] = { t: 's', v: a.custodyTypeMain || '' };
            // J列: 托管子类型
            cells[XLSX.utils.encode_cell({ r, c: 9 })] = { t: 's', v: a.custodyTypeSub || '' };
            // K列: 生存状态主类型
            cells[XLSX.utils.encode_cell({ r, c: 10 })] = { t: 's', v: a.lifeStatusMain || '' };
            // L列: 生存状态子类型
            cells[XLSX.utils.encode_cell({ r, c: 11 })] = { t: 's', v: a.lifeStatusSub || '' };
            // M列: 托管时间
            cells[XLSX.utils.encode_cell({ r, c: 12 })] = { t: 's', v: a.custodyDate || '' };
            // N列: 出生日期（优先使用手动值，否则从身份证号提取）
            const birthDate = a.birthDate || (extracted ? extracted.birthDate : '');
            cells[XLSX.utils.encode_cell({ r, c: 13 })] = { t: 's', v: birthDate };
            // O列: 参加工作时间
            cells[XLSX.utils.encode_cell({ r, c: 14 })] = { t: 's', v: a.workDate || '' };
            // P列: 退休时间
            cells[XLSX.utils.encode_cell({ r, c: 15 })] = { t: 's', v: a.retireDate || '' };
            // Q列: 残病津贴时间
            cells[XLSX.utils.encode_cell({ r, c: 16 })] = { t: 's', v: a.disabilityDate || '' };
            // R列: 死亡时间
            cells[XLSX.utils.encode_cell({ r, c: 17 })] = { t: 's', v: a.deathDate || '' };
            // S列: 联系电话
            cells[XLSX.utils.encode_cell({ r, c: 18 })] = { t: 's', v: a.phone || '' };
            // T列: 备注
            cells[XLSX.utils.encode_cell({ r, c: 19 })] = { t: 's', v: a.remark || '' };
        });
        
        // 创建工作表（列宽自动适应）
        const ws = {
            '!ref': `A1:T${data.length + 1}`,
            '!cols': [
                { wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 20 }, { wch: 10 },
                { wch: 6 }, { wch: 20 }, { wch: 15 }, { wch: 12 }, { wch: 15 },
                { wch: 15 }, { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 12 },
                { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 15 }, { wch: 25 }
            ]
        };
        
        // 合并单元格到工作表
        Object.assign(ws, cells);
        
        XLSX.utils.book_append_sheet(wb, ws, '档案数据');
        XLSX.writeFile(wb, fileName);
        showToast('导出成功');
    } catch (error) {
        console.error('导出失败:', error);
        showToast('导出失败：' + error.message, 'error');
    }
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'toast show ' + type;
    setTimeout(() => { toast.classList.remove('show'); }, 3000);
}

function openFile(fileName) {
    const archive = archives.find(a => a.files && a.files.some(f => f.name === fileName));
    if (archive && archive.files) {
        const file = archive.files.find(f => f.name === fileName);
        if (file && file.url) window.open(file.url, '_blank');
        else showToast('文件链接无效', 'error');
    } else showToast('文件不存在', 'error');
}

function openPdfInNewWindow(url) {
    // 使用iframe模态框显示PDF，避免迅雷等下载工具拦截
    // 判断文件类型
    const fileExt = url.toLowerCase().split('.').pop().split('?')[0];
    const isImage = ['jpg', 'jpeg', 'png', 'gif', 'bmp'].includes(fileExt);
    
    let contentHtml;
    let title = '📄 文件预览';
    
    if (isImage) {
        // 图片使用 img 标签显示
        title = '🖼️ 图片预览';
        contentHtml = `<div style="height:100%;overflow:auto;display:flex;justify-content:center;align-items:center;background:#f5f5f5;">
            <img src="${url}" style="max-width:100%;max-height:100%;object-fit:contain;" alt="图片预览">
        </div>`;
    } else {
        // PDF 使用 iframe 显示
        title = '📄 PDF预览';
        contentHtml = `<iframe src="${url}" style="width:100%;height:100%;border:none;"></iframe>`;
    }
    
    const modalHtml = `
        <div class="modal-overlay active" id="pdfModal" onclick="closePdfModal(event)" style="z-index:10000;">
            <div class="modal" onclick="event.stopPropagation()" style="width:95%;height:90%;max-width:none;max-height:none;padding:0;">
                <div class="modal-header" style="padding:0.5rem 1rem;">
                    <h3 class="modal-title">${title}</h3>
                    <button class="modal-close" onclick="closePdfModal()" style="font-size:1.5rem;">×</button>
                </div>
                <div style="height:calc(100% - 50px);padding:0;overflow:hidden;">
                    ${contentHtml}
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function closePdfModal(event) {
    if (event && event.target !== event.currentTarget) return;
    const modal = document.getElementById('pdfModal');
    if (modal) modal.remove();
}

function openBusinessModal(archiveId) {
    const archive = archives.find(a => a.id === archiveId);
    if (!archive) return;
    switchPage('business');
    document.getElementById('businessArchiveCode').value = archive.archiveCode;
    document.getElementById('businessName').value = archive.name;
    document.getElementById('businessIdCard').value = archive.idCard || '';
    showToast('已切换到业务办理页面');
}

// ============ 批量操作、日志、备份功能 ============

let selectedIds = new Set();
let lastSelectedId = null; // 记录上次点击的档案ID，用于Shift区间选择
let currentDisplayArchives = []; // 当前显示的档案列表，用于Shift区间选择
let lastMatchedData = null; // 上次的查询结果，用于保持查询状态
let operationLogs = JSON.parse(localStorage.getItem('operationLogs')) || [];

// 全选/取消全选
function toggleSelectAll(checkbox) {
    selectedIds.clear();
    if (checkbox.checked) {
        currentDisplayArchives.forEach(a => selectedIds.add(a.id));
    }
    renderQueryTable(lastMatchedData);
}

// 切换单个选择（支持Shift区间选择）
function toggleSelect(id, isChecked, evt) {
    // 获取事件对象
    const event = window.event || evt;
    const shiftKey = event && event.shiftKey;
    
    if (shiftKey && lastSelectedId !== null) {
        // Shift+点击：区间选择
        const lastIndex = currentDisplayArchives.findIndex(a => a.id === lastSelectedId);
        const currentIndex = currentDisplayArchives.findIndex(a => a.id === id);
        
        if (lastIndex !== -1 && currentIndex !== -1) {
            const start = Math.min(lastIndex, currentIndex);
            const end = Math.max(lastIndex, currentIndex);
            
            // 选择区间内的所有档案
            for (let i = start; i <= end; i++) {
                selectedIds.add(currentDisplayArchives[i].id);
            }
        }
    } else {
        // 普通点击：切换单个选择
        if (isChecked) {
            selectedIds.add(id);
        } else {
            selectedIds.delete(id);
        }
    }
    
    // 更新最后点击的ID
    lastSelectedId = id;
    
    // 更新全选框状态
    const selectAllCheckbox = document.getElementById('selectAll');
    if (selectAllCheckbox) {
        selectAllCheckbox.checked = selectedIds.size === currentDisplayArchives.length;
    }
    
    // 重新渲染表格以更新复选框状态（保持查询结果）
    renderQueryTable(lastMatchedData);
}

// 记录操作日志
function addLog(action, detail) {
    const log = {
        id: Date.now(),
        time: new Date().toLocaleString('zh-CN'),
        user: currentUser ? currentUser.name : '未知',
        action: action,
        detail: detail
    };
    operationLogs.unshift(log);
    if (operationLogs.length > 1000) operationLogs.pop();
    localStorage.setItem('operationLogs', JSON.stringify(operationLogs));
}

// 批量修改模态框
function openBatchEditModal() {
    if (selectedIds.size === 0) {
        showToast('请先选择要修改的档案', 'error');
        return;
    }
    const modalHtml = `
        <div class="modal-overlay active" id="batchEditModal" onclick="closeBatchEditModal(event)">
            <div class="modal" onclick="event.stopPropagation()" style="max-width:500px;">
                <div class="modal-header">
                    <h3 class="modal-title">批量修改 (${selectedIds.size}条记录)</h3>
                    <button class="modal-close" onclick="closeBatchEditModal()">×</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label class="form-label">修改字段</label>
                        <select class="form-select" id="batchEditField" onchange="updateBatchEditValue()">
                            <option value="">请选择字段</option>
                            <option value="custodyType">托管类型</option>
                            <option value="lifeStatus">生存状态</option>
                            <option value="unitName">单位名称</option>
                            <option value="storageLocation">存放位置</option>
                            <option value="remark">备注</option>
                        </select>
                    </div>
                    <div class="form-group" id="batchEditValueGroup" style="display:none;">
                        <label class="form-label">新值</label>
                        <div id="batchEditValueContainer"></div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" onclick="closeBatchEditModal()">取消</button>
                    <button class="btn btn-primary" onclick="confirmBatchEdit()">确认修改</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function updateBatchEditValue() {
    const field = document.getElementById('batchEditField').value;
    const valueGroup = document.getElementById('batchEditValueGroup');
    const valueContainer = document.getElementById('batchEditValueContainer');
    
    if (!field) {
        valueGroup.style.display = 'none';
        return;
    }
    
    valueGroup.style.display = 'block';
    
    // 根据字段类型显示不同的输入控件
    if (field === 'custodyType') {
        // 托管类型：主类型 + 子类型 两个下拉框（带级联）
        valueContainer.innerHTML = `
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
                <div style="flex:1;min-width:120px;">
                    <label style="font-size:0.75rem;color:var(--text-light);margin-bottom:0.25rem;display:block;">主类型</label>
                    <select class="form-select" id="batchEditCustodyMain" style="width:100%;" onchange="updateCustodySubOptions()">
                        <option value="">不修改</option>
                        <option value="企改">企改</option>
                        <option value="代理">代理</option>
                        <option value="灵活就业">灵活就业</option>
                    </select>
                </div>
                <div style="flex:1;min-width:120px;">
                    <label style="font-size:0.75rem;color:var(--text-light);margin-bottom:0.25rem;display:block;">子类型</label>
                    <select class="form-select" id="batchEditCustodySub" style="width:100%;">
                        <option value="">不修改</option>
                    </select>
                </div>
            </div>
        `;
    } else if (field === 'lifeStatus') {
        // 生存状态：主类型 + 子类型 两个下拉框（带级联）
        valueContainer.innerHTML = `
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
                <div style="flex:1;min-width:120px;">
                    <label style="font-size:0.75rem;color:var(--text-light);margin-bottom:0.25rem;display:block;">主类型</label>
                    <select class="form-select" id="batchEditLifeMain" style="width:100%;" onchange="updateLifeSubOptions()">
                        <option value="">不修改</option>
                        <option value="在世人员">在世人员</option>
                        <option value="已故人员">已故人员</option>
                    </select>
                </div>
                <div style="flex:1;min-width:120px;">
                    <label style="font-size:0.75rem;color:var(--text-light);margin-bottom:0.25rem;display:block;">子类型</label>
                    <select class="form-select" id="batchEditLifeSub" style="width:100%;">
                        <option value="">不修改</option>
                    </select>
                </div>
            </div>
        `;
    } else {
        // 单位名称、存放位置、备注使用文本输入
        valueContainer.innerHTML = `
            <input type="text" class="form-input" id="batchEditValue" placeholder="请输入新值" style="width:100%;">
        `;
    }
}

// 托管子类型级联更新
function updateCustodySubOptions() {
    const mainValue = document.getElementById('batchEditCustodyMain').value;
    const subSelect = document.getElementById('batchEditCustodySub');
    
    subSelect.innerHTML = '<option value="">不修改</option>';
    
    if (!mainValue) return;
    
    const subOptions = custodyTypeData[mainValue] || [];
    
    if (subOptions.length === 0) {
        // 企改无子类型，禁用子类型下拉框
        subSelect.disabled = true;
        subSelect.innerHTML = '<option value="">无子类型</option>';
    } else {
        subSelect.disabled = false;
        subOptions.forEach(opt => {
            subSelect.innerHTML += `<option value="${opt}">${opt}</option>`;
        });
    }
}

// 生存状态子类型级联更新
function updateLifeSubOptions() {
    const mainValue = document.getElementById('batchEditLifeMain').value;
    const subSelect = document.getElementById('batchEditLifeSub');
    
    subSelect.innerHTML = '<option value="">不修改</option>';
    
    if (!mainValue) return;
    
    const subOptions = lifeStatusData[mainValue] || [];
    
    if (subOptions.length === 0) {
        subSelect.disabled = true;
        subSelect.innerHTML = '<option value="">无子类型</option>';
    } else {
        subSelect.disabled = false;
        subOptions.forEach(opt => {
            subSelect.innerHTML += `<option value="${opt}">${opt}</option>`;
        });
    }
}

function closeBatchEditModal(event) {
    if (event && event.target !== event.currentTarget) return;
    const modal = document.getElementById('batchEditModal');
    if (modal) modal.remove();
}

function confirmBatchEdit() {
    const field = document.getElementById('batchEditField').value;
    if (!field) {
        showToast('请选择要修改的字段', 'error');
        return;
    }
    
    let updates = {};
    let fieldDesc = '';
    
    // 根据字段类型获取新值
    if (field === 'custodyType') {
        const mainValue = document.getElementById('batchEditCustodyMain').value;
        const subSelect = document.getElementById('batchEditCustodySub');
        // 子类型：如果下拉框被禁用（企改无子类型），则设为空
        const subValue = subSelect.disabled ? '' : subSelect.value;
        
        if (!mainValue && !subValue) {
            showToast('请至少选择一项进行修改', 'error');
            return;
        }
        if (mainValue) {
            updates.custodyTypeMain = mainValue;
            fieldDesc += `托管主类型=${mainValue}`;
        }
        // 子类型：仅当显式选择"不修改"或主类型无子类型时才清空
        if (mainValue === '企改') {
            // 企改无子类型，强制清空
            updates.custodyTypeSub = '';
            if (fieldDesc) fieldDesc += ', ';
            fieldDesc += '托管子类型=空';
        } else if (subValue === '') {
            // 显式选择"不修改"时，不更新子类型
        } else if (subValue) {
            updates.custodyTypeSub = subValue;
            if (fieldDesc) fieldDesc += ', ';
            fieldDesc += `托管子类型=${subValue}`;
        }
    } else if (field === 'lifeStatus') {
        const mainValue = document.getElementById('batchEditLifeMain').value;
        const subSelect = document.getElementById('batchEditLifeSub');
        const subValue = subSelect.disabled ? '' : subSelect.value;
        
        if (!mainValue && !subValue) {
            showToast('请至少选择一项进行修改', 'error');
            return;
        }
        if (mainValue) {
            updates.lifeStatusMain = mainValue;
            fieldDesc += `生存状态主类型=${mainValue}`;
        }
        if (subValue === '') {
            // 显式选择"不修改"时，不更新子类型
        } else if (subValue) {
            updates.lifeStatusSub = subValue;
            if (fieldDesc) fieldDesc += ', ';
            fieldDesc += `生存状态子类型=${subValue}`;
        }
    } else {
        const value = document.getElementById('batchEditValue').value;
        if (!value) {
            showToast('请输入新值', 'error');
            return;
        }
        updates[field] = value;
        fieldDesc = `${field}=${value}`;
    }
    
    let count = 0;
    let successCount = 0;
    let failCount = 0;
    const ids = Array.from(selectedIds);
    const total = ids.length;
    
    // 显示进度提示
    showToast(`正在修改 ${total} 条记录...`, 'info');
    
    ids.forEach(id => {
        const archive = archives.find(a => a.id === id);
        if (archive) {
            // 更新本地数据
            Object.keys(updates).forEach(key => {
                archive[key] = updates[key];
            });
            
            // 同步到服务器
            fetch(`/api/archives/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(archive)
            })
            .then(res => res.json())
            .then(result => {
                if (result.success) {
                    successCount++;
                } else {
                    failCount++;
                    console.error(`更新失败 [${archive.archiveCode}]:`, result.message);
                }
                count++;
                checkComplete();
            })
            .catch(err => {
                failCount++;
                console.error('更新失败:', err);
                count++;
                checkComplete();
            });
        } else {
            count++;
            checkComplete();
        }
    });
    
    function checkComplete() {
        if (count === total) {
            // 保存到localStorage
            saveArchives();
            addLog('批量修改', `修改${successCount}条记录的${fieldDesc}`);
            closeBatchEditModal();
            renderQueryTable(null);
            
            if (failCount > 0) {
                showToast(`成功修改${successCount}条，失败${failCount}条`, 'warning');
            } else {
                showToast(`成功修改${successCount}条记录`);
            }
        }
    }
}

// 批量删除模态框
function openBatchDeleteModal() {
    if (selectedIds.size === 0) {
        showToast('请先选择要删除的档案', 'error');
        return;
    }
    const modalHtml = `
        <div class="modal-overlay active" id="batchDeleteModal" onclick="closeBatchDeleteModal(event)">
            <div class="modal" onclick="event.stopPropagation()" style="max-width:500px;">
                <div class="modal-header">
                    <h3 class="modal-title">⚠️ 批量删除确认</h3>
                    <button class="modal-close" onclick="closeBatchDeleteModal()">×</button>
                </div>
                <div class="modal-body">
                    <p style="color:var(--danger); font-weight:600; margin-bottom:1rem;">
                        即将删除 ${selectedIds.size} 条档案记录，此操作不可恢复！
                    </p>
                    <div class="form-group">
                        <label class="form-label">请输入 DELETE 确认删除：</label>
                        <input type="text" class="form-input" id="batchDeleteConfirm" placeholder="输入DELETE">
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" onclick="closeBatchDeleteModal()">取消</button>
                    <button class="btn btn-danger" onclick="confirmBatchDelete()">确认删除</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function closeBatchDeleteModal(event) {
    if (event && event.target !== event.currentTarget) return;
    const modal = document.getElementById('batchDeleteModal');
    if (modal) modal.remove();
}

function confirmBatchDelete() {
    const confirmText = document.getElementById('batchDeleteConfirm').value;
    if (confirmText !== 'DELETE') {
        showToast('请输入DELETE确认', 'error');
        return;
    }
    const count = selectedIds.size;
    const ids = Array.from(selectedIds);
    
    // 调用服务器批量删除API
    fetch('/api/archives/batch-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: ids, confirm: true })
    })
    .then(response => response.json())
    .then(result => {
        if (result.success) {
            // 从本地数组中移除
            ids.forEach(id => {
                const index = archives.findIndex(a => a.id === id);
                if (index > -1) archives.splice(index, 1);
            });
            saveArchives();
            addLog('批量删除', `删除${count}条记录: ${ids.join(', ')}`);
            selectedIds.clear();
            closeBatchDeleteModal();
            renderQueryTable(null);
            renderArchiveTable();
            showToast(result.message || `成功删除${count}条记录`);
        } else {
            showToast(result.message || '删除失败', 'error');
        }
    })
    .catch(error => {
        console.error('批量删除失败:', error);
        showToast('删除失败，请检查网络连接', 'error');
    });
}

// 日志查询模态框
function openLogModal() {
    const logs = operationLogs.slice(0, 100);
    const logHtml = logs.map(log => `
        <tr>
            <td style="white-space:nowrap;">${log.time}</td>
            <td>${log.user}</td>
            <td>${log.action}</td>
            <td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;">${log.detail}</td>
        </tr>
    `).join('');
    const modalHtml = `
        <div class="modal-overlay active" id="logModal" onclick="closeLogModal(event)">
            <div class="modal" onclick="event.stopPropagation()" style="max-width:800px;max-height:80vh;">
                <div class="modal-header">
                    <h3 class="modal-title">📋 操作日志</h3>
                    <button class="modal-close" onclick="closeLogModal()">×</button>
                </div>
                <div class="modal-body" style="padding:0;overflow-y:auto;max-height:60vh;">
                    <table style="font-size:0.8125rem;">
                        <thead>
                            <tr><th>时间</th><th>操作人</th><th>操作</th><th>详情</th></tr>
                        </thead>
                        <tbody>${logHtml || '<tr><td colspan="4" style="text-align:center;">暂无日志</td></tr>'}</tbody>
                    </table>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-danger" onclick="clearLogs()">清空日志</button>
                    <button class="btn btn-secondary" onclick="closeLogModal()">关闭</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function closeLogModal(event) {
    if (event && event.target !== event.currentTarget) return;
    const modal = document.getElementById('logModal');
    if (modal) modal.remove();
}

function clearLogs() {
    if (confirm('确定要清空所有操作日志吗？')) {
        operationLogs = [];
        localStorage.setItem('operationLogs', '[]');
        closeLogModal();
        showToast('日志已清空');
    }
}

// 备份模态框
function openBackupModal() {
    const backups = JSON.parse(localStorage.getItem('archiveBackups')) || [];
    const backupHtml = backups.map((b, i) => `
        <tr>
            <td style="white-space:nowrap;">${b.time}</td>
            <td>${b.count}条</td>
            <td>${b.size}</td>
            <td>
                <button class="btn btn-secondary" style="padding:0.25rem 0.5rem;font-size:0.75rem;" onclick="restoreBackup(${i})">恢复</button>
                <button class="btn btn-danger" style="padding:0.25rem 0.5rem;font-size:0.75rem;" onclick="deleteBackup(${i})">删除</button>
            </td>
        </tr>
    `).join('');
    const modalHtml = `
        <div class="modal-overlay active" id="backupModal" onclick="closeBackupModal(event)">
            <div class="modal" onclick="event.stopPropagation()" style="max-width:600px;">
                <div class="modal-header">
                    <h3 class="modal-title">💾 数据备份管理</h3>
                    <button class="modal-close" onclick="closeBackupModal()">×</button>
                </div>
                <div class="modal-body">
                    <button class="btn btn-success" onclick="createBackup()" style="margin-bottom:1rem;width:100%;">📦 创建新备份</button>
                    <h4 style="margin-bottom:0.75rem;font-size:0.9375rem;">备份列表</h4>
                    <div style="max-height:300px;overflow-y:auto;">
                        <table style="font-size:0.8125rem;">
                            <thead>
                                <tr><th>备份时间</th><th>记录数</th><th>大小</th><th>操作</th></tr>
                            </thead>
                            <tbody>${backupHtml || '<tr><td colspan="4" style="text-align:center;">暂无备份</td></tr>'}</tbody>
                        </table>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" onclick="closeBackupModal()">关闭</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function closeBackupModal(event) {
    if (event && event.target !== event.currentTarget) return;
    const modal = document.getElementById('backupModal');
    if (modal) modal.remove();
}

function createBackup() {
    const data = JSON.stringify(archives);
    const backup = {
        time: new Date().toLocaleString('zh-CN'),
        data: archives,
        count: archives.length,
        size: (data.length / 1024).toFixed(1) + 'KB'
    };
    const backups = JSON.parse(localStorage.getItem('archiveBackups')) || [];
    backups.unshift(backup);
    if (backups.length > 10) backups.pop();
    localStorage.setItem('archiveBackups', JSON.stringify(backups));
    addLog('数据备份', `创建备份，包含${backup.count}条记录`);
    closeBackupModal();
    openBackupModal();
    showToast('备份创建成功');
}

function restoreBackup(index) {
    if (!confirm('恢复备份将覆盖当前数据，确定要继续吗？')) return;
    const backups = JSON.parse(localStorage.getItem('archiveBackups')) || [];
    if (backups[index]) {
        archives = backups[index].data;
        saveArchives();
        addLog('恢复备份', `恢复备份：${backups[index].time}`);
        renderQueryTable(null);
        renderArchiveTable();
        closeBackupModal();
        showToast('备份恢复成功');
    }
}

function deleteBackup(index) {
    if (!confirm('确定要删除此备份吗？')) return;
    const backups = JSON.parse(localStorage.getItem('archiveBackups')) || [];
    backups.splice(index, 1);
    localStorage.setItem('archiveBackups', JSON.stringify(backups));
    closeBackupModal();
    openBackupModal();
    showToast('备份已删除');
}

// ============ 右键菜单功能 ============

let contextMenuTargetId = null;

function showContextMenu(event, archiveId) {
    event.preventDefault();
    contextMenuTargetId = archiveId;
    
    const menu = document.getElementById('contextMenu');
    const menuRect = menu.getBoundingClientRect();
    const menuWidth = menuRect.width || 160;
    const menuHeight = menuRect.height || 200;
    
    let x = event.clientX;
    let y = event.clientY;
    
    // 获取视口边界（考虑滚动）
    const viewWidth = window.innerWidth;
    const viewHeight = window.innerHeight + window.scrollY;
    
    // 确保菜单显示在屏幕内
    if (x + menuWidth > viewWidth) {
        x = viewWidth - menuWidth - 10;
    }
    if (y + menuHeight > viewHeight) {
        y = viewHeight - menuHeight - 10;
    }
    // 确保菜单不会出现在视口上方
    if (y < window.scrollY) {
        y = window.scrollY + 10;
    }
    
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';
    menu.classList.add('show');
}

function hideContextMenu() {
    const menu = document.getElementById('contextMenu');
    if (menu) menu.classList.remove('show');
    contextMenuTargetId = null;
}

function contextMenuEdit() {
    if (contextMenuTargetId) {
        openQuickEditModal(contextMenuTargetId);
    }
    hideContextMenu();
}

// ============ 快捷编辑弹窗功能 ============

function openQuickEditModal(id) {
    const archive = archives.find(a => a.id === id);
    if (!archive) {
        showToast('未找到该档案', 'error');
        return;
    }
    
    document.getElementById('quickEditId').value = archive.id;
    document.getElementById('quickEditArchiveCode').value = archive.archiveCode || '';
    document.getElementById('quickEditName').value = archive.name || '';
    document.getElementById('quickEditIdCard').value = archive.idCard || '';
    document.getElementById('quickEditGender').value = archive.gender || '';
    document.getElementById('quickEditInsuranceNo').value = archive.insuranceNo || '';
    document.getElementById('quickEditUnitCode').value = archive.unitCode || '';
    document.getElementById('quickEditUnitName').value = archive.unitName || '';
    document.getElementById('quickEditCustodyMain').value = archive.custodyTypeMain || '';
    updateQuickEditCustodySub();
    document.getElementById('quickEditCustodySub').value = archive.custodyTypeSub || '';
    document.getElementById('quickEditLifeMain').value = archive.lifeStatusMain || '';
    updateQuickEditLifeSub();
    document.getElementById('quickEditLifeSub').value = archive.lifeStatusSub || '';
    document.getElementById('quickEditStorage').value = archive.storageLocation || '';
    document.getElementById('quickEditCustodyDate').value = archive.custodyDate || '';
    document.getElementById('quickEditBirthDate').value = archive.birthDate || '';
    document.getElementById('quickEditWorkDate').value = archive.workDate || '';
    document.getElementById('quickEditRetireDate').value = archive.retireDate || '';
    document.getElementById('quickEditDisabilityDate').value = archive.disabilityDate || '';
    document.getElementById('quickEditDeathDate').value = archive.deathDate || '';
    document.getElementById('quickEditPhone').value = archive.phone || '';
    document.getElementById('quickEditRemark').value = archive.remark || '';
    
    // 根据身份证号自动纠正性别和出生日期
    parseQuickEditIdCard();
    
    document.getElementById('quickEditModal').style.display = 'flex';
}

function closeQuickEditModal() {
    document.getElementById('quickEditModal').style.display = 'none';
}

function updateQuickEditCustodySub() {
    const mainType = document.getElementById('quickEditCustodyMain').value;
    const subSelect = document.getElementById('quickEditCustodySub');
    subSelect.innerHTML = '<option value="">请选择</option>';
    if (custodyTypeData[mainType]) {
        custodyTypeData[mainType].forEach(sub => {
            subSelect.innerHTML += `<option value="${sub}">${sub}</option>`;
        });
    }
}

function updateQuickEditLifeSub() {
    const mainType = document.getElementById('quickEditLifeMain').value;
    const subSelect = document.getElementById('quickEditLifeSub');
    subSelect.innerHTML = '<option value="">请选择</option>';
    if (lifeStatusData[mainType]) {
        lifeStatusData[mainType].forEach(sub => {
            subSelect.innerHTML += `<option value="${sub}">${sub}</option>`;
        });
    }
}

function saveQuickEdit() {
    const id = document.getElementById('quickEditId').value;
    const archive = archives.find(a => a.id === id || a.id === parseInt(id));
    if (!archive) {
        showToast('未找到该档案', 'error');
        return;
    }
    
    const archiveCode = document.getElementById('quickEditArchiveCode').value.trim();
    const name = document.getElementById('quickEditName').value.trim();
    const idCard = document.getElementById('quickEditIdCard').value.trim();
    
    // 必填字段验证
    if (!archiveCode) {
        showToast('档案编码不能为空', 'error');
        return;
    }
    if (!name) {
        showToast('姓名不能为空', 'error');
        return;
    }
    if (!idCard) {
        showToast('身份证号不能为空', 'error');
        return;
    }
    if (idCard.length !== 18 || !/^\d{17}[\dXx]$/.test(idCard)) {
        showToast('身份证号格式不正确', 'error');
        return;
    }
    
    // 档案编码唯一性校验
    const codeExists = archives.find(a => a.archiveCode === archiveCode && a.id !== archive.id);
    if (codeExists) {
        showToast('档案编码已存在', 'error');
        return;
    }
    
    // 从身份证强制填充正确的性别和出生日期
    let gender = document.getElementById('quickEditGender').value;
    let birthDate = document.getElementById('quickEditBirthDate').value;
    
    const extracted = extractFromIdCard(idCard);
    if (extracted) {
        // 强制使用身份证号推导的值
        gender = extracted.gender;
        birthDate = extracted.birthDate;
        document.getElementById('quickEditGender').value = gender;
        document.getElementById('quickEditBirthDate').value = birthDate;
    }
    
    // 更新档案数据
    archive.archiveCode = archiveCode;
    archive.name = name;
    archive.idCard = idCard;
    archive.gender = gender;
    archive.insuranceNo = document.getElementById('quickEditInsuranceNo').value.trim();
    archive.unitCode = document.getElementById('quickEditUnitCode').value.trim();
    archive.unitName = document.getElementById('quickEditUnitName').value.trim();
    archive.custodyTypeMain = document.getElementById('quickEditCustodyMain').value;
    archive.custodyTypeSub = document.getElementById('quickEditCustodySub').value;
    archive.lifeStatusMain = document.getElementById('quickEditLifeMain').value;
    archive.lifeStatusSub = document.getElementById('quickEditLifeSub').value;
    archive.storageLocation = document.getElementById('quickEditStorage').value.trim();
    archive.custodyDate = document.getElementById('quickEditCustodyDate').value;
    archive.birthDate = birthDate;
    archive.workDate = document.getElementById('quickEditWorkDate').value;
    archive.retireDate = document.getElementById('quickEditRetireDate').value;
    archive.disabilityDate = document.getElementById('quickEditDisabilityDate').value;
    archive.deathDate = document.getElementById('quickEditDeathDate').value;
    archive.phone = document.getElementById('quickEditPhone').value.trim();
    archive.remark = document.getElementById('quickEditRemark').value.trim();
    archive.updatedAt = new Date().toISOString();
    
    // 同步到服务器
    fetch(`/api/archives/${archive.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(archive)
    })
    .then(res => res.json())
    .then(result => {
        if (result.success) {
            saveArchives();
            addLog('快捷编辑', `修改档案 ${archiveCode} - ${name}`);
            renderQueryTable(null);
            closeQuickEditModal();
            showToast('档案修改成功');
        } else {
            showToast(result.message || '修改失败', 'error');
        }
    })
    .catch(err => {
        console.error('修改失败:', err);
        // 即使服务器失败，本地也更新
        saveArchives();
        renderQueryTable(null);
        closeQuickEditModal();
        showToast('已保存到本地，服务器同步失败');
    });
}

function contextMenuBusiness() {
    if (contextMenuTargetId) {
        openBusinessModal(contextMenuTargetId);
    }
    hideContextMenu();
}

function contextMenuCopy() {
    if (contextMenuTargetId) {
        const archive = archives.find(a => a.id === contextMenuTargetId);
        if (archive) {
            const text = `档案编码: ${archive.archiveCode}\n姓名: ${archive.name}\n身份证号: ${archive.idCard || ''}\n单位名称: ${archive.unitName || ''}\n联系电话: ${archive.phone || ''}`;
            navigator.clipboard.writeText(text).then(() => {
                showToast('已复制到剪贴板');
            }).catch(() => {
                showToast('复制失败', 'error');
            });
        }
    }
    hideContextMenu();
}

function contextMenuCopyArchiveCode() {
    if (contextMenuTargetId) {
        const archive = archives.find(a => a.id === contextMenuTargetId);
        if (archive && archive.archiveCode) {
            navigator.clipboard.writeText(archive.archiveCode).then(() => {
                showToast('档案编码已复制');
            }).catch(() => {
                showToast('复制失败', 'error');
            });
        }
    }
    hideContextMenu();
}

function contextMenuCopyName() {
    if (contextMenuTargetId) {
        const archive = archives.find(a => a.id === contextMenuTargetId);
        if (archive && archive.name) {
            navigator.clipboard.writeText(archive.name).then(() => {
                showToast('姓名已复制');
            }).catch(() => {
                showToast('复制失败', 'error');
            });
        }
    }
    hideContextMenu();
}

function contextMenuCopyIdCard() {
    if (contextMenuTargetId) {
        const archive = archives.find(a => a.id === contextMenuTargetId);
        if (archive && archive.idCard) {
            navigator.clipboard.writeText(archive.idCard).then(() => {
                showToast('身份证号已复制');
            }).catch(() => {
                showToast('复制失败', 'error');
            });
        }
    }
    hideContextMenu();
}

function contextMenuDelete() {
    if (contextMenuTargetId) {
        deleteArchive(contextMenuTargetId);
    }
    hideContextMenu();
}

// ============ 电子档案自动匹配功能 ============

function openPdfByPath(pdfPath) {
    // 通过服务器端点打开PDF
    const url = `/view-file?path=${encodeURIComponent(pdfPath)}`;
    openPdfInNewWindow(url);
}

function openElectronicArchive(unitName, codePrefix) {
    // 通过服务器端点查找并打开PDF
    const folderPath = encodeURIComponent(`D:\\电子档案\\${unitName}`);
    const url = `/find-pdf?folder=${folderPath}&prefix=${codePrefix}`;
    
    fetch(url)
        .then(response => response.json())
        .then(data => {
            if (data.files && data.files.length > 0) {
                // 找到匹配的文件，打开第一个
                const pdfUrl = `/view-file?path=${encodeURIComponent(data.files[0])}`;
                openPdfInNewWindow(pdfUrl);
            } else {
                showToast('未找到匹配的电子档案', 'error');
            }
        })
        .catch(err => {
            console.error('查找电子档案失败:', err);
            showToast('查找电子档案失败', 'error');
        });
}

// 批量加载电子档案信息到缓存
async function loadElectronicArchivesCache() {
    if (archives.length === 0) return;
    
    // 清空缓存
    electronicArchiveCache = {};
    
    // 按单位名称分组
    const unitGroups = {};
    archives.forEach(archive => {
        if (archive.unitName && archive.archiveCode) {
            const codePrefix = archive.archiveCode.substring(0, 5);
            const key = `${archive.unitName}_${codePrefix}`;
            if (!unitGroups[archive.unitName]) {
                unitGroups[archive.unitName] = new Set();
            }
            unitGroups[archive.unitName].add(codePrefix);
        }
    });
    
    // 为每个单位查找电子档案
    for (const unitName of Object.keys(unitGroups)) {
        try {
            const response = await fetch(`/find-pdfs-by-unit?unit=${encodeURIComponent(unitName)}`);
            const result = await response.json();
            if (result.success && result.files) {
                // 匹配文件到档案
                result.files.forEach(fileInfo => {
                    const key = `${unitName}_${fileInfo.prefix}`;
                    electronicArchiveCache[key] = fileInfo;
                });
            }
        } catch (err) {
            console.error(`查找单位 ${unitName} 的电子档案失败:`, err);
        }
    }
}

// 获取电子档案HTML（使用缓存）
function getElectronicArchiveHtml(unitName, archiveCode) {
    if (!unitName || !archiveCode) return '-';
    
    const codePrefix = archiveCode.substring(0, 5);
    const key = `${unitName}_${codePrefix}`;
    const cached = electronicArchiveCache[key];
    
    if (cached && cached.files && cached.files.length > 0) {
        if (cached.files.length === 1) {
            const file = cached.files[0];
            return `<a href="#" onclick="openPdfByPath('${file.path.replace(/\\/g, '\\\\')}');return false;" style="color:var(--primary);text-decoration:underline;cursor:pointer;">${file.name}</a>`;
        } else {
            // 多个文件，显示第一个+数量
            const file = cached.files[0];
            return `<a href="#" onclick="openElectronicArchive('${unitName}', '${codePrefix}');return false;" style="color:var(--primary);text-decoration:underline;cursor:pointer;">${file.name} (+${cached.files.length - 1})</a>`;
        }
    }
    
    return '-';
}

// ============ 侧边栏切换功能 ============

let sidebarHideTimer = null;

function toggleQuerySidebar() {
    const sidebar = document.getElementById('querySidebar');
    if (sidebar) {
        sidebar.classList.toggle('expanded');
    }
}

function showQuerySidebar() {
    const sidebar = document.getElementById('querySidebar');
    const indicator = document.getElementById('querySidebarIndicator');
    if (sidebar && !sidebar.classList.contains('expanded')) {
        sidebar.classList.add('expanded');
    }
    // 隐藏指示器（跟着侧边栏一起滑出）
    if (indicator) {
        indicator.classList.add('hidden');
    }
    // 添加点击外部关闭事件
    setTimeout(() => {
        document.addEventListener('click', handleOutsideClick);
    }, 10);
}

function handleOutsideClick(e) {
    const sidebar = document.getElementById('querySidebar');
    const indicator = document.getElementById('querySidebarIndicator');
    if (sidebar && sidebar.classList.contains('expanded')) {
        // 检查点击是否在侧边栏或指示条内
        if (!sidebar.contains(e.target) && !indicator.contains(e.target)) {
            collapseQuerySidebar();
            document.removeEventListener('click', handleOutsideClick);
        }
    }
}

function hideQuerySidebar() {
    // 不再自动隐藏，只在查询后由 collapseQuerySidebar 隐藏
}

function cancelHideSidebar() {
    // 不再需要取消自动隐藏
}

function collapseQuerySidebar() {
    // 移除点击外部关闭事件
    document.removeEventListener('click', handleOutsideClick);
    
    const sidebar = document.getElementById('querySidebar');
    const indicator = document.getElementById('querySidebarIndicator');
    if (sidebar) {
        sidebar.classList.remove('expanded');
    }
    // 显示指示器（跟着侧边栏一起隐藏）
    if (indicator) {
        indicator.classList.remove('hidden');
    }
}

function expandQuerySidebar() {
    const sidebar = document.getElementById('querySidebar');
    if (sidebar) {
        sidebar.classList.add('expanded');
    }
}














