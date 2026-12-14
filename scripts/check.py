"""检查源码布局、典籍、来源校验值和文档链接，不生成缓存。"""
import ast
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
BOOKS = ('shijing', 'chuci', 'tangshi', 'songci', 'yuefu', 'gushi', 'cifu')


def main():
    for name in ['backend/go.mod', 'backend/go.sum', 'backend/LICENSE',
                 'backend/resources/character.json', 'data/fate.db.gz',
                 'deploy/linux/start.sh', 'deploy/windows/start-local.ps1',
                 'THIRD_PARTY_NOTICES.md']:
        assert (ROOT / name).is_file(), 'Missing: ' + name
    for book in BOOKS:
        data = json.loads((ROOT / 'site' / 'data' / (book + '.json')).read_text(encoding='utf-8-sig'))
        assert isinstance(data, list) and data, book
        assert any(isinstance(item.get('content'), str) for item in data), book
    manifest = json.loads((ROOT / 'data' / 'manifest.json').read_text(encoding='utf-8'))
    for name, expected in manifest['sha256'].items():
        assert hashlib.sha256((ROOT / name).read_bytes()).hexdigest() == expected, name
    for path in (ROOT / 'scripts').glob('*.py'):
        ast.parse(path.read_text(encoding='utf-8'), filename=str(path))
    docs = [ROOT / 'README.md', ROOT / 'THIRD_PARTY_NOTICES.md',
            *(ROOT / 'docs').glob('*.md')]
    for path in docs:
        text = path.read_text(encoding='utf-8')
        for target in re.findall(r'\[[^\]]*\]\(([^)]+)\)', text):
            target = target.strip('<>').split('#', 1)[0]
            if not target or re.match(r'[a-zA-Z]+:', target):
                continue
            assert (path.parent / unquote(target)).exists(), f'{path.name}: {target}'
    for path in (ROOT / 'deploy' / 'linux').glob('*.sh'):
        assert b'\r' not in path.read_bytes(), 'Shell script must use LF: ' + str(path)
    assert 'module github.com/babyname/fate/v4' in (ROOT / 'backend' / 'go.mod').read_text(encoding='utf-8')
    print('PASS layout, seven poetry datasets, source hashes, Python syntax, document links and LF scripts')


if __name__ == '__main__':
    main()
