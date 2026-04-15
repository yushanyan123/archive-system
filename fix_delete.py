# -*- coding: utf-8 -*-
import re

with open('app.js', 'r', encoding='utf-8') as f:
    content = f.read()

# 修复 deleteArchive 函数 - 使用正则替换
old_delete_pattern = r'''function deleteArchive\(id\) \{
    if \(currentUser\.role === 'operator'\) \{
        showToast\('您没有删除权限', 'error'\);
        return;
    \}
    if \(!confirm\('确定要删除该档案吗？'\)\) return;
    
    // 调用服务器API删除
    fetch\(\\/api\\/archives\\/, \{
        method: 'DELETE'
    \}\)'''

new_delete = '''function deleteArchive(id) {
    if (currentUser.role === 'operator') {
        showToast('您没有删除权限', 'error');
        return;
    }
    if (!confirm('确定要删除该档案吗？')) return;
    
    // 调用服务器API删除
    fetch(`/api/archives/${id}`, {
        method: 'DELETE'
    })'''

content = re.sub(old_delete_pattern, new_delete, content)

with open('app.js', 'w', encoding='utf-8') as f:
    f.write(content)

print('修复完成')
