const data = JSON.parse(localStorage.getItem('archives') || '[]');
const groups = {};
data.forEach(a => {
    const u = a.unitName || '未知';
    if (!groups[u]) groups[u] = [];
    groups[u].push(a.unitCode);
});
Object.entries(groups).slice(0, 3).forEach(([name, codes]) => {
    console.log(name + ': ' + JSON.stringify(codes));
});
