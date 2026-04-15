# -*- coding: utf-8 -*-
from urllib.request import urlopen
import json

tests = [
    ('index.html', 60000),
    ('xlsx.full.min.js', 881727),
    ('app_v2.js', 100000),
]
for fname, min_size in tests:
    r = urlopen('http://localhost:5000/' + fname, timeout=30)
    data = r.read()
    ok = len(data) >= min_size
    print(f'{fname}: {len(data)} bytes - {"OK" if ok else "FAIL"}')

r = urlopen('http://localhost:5000/api/archives', timeout=30)
d = json.loads(r.read())
print(f'API records: {len(d["data"])}')
ids = [str(r["id"]) for r in d["data"][:3]]
print(f'First 3 IDs: {ids}')
