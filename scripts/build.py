"""从当前源码构建完整运行包；只在 dist/ 和忽略的测试数据库中生成产物。"""
import argparse
from contextlib import closing
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parent.parent
TARGETS = {'windows-amd64': ('windows', 'amd64'), 'linux-amd64': ('linux', 'amd64')}


def atomic_bytes(path, data):
    """生成物先写临时文件再替换，避免构建中断留下截断文件。"""
    path.parent.mkdir(parents=True, exist_ok=True)
    handle, name = tempfile.mkstemp(prefix=path.name + '-', suffix='.tmp', dir=path.parent)
    try:
        with os.fdopen(handle, 'wb') as stream:
            stream.write(data)
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


def restore_database(path):
    """仅从已跟踪的种子恢复运行/测试字库，检查完整性后才移入目标。"""
    seed = ROOT / 'data' / 'fate.db.gz'
    expected = json.loads((ROOT / 'data' / 'manifest.json').read_text(encoding='utf-8'))
    assert hashlib.sha256(seed.read_bytes()).hexdigest() == expected['sha256']['data/fate.db.gz']
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='database-', dir=path.parent) as directory:
        temporary = Path(directory) / 'fate'
        atomic_bytes(temporary, gzip.decompress(seed.read_bytes()))
        with closing(sqlite3.connect(temporary)) as database:
            assert database.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
            assert database.execute('SELECT COUNT(*) FROM character').fetchone()[0] == 30060
            database.execute('PRAGMA wal_checkpoint(TRUNCATE)')
            database.execute('PRAGMA journal_mode=DELETE')
        os.replace(temporary, path)


def run(args, cwd=ROOT, env=None):
    print('+ ' + ' '.join(str(arg) for arg in args), flush=True)
    subprocess.run([str(arg) for arg in args], cwd=cwd, env=env, check=True)


def database_snapshot(path):
    """通过 SQLite 备份 API 生成一致快照，兼容运行测试留下的 WAL 状态。"""
    with tempfile.TemporaryDirectory(prefix='snapshot-', dir=path.parent) as folder:
        snapshot = Path(folder) / 'fate'
        with closing(sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True)) as source:
            with closing(sqlite3.connect(snapshot)) as target:
                source.backup(target)
                target.execute('PRAGMA journal_mode=DELETE')
                assert target.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
        return snapshot.read_bytes()


def archive_package(directory, archive):
    """压缩干净运行文件和一致的字库快照，不收集运行日志及 SQLite 临时文件。"""
    temporary = archive.with_suffix('.zip.tmp')
    database = database_snapshot(directory / 'server' / 'fate')
    try:
        with zipfile.ZipFile(temporary, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as output:
            for path in sorted(directory.rglob('*')):
                relative = path.relative_to(directory)
                if path.is_file() and 'logs' not in relative.parts and not path.name.endswith(('-wal', '-shm', '.log')):
                    info = zipfile.ZipInfo.from_file(path, directory.name + '/' + path.relative_to(directory).as_posix())
                    if path.name in ('fate-server', 'start.sh'):
                        info.create_system = 3
                        info.external_attr = 0o100755 << 16
                    info.compress_type = zipfile.ZIP_DEFLATED
                    output.writestr(info, database if relative.as_posix() == 'server/fate' else path.read_bytes())
        with zipfile.ZipFile(temporary) as check:
            assert check.testzip() is None
        os.replace(temporary, archive)
    finally:
        temporary.unlink(missing_ok=True)


def build_target(target, version, go, env):
    """以独立暂存目录生成整包，编译失败不覆盖已有的完整发布包。"""
    system, architecture = TARGETS[target]
    distribution = ROOT / 'dist'
    distribution.mkdir(exist_ok=True)
    package_name = f'yuming-{version}-{target}'
    final = distribution / package_name
    if final.exists():
        raise FileExistsError(f'{final} already exists; use a new version or move the old output first')
    with tempfile.TemporaryDirectory(prefix='package-', dir=distribution) as directory:
        stage = Path(directory) / package_name
        server = stage / 'server'
        server.mkdir(parents=True)
        executable = 'fate-server.exe' if system == 'windows' else 'fate-server'
        target_env = dict(env, GOOS=system, GOARCH=architecture, CGO_ENABLED='0')
        run([go, 'build', '-trimpath', '-tags', 'timetzdata', '-o', server / executable, './cmd/server'],
            cwd=ROOT / 'backend', env=target_env)
        restore_database(server / 'fate')
        shutil.copy2(ROOT / 'backend' / 'LICENSE', server / 'LICENSE')
        shutil.copytree(ROOT / 'site', stage / 'site')
        template = ROOT / 'deploy' / ('windows' if system == 'windows' else 'linux')
        for path in template.iterdir():
            if path.is_file():
                shutil.copy2(path, stage / path.name)
        guide = '使用说明.md' if system == 'windows' else '宝塔部署.md'
        shutil.copy2(ROOT / 'docs' / guide, stage / ('使用说明.md' if system == 'windows' else '部署说明.md'))
        shutil.copy2(ROOT / 'THIRD_PARTY_NOTICES.md', stage / 'THIRD_PARTY_NOTICES.md')
        shutil.copytree(ROOT / 'LICENSES', stage / 'LICENSES')
        shutil.copy2(ROOT / 'VERSION', stage / 'VERSION')
        if os.name != 'nt':
            (server / executable).chmod(0o755)
            if system == 'linux':
                (stage / 'start.sh').chmod(0o755)
        os.replace(stage, final)
    archive = distribution / (package_name + '.zip')
    archive_package(final, archive)
    print('BUILT ' + str(archive), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--target', choices=['all', *TARGETS], default='all')
    parser.add_argument('--go', default=shutil.which('go'), help='Go executable path')
    parser.add_argument('--skip-tests', action='store_true', help='Reuse completed validation; skips vet/test only')
    parser.add_argument('--prepare-only', action='store_true', help='Only validate sources and restore backend test databases')
    args = parser.parse_args()
    version = (ROOT / 'VERSION').read_text(encoding='utf-8').strip()
    assert re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.-]+)?', version), 'Invalid VERSION'
    run([sys.executable, ROOT / 'scripts' / 'check.py'])
    if not args.go and not args.prepare_only:
        parser.error('Go 1.26+ not found; install it or set --go')
    env = dict(os.environ, CGO_ENABLED='0')
    # 测试按当前主机运行，不能继承用户交叉编译时遗留的目标平台。
    env.pop('GOOS', None)
    env.pop('GOARCH', None)
    for name in ['fate', 'fate_test.db']:
        path = ROOT / 'backend' / name
        if not path.exists():
            restore_database(path)
    if args.prepare_only:
        print('READY backend/fate and backend/fate_test.db', flush=True)
        return
    if not args.skip_tests:
        run([args.go, 'vet', './...'], cwd=ROOT / 'backend', env=env)
        run([args.go, 'test', './...', '-count=1', '-timeout=180s'], cwd=ROOT / 'backend', env=env)
    for target in TARGETS if args.target == 'all' else [args.target]:
        build_target(target, version, args.go, env)
    checksums = []
    for archive in sorted((ROOT / 'dist').glob('yuming-*.zip')):
        checksums.append(hashlib.sha256(archive.read_bytes()).hexdigest() + '  ' + archive.name)
    atomic_bytes(ROOT / 'dist' / 'SHA256SUMS', ('\n'.join(checksums) + '\n').encode('ascii'))
    print('DONE dist/SHA256SUMS', flush=True)


if __name__ == '__main__':
    main()
