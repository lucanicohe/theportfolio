#!/usr/bin/env python3
"""build_page.py - assemble index.html from src/page/ (files are concatenated in file-name order).

index.html is a GENERATED file. Edit the small files in src/page/ instead, then run:

    python3 tools/build_page.py           rebuild index.html
    python3 tools/build_page.py --check   only verify that index.html is up to date

The order is the numeric prefix of each file name: 00-head.html, 10-config.js, ... 99-tail.html.
"""
import sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'src' / 'page'
OUT = ROOT / 'index.html'


def read(p):
    with open(p, encoding='utf-8', newline='') as f:
        return f.read()


def files():
    return sorted(p for p in SRC.iterdir() if p.is_file() and p.suffix in ('.js', '.html'))


def build():
    return ''.join(read(p) for p in files())


def main():
    txt = build()
    if '--check' in sys.argv:
        cur = read(OUT) if OUT.exists() else ''
        if cur != txt:
            print('index.html is STALE - run: python3 tools/build_page.py')
            return 1
        print('index.html is up to date with src/page/ (%d files)' % len(files()))
        return 0
    with open(OUT, 'w', encoding='utf-8', newline='') as f:
        f.write(txt)
    print('wrote index.html (%d bytes) from %d files in src/page/' % (len(txt.encode('utf-8')), len(files())))
    return 0


if __name__ == '__main__':
    sys.exit(main())
