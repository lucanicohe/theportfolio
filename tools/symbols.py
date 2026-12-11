#!/usr/bin/env python3
"""symbols.py - list every top-level declaration of the gallery with file:line.

Use this before grepping index.html: it finds where a thing lives in one cheap call.

    python3 tools/symbols.py              all symbols
    python3 tools/symbols.py plaque       only names containing "plaque" (case-insensitive)
    python3 tools/symbols.py --file 50    only src/page files whose name contains "50"

Output: one line per symbol,  file:line  name
"""
import sys, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'src' / 'page'
IDENT = re.compile(r'[A-Za-z_$][\w$]*')
KW = re.compile(r'(const|let|var|function|class)\s+')


def names_on_line(line):
    """Names declared by const/let/var/function/class statements starting on this line.
    Understands `const A=1,B=2;` and skips commas/semicolons inside brackets and strings."""
    out, i, n = [], 0, len(line)
    while i < n:
        m = KW.search(line, i)
        if not m:
            break
        kw = m.group(1)
        j = m.end()
        nm = IDENT.match(line, j)
        if nm:
            out.append(nm.group(0))
            j = nm.end()
        if kw in ('function', 'class'):
            i = j
            continue
        # skip the value(s): depth 0 commas declare more names, semicolon ends
        depth, quote = 0, None
        while j < n:
            c = line[j]
            if quote:
                if c == '\\':
                    j += 2
                    continue
                if c == quote:
                    quote = None
            elif c in ('"', "'", '`'):
                quote = c
            elif c in '([{':
                depth += 1
            elif c in ')]}':
                depth -= 1
            elif depth == 0 and c == '/':
                break  # comment: rest of the line is not code
            elif depth == 0 and c == ';':
                j += 1
                break
            elif depth == 0 and c == ',':
                nm = IDENT.match(line, j + 1) or IDENT.match(line, j + 2)
                if nm:
                    out.append(nm.group(0))
                    j = nm.end()
                    continue
            j += 1
        i = j
    return out


def main():
    args = sys.argv[1:]
    filt = next((a for a in args if not a.startswith('--')), None)
    ffile = None
    if '--file' in args:
        ffile = args[args.index('--file') + 1]
    hits = 0
    for p in sorted(SRC.iterdir()):
        if p.suffix != '.js':
            continue
        if ffile and ffile not in p.name:
            continue
        with open(p, encoding='utf-8') as f:
            for ln, line in enumerate(f, 1):
                for name in names_on_line(line):
                    if filt and filt.lower() not in name.lower():
                        continue
                    print('%s:%d\t%s' % (p.name, ln, name))
                    hits += 1
    if not hits:
        print('no symbols matched', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
