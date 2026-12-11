#!/usr/bin/env python3
"""check.py - quick, short-output sanity checks before you hand work to anyone.

    python3 tools/check.py

Checks:
  1. index.html is up to date with src/page/ (run tools/build_page.py if not)
  2. every JSON data file parses (layout.json, tools/lights.json, gallery_perf_report.json)
  3. every python tool compiles
  4. the inline gallery script has valid JavaScript syntax (only when node is installed)

Exit code 0 = all good, 1 = something failed. Output is one line per check on purpose:
agents should never need to read a wall of log to know if the page is healthy.
"""
import sys, json, pathlib, subprocess, tempfile, os

ROOT = pathlib.Path(__file__).resolve().parent.parent
fails = []


def check(name, fn):
    try:
        msg = fn()
        print('ok    %-34s %s' % (name, msg or ''))
    except Exception as e:
        fails.append(name)
        print('FAIL  %-34s %s' % (name, e))


def build_check():
    r = subprocess.run([sys.executable, str(ROOT / 'tools' / 'build_page.py'), '--check'],
                       capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError((r.stdout + r.stderr).strip().splitlines()[-1])
    n = len([p for p in (ROOT / 'src' / 'page').iterdir() if p.suffix in ('.js', '.html')])
    return '%d sections' % n


def json_check():
    files = ['layout.json', 'tools/lights.json', 'gallery_perf_report.json']
    done = []
    for f in files:
        p = ROOT / f
        if p.exists():
            json.loads(p.read_text(encoding='utf-8'))
            done.append(f)
    return ', '.join(done) or 'no json files yet'


def py_check():
    tools = sorted((ROOT / 'tools').glob('*.py'))
    with tempfile.TemporaryDirectory() as td:
        for p in tools:
            subprocess.run([sys.executable, '-m', 'py_compile', str(p)],
                           check=True, capture_output=True, env=dict(os.environ, PYTHONPYCACHEPREFIX=td))
    return '%d tools compile' % len(tools)


def js_check():
    node = subprocess.run(['which', 'node'], capture_output=True, text=True).stdout.strip()
    if not node:
        return 'skipped (node not installed)'
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    # the inline gallery script = the last <script> block without src
    import re
    blocks = re.findall(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', html, re.S)
    js = max(blocks, key=len)
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
        f.write(js)
        tmp = f.name
    try:
        r = subprocess.run([node, '--check', tmp], capture_output=True, text=True)
        if r.returncode:
            raise RuntimeError((r.stderr or '').strip().splitlines()[-1])
        return 'inline script parses (%d KB)' % (len(js) // 1024)
    finally:
        os.unlink(tmp)


check('index.html up to date', build_check)
check('json data files', json_check)
check('python tools', py_check)
check('inline javascript', js_check)

if fails:
    print('\n%d check(s) failed: %s' % (len(fails), ', '.join(fails)))
    sys.exit(1)
print('\nall checks passed')
