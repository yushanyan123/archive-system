#!/usr/bin/env python3
# -*- coding: utf-8 -*-
html_part2 = '''                <div class="form-group">
                    <label class="form-label">生存状态主类型</label>
                    <select id="queryLifeMain" class="form-select" onchange="updateQueryLifeSub()">
                        <option value="">全部</option>
                        <option value="在世人员">在世人员</option>
                        <option value="已故人员">已故人员</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">生存状态子类型</label>
                    <select id="queryLifeSub" class="form-select">
                        <option value="">全部</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">单位名称</label>
                    <input type="text" id="queryUnitName" class="form-input" placeholder="请输入单位名称" onkeypress="handleQueryKeyPress(event)">
                </div>
                <div class="form-group">
                    <label class="form-label">联系电话</label>
                    <input type="text" id="queryPhone" class="form-input" placeholder="请输入联系电话" onkeypress="handleQueryKeyPress(event)">
                </div>
                <div class="btn-group" style="margin-top:0.5rem;">
                    <button class="btn btn-primary" onclick="applyQuery()">查询</button>
                    <button class="btn btn-secondary" onclick="clearQuery()">重置</button>
                </div>
            </div>
            <div class="query-main">
                <div class="query-toolbar">
                    <span class="result-count" id="queryResultCount">共 0 条</span>
                    <button class="btn btn-primary" onclick="exportExcel()">导出Excel</button>
                    <button class="btn btn-success" onclick="exportQueryResults()">导出查询结果</button>
                    <button class="btn btn-secondary" onclick="importExcel()">导入Excel</button>
                    <button class="btn btn-secondary" onclick="openBackupModal()">数据备份</button>
                    <button class="btn btn-secondary" onclick="openLogModal()">操作日志</button>
                    <button id="batchEditBtn" class="btn btn-warning" style="display:none" onclick="openBatchEditModal()">批量编辑</button>
                    <button id="batchDeleteBtn" class="btn btn-danger" style="display:none" onclick="openBatchDeleteModal()">批量删除</button>
                    <label style="display:flex;align-items:center;gap:0.25rem;font-size:0.75rem;margin-left:auto;">
                        <input type="checkbox" id="selectAllQuery" onclick="toggleSelectAll('query')"> 全选
                    </label>
                </div>
                <div class="table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th style="width:30px;">☑</th>
                                <th style="width:40px;">#</th>
                                <th>ID</th>
                                <th>档案编码</th>
                                <th>单位编码</th>
                                <th>单位名称</th>
                                <th>存放位置</th>
                                <th>姓名</th>
                                <th>性别</th>
                                <th>身份证号</th>
                                <th>保险编号</th>
                                <th>托管主类型</th>
                                <th>托管子类型</th>
                                <th>生存状态主类型</th>
                                <th>生存状态子类型</th>
                                <th>托管时间</th>
                                <th>出生日期</th>
                                <th>参加工作时间</th>
                                <th>退休时间</th>
                                <th>残病津贴时间</th>
                                <th>死亡时间</th>
                                <th>联系电话</th>
                                <th>备注</th>
                                <th>电子档案</th>
                            </tr>
                        </thead>
                        <tbody id="queryTable"></tbody>
                    </table>
                </div>
            </div>
        </section>

        <!-- 新增档案页面 -->
        <section id="archivesPage" class="page-section">
            <div class="archives-container">
                <div class="archives-form-section">
                    <div class="archives-form-card">
                        <div class="section-title">档案信息录入</div>
                        <form id="archiveForm">
                            <input type="hidden" id="archiveId">
                            <div class="form-grid">
                                <div class="form-group">
                                    <label class="form-label">系统ID</label>
                                    <input type="text" id="archiveIdDisplay" class="form-input" placeholder="保存后自动生成" disabled>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">档案编码 <span class="required">*</span></label>
                                    <input type="text" id="archiveCode" class="form-input" placeholder="请输入档案编码" onblur="padArchiveCode('archiveCode')">
                                    <div class="form-error" id="archiveCodeError"></div>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">姓名 <span class="required">*</span></label>
                                    <input type="text" id="personName" class="form-input" placeholder="请输入姓名">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">性别</label>
                                    <select id="gender" class="form-select">
                                        <option value="">请选择</option>
                                        <option value="男">男</option>
                                        <option value="女">女</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">身份证号</label>
                                    <input type="text" id="idCard" class="form-input" placeholder="请输入18位身份证号" maxlength="18" oninput="validateIdCardInput()" onblur="parseIdCard()">
                                    <div class="form-error" id="idCardError"></div>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">保险编号</label>
                                    <input type="text" id="insuranceNo" class="form-input" placeholder="请输入保险编号">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">单位编码</label>
                                    <input type="text" id="unitCode" class="form-input" placeholder="请输入单位编码" onblur="padArchiveCode('unitCode')">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">单位名称</label>
                                    <input type="text" id="unitName" class="form-input" placeholder="请输入单位名称">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">存放位置</label>
                                    <input type="text" id="storageLocation" class="form-input" placeholder="如: A001">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">托管主类型</label>
                                    <select id="custodyTypeMain" class="form-select" onchange="updateCustodySub()">
                                        <option value="">请选择</option>
                                        <option value="企改">企改</option>
                                        <option value="代理">代理</option>
                                        <option value="灵活就业">灵活就业</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">托管子类型</label>
                                    <select id="custodyTypeSub" class="form-select">
                                        <option value="">请选择子类型</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">生存状态主类型</label>
                                    <select id="lifeStatusMain" class="form-select" onchange="updateLifeStatusSub()">
                                        <option value="">请选择</option>
                                        <option value="在世人员">在世人员</option>
                                        <option value="已故人员">已故人员</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">生存状态子类型</label>
                                    <select id="lifeStatusSub" class="form-select">
                                        <option value="">请选择子类型</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label class="form-label">托管时间</label>
                                    <input type="date" id="custodyDate" class="form-input">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">出生日期</label>
                                    <input type="date" id="birthDate" class="form-input">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">参加工作时间</label>
                                    <input type="date" id="workDate" class="form-input">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">退休时间</label>
                                    <input type="date" id="retireDate" class="form-input">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">残病津贴时间</label>
                                    <input type="date" id="disabilityDate" class="form-input">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">死亡时间</label>
                                    <input type="date" id="deathDate" class="form-input">
                                </div>
                                <div class="form-group">
                                    <label class="form-label">联系电话</label>
                                    <input type="text" id="phone" class="form-input" placeholder="请输入11位手机号" maxlength="11" oninput="validatePhoneInput()">
                                    <div class="form-error" id="phoneError"></div>
                                </div>
                                <div class="form-group" style="grid-column: 1 / -1;">
                                    <label class="form-label">备注</label>
                                    <input type="text" id="remark" class="form-input" placeholder="请输入备注信息">
                                </div>
                            </div>
                            <div style="margin-top:1rem;">
                                <label class="form-label">电子档案上传</label>
                                <div class="file-upload-area" onclick="document.getElementById('fileInput').click()">
                                    <div style="font-size:1.5rem;">📎</div>
                                    <div>点击或拖拽文件上传</div>
                                    <div class="file-upload-hint">支持 PDF、Word、图片等格式，可多选</div>
                                    <input type="file" id="fileInput" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif" onchange="handleFileUpload(event)">
                                </div>
                                <div id="fileList"></div>
                            </div>
                            <div class="form-actions">
                                <button type="button" class="btn btn-secondary" onclick="clearArchiveForm()">清空</button>
                                <button type="button" class="btn btn-primary" onclick="saveArchive()">保存档案</button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
            <div class="archives-table-card" style="margin-top:1rem;">
                <div class="section-title">最近录入档案（近10天新增）<span id="archiveRecordCount" style="font-size:0.75rem;font-weight:normal;color:var(--text-light);margin-left:0.5rem;"></span></div>
                <div class="table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th>档案编码</th>
                                <th>单位编码</th>
                                <th>单位名称</th>
                                <th>存放位置</th>
                                <th>姓名</th>
                                <th>性别</th>
                                <th>身份证号</th>
                                <th>保险编号</th>
                                <th>托管类型</th>
                                <th>生存状态</th>
                                <th>托管时间</th>
                                <th>出生日期</th>
                                <th>联系电话</th>
                                <th>备注</th>
                                <th>电子档案</th>
                                <th>操作</th>
                            </tr>
                        </thead>
                        <tbody id="archiveTable"></tbody>
                    </table>
                </div>
            </div>
        </section>

        <!-- 业务办理页面 -->
        <section id="businessPage" class="page-section">
            <div class="business-grid">
                <div class="business-type-card" onclick="selectBusinessType('borrow')">
                    <div class="icon">📖</div><div class="name">档案借阅</div>
                </div>
                <div class="business-type-card" onclick="selectBusinessType('transfer')">
                    <div class="icon">📦</div><div class="name">档案转递</div>
                </div>
                <div class="business-type-card" onclick="selectBusinessType('insurance')">
                    <div class="icon">💰</div><div class="name">保险补费申请</div>
                </div>
                <div class="business-type-card" onclick="selectBusinessType('retire')">
                    <div class="icon">🏖️</div><div class="name">退休申请</div>
                </div>
                <div class="business-type-card" onclick="selectBusinessType('disability')">
                    <div class="icon">🏥</div><div class="name">劳动能力鉴定</div>
                </div>
                <div class="business-type-card" onclick="selectBusinessType('allowance')">
                    <div class="icon">🎗️</div><div class="name">残病津贴申领</div>
                </div>
                <div class="business-type-card" onclick="selectBusinessType('funeral')">
                    <div class="icon">⚱️</div><div class="name">丧葬费申领</div>
                </div>
            </div>
            <div id="businessFormCard" class="business-form-card">
                <h3 id="businessFormTitle">业务办理</h3>
                <input type="hidden" id="businessType">
                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label">档案编码 <span class="required">*</span></label>
                        <input type="text" id="businessArchiveCode" class="form-input" placeholder="请输入档案编码" onblur="loadArchiveByCode()">
                    </div>
                    <div class="form-group">
                        <label class="form-label">姓名</label>
                        <input type="text" id="businessName" class="form-input" placeholder="自动填充" readonly>
                    </div>
                    <div class="form-group">
                        <label class="form-label">身份证号</label>
                        <input type="text" id="businessIdCard" class="form-input" placeholder="自动填充" readonly>
                    </div>
                    <div class="form-group" style="grid-column:1/-1;">
                        <label class="form-label">经办人 <span class="required">*</span></label>
                        <input type="text" id="businessHandler" class="form-input" placeholder="请输入经办人姓名">
                    </div>
                    <div class="form-group" style="grid-column:1/-1;">
                        <label class="form-label">备注</label>
                        <input type="text" id="businessRemark" class="form-input" placeholder="请输入备注信息">
                    </div>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-secondary" onclick="cancelBusiness()">取消</button>
                    <button type="button" class="btn btn-primary" onclick="submitBusiness()">提交办理</button>
                </div>
            </div>
            <div class="archives-table-card" style="margin-top:1.5rem;">
                <div class="section-title">业务办理记录</div>
                <div class="table-wrapper">
                    <table>
                        <thead>
                            <tr><th>办理时间</th><th>业务类型</th><th>档案编码</th><th>姓名</th><th>经办人</th><th>状态</th></tr>
                        </thead>
                        <tbody id="businessTable"></tbody>
                    </table>
                </div>
            </div>
            <div class="circulation-section" style="margin-top:1.5rem;">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1rem;">
                    <h3>档案流转记录</h3>
                    <div style="display:flex;align-items:center;gap:0.5rem;">
                        <span style="font-size:0.75rem;color:var(--text-light);">借出中:</span>
                        <span id="borrowingCount" style="font-weight:700;color:var(--danger);">0</span>
                        <span style="font-size:0.75rem;color:var(--text-light);">条</span>
                    </div>
                </div>
                <div id="borrowingArchives"></div>
                <div id="borrowingEmpty" class="borrow-empty">暂无借出中的档案</div>
                <div class="circulation-toolbar">
                    <button class="btn btn-primary" onclick="openNewCirculationModal()">+ 新增流转</button>
                    <select id="circulationFilter" class="form-select" onchange="renderCirculationTable()" style="width:120px;">
                        <option value="">全部类型</option><option value="借出">借出</option><option value="归还">归还</option><option value="移交">移交</option>
                    </select>
                    <select id="circulationArchiveFilter" class="form-select" onchange="renderCirculationTable()" style="width:120px;">
                        <option value="">全部档案</option>
                    </select>
                    <input type="text" id="circulationSearch" placeholder="搜索档案编码或姓名" style="width:160px;" oninput="renderCirculationTable()">
                    <button class="btn btn-secondary" onclick="exportCirculation()">导出流转记录</button>
                </div>
                <div class="table-wrapper">
                    <table>
                        <thead>
                            <tr><th>流转日期</th><th>类型</th><th>档案编码</th><th>姓名</th><th>借出单位</th><th>接收单位</th><th>经办人</th><th>预计归还</th><th>实际归还</th><th>状态</th><th>备注</th><th>操作</th></tr>
                        </thead>
                        <tbody id="circulationTable"></tbody>
                    </table>
                </div>
            </div>
        </section>

        <!-- 数据统计页面 -->
        <section id="statisticsPage" class="page-section">
            <div class="stats-filters">
                <label style="font-size:0.875rem;color:var(--text-light);">时间范围:</label>
                <select id="statsTimeRange" class="form-select" onchange="updateStatistics()" style="width:150px;">
                    <option value="all">全部时间</option><option value="today">今天</option><option value="week">本周</option><option value="month">本月</option><option value="year">今年</option>
                </select>
            </div>
            <div class="stats-grid">
                <div class="stat-card"><div class="stat-label">档案总数</div><div class="stat-value" id="statsTotalCount">0</div></div>
                <div class="stat-card green"><div class="stat-label">在世人员</div><div class="stat-value" id="statsAliveCount">0</div></div>
                <div class="stat-card red"><div class="stat-label">已故人员</div><div class="stat-value" id="statsDeceasedCount">0</div></div>
                <div class="stat-card"><div class="stat-label">涉及单位数</div><div class="stat-value" id="statsUnitCount">0</div></div>
            </div>
            <div class="stats-charts">
                <div class="chart-card"><h3>单位档案数量排名（前10）</h3><div class="chart-content" id="unitStatsChart"></div></div>
                <div class="chart-card"><h3>托管类型分布</h3><div class="chart-content" id="custodyTypeChart"></div></div>
                <div class="chart-card"><h3>生存状态统计</h3><div class="chart-content" id="lifeStatusChart"></div></div>
                <div class="chart-card"><h3>近30天新增趋势</h3><div class="chart-content" id="trendChart"></div></div>
            </div>
        </section>
    </div><!-- main-content -->
</div><!-- appContainer -->

<!-- 右键菜单 -->
<div id="contextMenu" class="context-menu">
    <div class="context-menu-item" onclick="contextEdit()">编辑档案</div>
    <div class="context-menu-item" onclick="contextBatchEdit()">批量编辑</div>
    <div class="context-menu-item" onclick="contextBusiness()">业务办理</div>
    <div class="context-menu-divider"></div>
    <div class="context-menu-item" onclick="contextCopyArchiveCode()">复制档案编码</div>
    <div class="context-menu-item" onclick="contextCopyName()">复制姓名</div>
    <div class="context-menu-item" onclick="contextCopyIdCard()">复制身份证号</div>
    <div class="context-menu-divider"></div>
    <div class="context-menu-item danger" onclick="contextDelete()">删除档案</div>
</div>

<!-- 档案详情模态框 -->
<div id="archiveModal" class="modal-overlay">
    <div class="modal">
        <div class="modal-header"><h3>档案详情</h3><button class="modal-close" onclick="closeArchiveModal()">×</button></div>
        <div class="modal-body" id="archiveDetailContent"></div>
        <div class="modal-footer"><button class="btn btn-secondary" onclick="closeArchiveModal()">关闭</button></div>
    </div>
</div>

<!-- 编辑档案模态框 -->
<div id="editArchiveModal" class="modal-overlay">
    <div class="modal">
        <div class="modal-header"><h3>编辑档案</h3><button class="modal-close" onclick="closeEditModal()">×</button></div>
        <div class="modal-body">
            <input type="hidden" id="editArchiveId">
            <div class="form-grid">
                <div class="form-group"><label class="form-label">档案编码 <span class="required">*</span></label><input type="text" id="editArchiveCode" class="form-input" placeholder="请输入档案编码"></div>
                <div class="form-group"><label class="form-label">存放位置</label><input type="text" id="editStorageLocation" class="form-input" placeholder="如: A001"></div>
                <div class="form-group"><label class="form-label">姓名 <span class="required">*</span></label><input type="text" id="editPersonName" class="form-input" placeholder="请输入姓名"></div>
                <div class="form-group"><label class="form-label">性别</label><select id="editGender" class="form-select"><option value="">请选择</option><option value="男">男</option><option value="女">女</option></select></div>
                <div class="form-group"><label class="form-label">身份证号</label><input type="text" id="editIdCard" class="form-input" placeholder="请输入18位身份证号" maxlength="18" onblur="parseEditIdCard()"><div class="form-error" id="editIdCardError"></div></div>
                <div class="form-group"><label class="form-label">保险编号</label><input type="text" id="editInsuranceNo" class="form-input" placeholder="请输入保险编号"></div>
                <div class="form-group"><label class="form-label">单位编码</label><input type="text" id="editUnitCode" class="form-input" placeholder="请输入单位编码" onblur="padArchiveCode('editUnitCode')"></div>
                <div class="form-group"><label class="form-label">单位名称</label><input type="text" id="editUnitName" class="form-input" placeholder="请输入单位名称"></div>
                <div class="form-group"><label class="form-label">托管主类型</label><select id="editCustodyTypeMain" class="form-select" onchange="updateEditCustodySub()"><option value="">请选择</option><option value="企改">企改</option><option value="代理">代理</option><option value="灵活就业">灵活就业</option></select></div>
                <div class="form-group"><label class="form-label">托管子类型</label><select id="editCustodyTypeSub" class="form-select"><option value="">请选择</option></select></div>
                <div class="form-group"><label class="form-label">生存状态主类型</label><select id="editLifeStatusMain" class="form-select" onchange="updateEditLifeSub()"><option value="">请选择</option><option value="在世人员">在世人员</option><option value="已故人员">已故人员</option></select></div>
                <div class="form-group"><label class="form-label">生存状态子类型</label><select id="editLifeStatusSub" class="form-select"><option value="">请选择</option></select></div>
                <div class="form-group"><label class="form-label">托管时间</label><input type="date" id="editCustodyDate" class="form-input"></div>
                <div class="form-group"><label class="form-label">出生日期</label><input type="date" id="editBirthDate" class="form-input"></div>
                <div class="form-group"><label class="form-label">参加工作时间</label><input type="date" id="editWorkDate" class="form-input"></div>
                <div class="form-group"><label class="form-label">退休时间</label><input type="date" id="editRetireDate" class="form-input"></div>
                <div class="form-group"><label class="form-label">残病津贴时间</label><input type="date" id="editDisabilityDate" class="form-input"></div>
                <div class="form-group"><label class="form-label">死亡时间</label><input type="date" id="editDeathDate" class="form-input"></div>
                <div class="form-group"><label class="form-label">联系电话</label><input type="text" id="editPhone" class="form-input" placeholder="请输入11位手机号" maxlength="11"></div>
                <div class="form-group" style="grid-column:1/-1;"><label class="form-label">备注</label><input type="text" id="editRemark" class="form-input" placeholder="请输入备注信息"></div>
            </div>
            <div class="e-file-section">
                <h4>电子档案</h4>
                <div class="file-upload-area" onclick="document.getElementById('editFileInput').click()" style="padding:1rem;">
                    <div style="font-size:1rem;">📎 点击上传文件</div>
                    <input type="file" id="editFileInput" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif" onchange="handleEditFileUpload(event)">
                </div>
                <div id="editFileList"></div>
                <div id="editUnmatchedFileList"></div>
                <button type="button" class="btn btn-secondary btn-sm" onclick="reMatchElectronicFiles()" style="margin-top:0.5rem;">重新匹配电子档案</button>
            </div>
        </div>
        <div class="modal-footer"><button class="btn btn-secondary" onclick="closeEditModal()">取消</button><button class="btn btn-primary" onclick="saveEditArchive()">保存修改</button></div>
    </div>
</div>

<!-- 批量编辑模态框 -->
<div id="batchEditModal" class="modal-overlay">
    <div class="modal">
        <div class="modal-header"><h3>批量编辑 <span id="batchEditCount" style="font-size:0.875rem;font-weight:normal;color:var(--text-light);">0 条</span></h3><button class="modal-close" onclick="closeBatchEditModal()">×</button></div>
        <div class="modal-body">
            <div class="form-group">
                <label class="form-label">选择要修改的字段</label>
                <select id="batchEditField" class="form-select" onchange="updateBatchEditValue()">
                    <option value="">-- 请选择字段 --</option>
                    <option value="gender">性别</option>
                    <option value="birthDate">出生日期</option>
                    <option value="phone">联系电话</option>
                    <option value="custodyTypeMain">托管主类型</option>
                    <option value="custodyTypeSub">托管子类型</option>
                    <option value="lifeStatusMain">生存状态主类型</option>
                    <option value="lifeStatusSub">生存状态子类型</option>
                    <option value="custodyDate">托管时间</option>
                    <option value="workDate">参加工作时间</option>
                    <option value="retireDate">退休时间</option>
                    <option value="disabilityDate">残病津贴时间</option>
                    <option value="deathDate">死亡时间</option>
                    <option value="unitName">单位名称</option>
                    <option value="unitCode">单位编码</option>
                    <option value="storageLocation">存放位置</option>
                    <option value="insuranceNo">保险编号</option>
                    <option value="remark">备注</option>
                </select>
            </div>
            <div id="batchEditValueContainer" style="display:none;">
                <label class="form-label">设置新值</label>
                <div id="batchEditValueInput"></div>
            </div>
            <div id="batchEditSubContainer" style="display:none;">
                <label class="form-label">子类型</label>
                <select id="batchEditSubValue" class="form-select"><option value="">请选择</option></select>
            </div>
        </div>
        <div class="modal-footer"><button class="btn btn-secondary" onclick="closeBatchEditModal()">取消</button><button id="confirmBatchEditBtn" class="btn btn-primary" disabled onclick="confirmBatchEdit()">确认修改</button></div>
    </div>
</div>

<!-- 批量删除模态框 -->
<div id="batchDeleteModal" class="modal-overlay">
    <div class="modal">
        <div class="modal-header"><h3>批量删除档案</h3><button class="modal-close" onclick="closeBatchDeleteModal()">×</button></div>
        <div class="modal-body">
            <div style="background:#fff5f5;border:1px solid #fed7d7;border-radius:6px;padding:0.75rem;margin-bottom:1rem;font-size:0.875rem;color:var(--danger);">批量删除是高危操作，请谨慎操作！删除后将无法恢复。</div>
            <div class="form-grid">
                <div class="form-group"><label class="form-label">起始档案编码</label><input type="text" id="batchDeleteStart" class="form-input" placeholder="如: 00001"></div>
                <div class="form-group"><label class="form-label">结束档案编码</label><input type="text" id="batchDeleteEnd" class="form-input" placeholder="如: 00100"></div>
            </div>
            <div style="display:flex;gap:0.5rem;margin-top:0.75rem;">
                <button class="btn btn-secondary" onclick="previewBatchDelete()">预览</button>
                <button class="btn btn-secondary" onclick="clearBatchDeletePreview()">清空预览</button>
            </div>
            <div style="margin-top:1rem;"><div style="font-size:0.875rem;font-weight:600;">匹配数量: <span id="batchDeleteCount" style="color:var(--danger);">0</span> 条</div></div>
            <div id="batchDeleteUnitStats" class="batch-delete-stat" style="display:none;">
                <div class="batch-delete-stat-box"><div class="label">涉及单位数</div><div class="value" id="batchDeleteUnitCount">0</div></div>
                <div class="batch-delete-stat-box"><div class="label">托管类型分布</div><div id="batchDeleteCustodyStats" style="font-size:0.75rem;margin-top:0.25rem;">-</div></div>
            </div>
            <div id="batchDeletePreview" class="batch-delete-preview-table" style="display:none;">
                <table style="width:100%;font-size:0.75rem;">
                    <thead><tr><th>档案编码</th><th>姓名</th><th>单位名称</th><th>托管类型</th><th>生存状态</th></tr></thead>
                    <tbody id="batchDeletePreviewBody"></tbody>
                </table>
            </div>
        </div>
        <div class="modal-footer"><button class="btn btn-secondary" onclick="closeBatchDeleteModal()">取消</button><button id="confirmBatchDeleteBtn" class="btn btn-danger" disabled onclick="confirmBatchDelete()">确认删除</button></div>
    </div>
</div>

<!-- 导入预览模态框 -->
<div id="importPreviewModal" class="modal-overlay">
    <div class="modal">
        <div class="modal-header"><h3>导入预览 - <span id="importFileName"></span></h3><button class="modal-close" onclick="closeImportPreviewModal()">×</button></div>
        <div class="modal-body">
            <div class="import-stats">
                <div class="import-stat-box"><div class="count" id="importTotalCount">0</div><div class="label">总记录</div></div>
                <div class="import-stat-box" style="color:#38a169;"><div class="count" id="importNewCount">0</div><div class="label">新增</div></div>
                <div class="import-stat-box" style="color:#d69e2e;"><div class="count" id="importDupCount">0</div><div class="label">重复</div></div>
                <div class="import-stat-box" style="color:#e53e3e;"><div class="count" id="importErrorCount">0</div><div class="label">错误</div></div>
            </div>
            <div class="field-mapping-section">
                <h4>字段映射</h4>
                <div id="fieldMappingContainer"></div>
                <div class="unmapped-info">未映射列: <span id="unmappedFields"></span></div>
            </div>
            <div class="dup-mode-options">
                <label><input type="radio" name="dupMode" value="skip" checked> 跳过重复项</label>
                <label><input type="radio" name="dupMode" value="overwrite"> 覆盖重复项</label>
            </div>
            <div id="importErrorList" class="import-error-box"></div>
            <div class="import-preview-wrapper">
                <table class="import-preview-table">
                    <thead id="importPreviewHeader"></thead>
                    <tbody id="importPreviewBody"></tbody>
                </table>
            </div>
        </div>
        <div class="modal-footer"><button class="btn btn-secondary" onclick="closeImportPreviewModal()">取消</button><button class="btn btn-primary" onclick="confirmImport()">确认导入</button></div>
    </div>
</div>

<!-- 流转新增/编辑模态框 -->
<div id="circulationModal" class="modal-overlay">
    <div class="modal">
        <div class="modal-header"><h3>档案流转</h3><button class="modal-close" onclick="closeCirculationModal()">×</button></div>
        <div