"""启动当前主机可运行的发布包，验收页面、典籍和全部八个 API。"""
import argparse
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--package', required=True, type=Path, help='Extracted package directory')
    args = parser.parse_args()
    package = args.package.resolve()
    server = package / 'server'
    executable = server / ('fate-server.exe' if os.name == 'nt' else 'fate-server')
    if not executable.is_file():
        parser.error('Package does not contain an executable for this host: ' + str(executable))
    with socket.socket() as probe:
        probe.bind(('127.0.0.1', 0))
        port = probe.getsockname()[1]
    base = f'http://127.0.0.1:{port}/'
    # 仅用于本机验收，避免系统代理将 localhost 请求转发出去。
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def request(path='', payload=None):
        body = None if payload is None else json.dumps(payload).encode('utf-8')
        request = urllib.request.Request(base + path, data=body,
            headers={} if body is None else {'Content-Type': 'application/json'})
        with opener.open(request, timeout=120) as response:
            assert response.status == 200
            return response.headers, response.read()

    def get_json(path, payload=None):
        return json.loads(request(path, payload)[1])

    with tempfile.TemporaryFile() as log:
        process = subprocess.Popen([str(executable), '-addr', f'127.0.0.1:{port}',
            '-static-dir', str(package / 'site')], cwd=server, stdout=log, stderr=log,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
        try:
            for _ in range(150):
                if process.poll() is not None:
                    raise RuntimeError('Server exited during startup')
                try:
                    if b'YUMING' in request()[1]:
                        break
                except (OSError, urllib.error.URLError):
                    pass
                time.sleep(0.2)
            else:
                raise TimeoutError('Server did not start within 30 seconds')
            for asset in ['app.mjs', 'engine.mjs', 'style.css', 'favicon.svg']:
                headers, data = request(asset)
                assert data == (package / 'site' / asset).read_bytes(), asset
                if asset.endswith('.mjs'):
                    assert 'javascript' in headers['Content-Type']
            for book in ['shijing', 'chuci', 'tangshi', 'songci', 'yuefu', 'gushi', 'cifu']:
                assert isinstance(get_json('data/' + book + '.json'), list), book
            assert b'YUMING' in request('route-for-spa-fallback')[1]
            catalog = get_json('api/v1/radicals')
            mapping = {char: group['radical'] for group in catalog['radicals'] for char in group['characters']}
            assert mapping['林'] == '木' and mapping['安'] == '宀'
            print('PASS homepage, static assets, JavaScript MIME, seven poetry datasets and SPA fallback', flush=True)
            generated = get_json('api/v1/generate', {
                'surname': '张', 'born': '2024/06/15 10:30', 'sex': 'boy',
                'earth_radical': {'at_least_one': True, 'first': 'required', 'second': 'excluded'}
            })
            assert generated['total'] > 0
            task = urllib.parse.urlencode({'task_id': generated['task_id']})
            assert get_json('api/v1/status?' + task)['state'] == 'done'
            assert get_json('api/v1/result?' + task)['top_names']
            names = get_json('api/v1/names?' + task + '&page=1&size=6')['names']
            assert names
            for name in names:
                assert name['char1']['radical'] == '土'
                assert name['char2']['radical'] != '土'
                assert len(name['bazi']['four_pillars']) == 4
                assert name['wu_ge'] and name['wu_xing'] and name['score_detail']
            first = names[0]
            chars = urllib.parse.urlencode({'char1': first['char1']['char'], 'char2': first['char2']['char']})
            detail = get_json('api/v1/name_detail?' + task + '&' + chars)
            assert detail['name_result']['full_name'] == first['full_name']
            assert isinstance(get_json('api/v1/explore?' + task + '&count=6')['names'], list)
            assert get_json('api/v1/characters?' + urllib.parse.urlencode({'char': '培'}))['characters']
            print('PASS all eight API routes, full analysis and legacy earth rules', flush=True)
            # 覆盖独立、组合、无限制，以及三点水与草字头等真实字库规则。
            cases = [
                ('wood-and-required', {'radical': '木', 'at_least_one': True, 'first': 'required', 'second': 'excluded'}, '安'),
                ('water-alias', {'radical': '氵', 'at_least_one': True, 'first': 'excluded', 'second': 'required'}, ''),
                ('grass-only', {'radical': '艹', 'at_least_one': True}, ''),
                ('required-only', {'radical': ''}, '安'),
                ('unrestricted', {'radical': ''}, ''),
            ]
            for label, rules, required in cases:
                result = get_json('api/v1/generate', {'surname': '张', 'born': '2024/06/15 10:30',
                    'sex': 'boy', 'require_chars': required, 'radical_rules': rules})
                assert result['total'] > 0, (label, result)
                query = urllib.parse.urlencode({'task_id': result['task_id'], 'page': 1, 'size': 30})
                candidates = get_json('api/v1/names?' + query)['names']
                target = catalog['aliases'].get(rules.get('radical'), rules.get('radical'))
                for candidate in candidates:
                    chars = [candidate['char1']['char'], candidate['char2']['char']]
                    assert all(char in chars for char in required), (label, chars)
                    radicals = [mapping[char] for char in chars]
                    if rules.get('at_least_one'): assert target in radicals, (label, candidate)
                    for index, key in enumerate(['first', 'second']):
                        if rules.get(key) == 'required': assert radicals[index] == target
                        if rules.get(key) == 'excluded': assert radicals[index] != target
                print('PASS rule combination ' + label + ': ' + str(len(candidates)) + ' names checked', flush=True)
        except Exception:
            log.seek(0)
            print(log.read().decode('utf-8', errors='replace'), flush=True)
            raise
        finally:
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()


if __name__ == '__main__':
    main()
