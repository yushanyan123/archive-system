#!/usr/bin/env python3
# -*- coding: utf-8 -*-
html_part3 = '''        <div class="modal-body">
            <input type="hidden" id="circulationId">
            <div class="form-grid">
                <div class="form-group"><label class="form-label">档案编码 <span class="required">*</span></label><input type="text" id="circulationArchiveCode" class="form-input" placeholder="请输入档案编码" onblur="loadCirculationArchive()"></div>
                <div class="form-group"><label class="form-label">姓名</label><input type="text" id="circulationName" class="form-input" placeholder="自动填充" readonly></div>
                <div class="form-group">
                    <label class="form-label">流转类型</label>
                    <select id="circulationType" class="form-select">
                        <option value="借出">借出</option>
                        <option value="归还">归还</option>
                        <option value="移交">移交</option>
                    </select>
                </div>
                <div class="form-group"><label class="form-label">借出单位</label><input type="text" id="circulationFromUnit" class="form-input" placeholder="请输入借出单位"></div>
                <div class="form-group"><label class="form-label">接收单位</label><input type="text" id="circulationToUnit" class="form-input" placeholder="请输入接收单位"></div>
                <div class="form-group"><label class="form-label">经办人</label><input type="text" id="circulationHandler" class="form-input" placeholder="请输入经办人"></div>
                <div class="form-group"><label class="form-label">预计归还日期</label><input type="date" id="circulationExpectedReturn" class="form-input"></div>
                <div class="form-group"><label class="form-label">实际归还日期</label><input type="date" id="circulationActualReturn" class="form-input"></div>
                <div class="form-group" style="grid-column:1/-1;"><label class="form-label">备注</label><input type="text" id="circulationRemark" class="form-input" placeholder="请输入备注"></div>
            </div>
        </div>
        <div class="modal-footer"><button class="btn btn-secondary" onclick="closeCirculationModal()">取消</button><button class="btn btn-primary" onclick="saveCirculation()">保存</button></div>
    </div>
</div>

<!-- 流转详情模态框 -->
<div id="circulationDetailModal" class="modal-overlay">
    <div class="modal">
        <div class="modal-header"><h3>流转详情</h3><button class="modal-close" onclick="closeCirculationDetailModal()">×</button></div>
        <div class="modal-body" id="circulationDetailContent"></div>
        <div class="modal-footer"><button class="btn btn-secondary" onclick="closeCirculationDetailModal()">关闭</button></div>
    </div>
</div>

<!-- 归还模态框 -->
<div id="returnModal" class="modal-overlay">
    <div class="modal">
        <div class="modal-header"><h3>档案归还</h3><button class="modal-close" onclick="closeReturnModal()">×</button></div>
        <div class="modal-body">
            <input type="hidden" id="returnCirculationId">
            <div style="background:var(--bg);border-radius:6px;padding:1rem;margin-bottom:1rem;">
                <div style="font-size:0.875rem;margin-bottom:0.5rem;">档案: <strong id="returnArchiveInfo"></strong></div>
                <div style="font-size:0.875rem;">借出日期: <span id="returnBorrowDate"></span></div>
            </div>
            <div class="form-group"><label class="form-label">实际归还日期 <span class="required">*</span></label><input type="date" id="returnDate" class="form-input"></div>
            <div class="form-group" style="margin-top:0.75rem;"><label class="form-label">备注</label><input type="text" id="returnRemark" class="form-input" placeholder="请输入备注"></div>
        </div>
        <div class="modal-footer"><button class="btn btn-secondary" onclick="closeReturnModal()">取消</button><button class="btn btn-primary" onclick="confirmReturn()">确认归还</button></div>
    </div>
</div>

<!-- 备份模态框 -->
<div id="backupModal" class="modal-overlay">
    <div class="modal">
        <div class="modal-header"><h3>数据备份与恢复</h3><button class="modal-close" onclick="closeBackupModal()">×</button></div>
        <div class="modal-body">
            <div class="backup-section">
                <h4>手动备份</h4>
                <button class="btn btn-primary" onclick="createBackup()">创建备份</button>
                <button class="btn btn-secondary" onclick="downloadBackup()">下载备份文件</button>
            </div>
            <div class="backup-section">
                <h4>从文件恢复</h4>
                <div class="file-upload-area" onclick="document.getElementById('restoreFileInput').click()" style="padding:1rem;">
                    <div style="font-size:1rem;">📁 点击选择备份文件 (.json)</div>
                    <input type="file" id="restoreFileInput" accept=".json" onchange="handleRestoreFile(event)">
                </div>
                <div id="restoreFileInfo" style="margin-top:0.5rem;font-size:0.875rem;display:none;"></div>
                <button id="confirmRestoreBtn" class="btn btn-danger" style="margin-top:0.75rem;display:none;" onclick="confirmRestore()">确认恢复（将覆盖当前数据）</button>
            </div>
            <div class="backup-section">
                <h4>自动备份设置</h4>
                <div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:0.75rem;">
                    <label style="display:flex;align-items:center;gap:0.5rem;font-size:0.875rem;cursor:pointer;">
                        <input type="checkbox" id="autoBackupEnabled" onchange="toggleAutoBackup()"> 启用自动备份
                    </label>
                    <select id="autoBackupInterval" class="form-select" style="width:120px;" onchange="saveAutoBackupSettings()">
                        <option value="daily">每天</option>
                        <option value="weekly">每周</option>
                        <option value="monthly">每月</option>
                    </select>
                </div>
                <div id="autoBackupStatus" style="font-size:0.75rem;color:var(--text-light);">-</div>
            </div>
        </div>
        <div class="modal-footer"><button class="btn btn-secondary" onclick="closeBackupModal()">关闭</button></div>
    </div>
</div>

<!-- 日志模态框 -->
<div id="logModal" class="modal-overlay">
    <div class="modal">
        <div class="modal-header"><h3>操作日志</h3><button class="modal-close" onclick="closeLogModal()">×</button></div>
        <div class="modal-body">
            <div class="circulation-toolbar" style="margin-bottom:1rem;">
                <select id="logTypeFilter" class="form-select" onchange="renderLogTable()" style="width:120px;">
                    <option value="">全部类型</option>
                    <option value="登录">登录</option>
                    <option value="新增">新增</option>
                    <option value="编辑">编辑</option>
                    <option value="删除">删除</option>
                    <option value="导入">导入</option>
                    <option value="导出">导出</option>
                    <option value="业务">业务</option>
                    <option value="流转">流转</option>
                    <option value="备份">备份</option>
                </select>
                <input type="text" id="logSearch" placeholder="搜索操作内容" style="width:160px;" oninput="renderLogTable()">
                <button class="btn btn-secondary" onclick="clearLogs()">清空日志</button>
                <button class="btn btn-secondary" onclick="exportLogs()">导出日志</button>
            </div>
            <div class="table-wrapper">
                <table>
                    <thead>
                        <tr><th>时间</th><th>用户</th><th>类型</th><th>档案编码</th><th>内容</th><th>IP</th></tr>
                    </thead>
                    <tbody id="logTable"></tbody>
                </table>
            </div>
        </div>
        <div class="modal-footer"><button class="btn btn-secondary" onclick="closeLogModal()">关闭</button></div>
    </div>
</div>

<!-- PDF预览模态框 -->
<div id="storagePdfModal" class="modal-overlay">
    <div class="modal">
        <div class="modal-header"><h3 id="storagePdfTitle">电子档案预览</h3><button class="modal-close" onclick="closeStoragePdfModal()">×</button></div>
        <div class="modal-body">
            <div id="storagePdfLoading">
                <div class="spinner"></div>
                <div style="font-size:0.875rem;color:var(--text-light);">加载中...</div>
            </div>
            <div id="storagePdfError"></div>
            <iframe id="storagePdfFrame" style="display:none;"></iframe>
        </div>
    </div>
</div>

<!-- Toast 提示 -->
<div id="toast" class="toast"></div>

<!-- 回到顶部 -->
<button id="backToTop" onclick="window.scrollTo({top:0,behavior:'smooth'})">↑</button>

<!-- 隐藏的文件输入（流转档案选择） -->
<input type="file" id="circulationArchivePicker" accept=".xlsx,.xls,.pdf,.doc,.docx,.jpg,.jpeg,.png,.gif" multiple style="display:none;">

<!-- 脚本引用 -->
<script src="app.js"></script>

</body>
</html>
'''
