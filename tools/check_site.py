#!/usr/bin/env python3
"""Structural checks for the Code guide. Run after `bundle exec jekyll build --baseurl /code`.

Checks: navigation files exist and Sources is the LAST entry; every chapter has a description,
References and a Next link; every trace, plate, lab and related id used in a page exists;
problems and patterns point at real patterns and chapters; no inline style attributes in Markdown;
sources.md is up to date; and every internal link and in-page anchor in _site resolves.
"""
import html.parser, pathlib, re, subprocess, sys, urllib.parse, yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / '_site'
BASE = '/code'
errors = []
def err(msg): errors.append(msg)

cfg = yaml.safe_load((ROOT / '_config.yml').read_text())
nav = cfg['navigation']
pages = [i for i in nav if i['url']]

# 1. navigation
if nav[-1]['url'] != '/sources':
    err(f"the last navigation entry must be /sources (Sources & Further Reading), found {nav[-1]['url']!r}")
for i in pages:
    f = ROOT / ('README.md' if i['url'] == '/' else i['url'].lstrip('/') + '.md')
    if not f.exists() and not f.with_suffix('.html').exists(): err(f"navigation entry {i['title']!r} has no file {f.relative_to(ROOT)}")

# 2. ids used in pages exist in the JavaScript
core = (ROOT / 'assets/js/iv-core.js').read_text()
plates = (ROOT / 'assets/js/iv-plates.js').read_text()
labs_js = (ROOT / 'assets/js/iv-labs.js').read_text()
traces = set(re.findall(r'^\s*T\.(\w+) = \{', core, re.M)) | set(re.findall(r"story\('(\w+)'", plates))
plate_ids = set(re.findall(r'^\s*P\.(\w+) = ', plates, re.M))
lab_ids = set(re.findall(r'^\s*L\.(\w+) = \{', labs_js, re.M))
related = yaml.safe_load((ROOT / '_data/related.yml').read_text())
md_files = [f for f in ROOT.rglob('*.md') if not any(p in f.parts for p in ('_site', 'vendor', 'node_modules', '.github'))]
for f in md_files:
    s = f.read_text(); rel = f.relative_to(ROOT)
    for t in re.findall(r'data-trace="(\w+)"', s):
        if t not in traces: err(f'{rel}: unknown trace {t!r}')
    for t in re.findall(r'data-plate="(\w+)"', s):
        if t not in plate_ids: err(f'{rel}: unknown plate {t!r}')
    for t in re.findall(r'data-lab="(\w+)"', s):
        if t not in lab_ids: err(f'{rel}: unknown lab {t!r}')
    if re.search(r'<[^>]+\sstyle="', s): err(f'{rel}: inline style attribute (use a class)')
    fm = re.match(r'---\n(.*?)\n---\n', s, re.S)
    meta = yaml.safe_load(fm.group(1)) if fm else {}
    for r in (meta or {}).get('related', []) or []:
        if r['id'] not in related: err(f"{rel}: unknown related id {r['id']!r}")

# 3. chapters: description, References, Next
for i in pages:
    if not i.get('ch'): continue
    f = ROOT / (i['url'].lstrip('/') + '.md'); s = f.read_text(); rel = f.relative_to(ROOT)
    meta = yaml.safe_load(re.match(r'---\n(.*?)\n---\n', s, re.S).group(1))
    if not meta.get('description'): err(f'{rel}: no description in front matter')
    if '\n## References\n' not in s: err(f'{rel}: no References section')
    if not re.search(r'^\*\*Next:\*\* \[.+\]\(.+\)\s*$', s.rstrip().splitlines()[-1]): err(f'{rel}: last line is not a **Next:** link')

# 4. data files
patterns = yaml.safe_load((ROOT / '_data/patterns.yml').read_text())
pat_ids = {p['id'] for p in patterns}
for p in patterns:
    if not (ROOT / (p['ch'] + '.md')).exists(): err(f"pattern {p['id']}: chapter {p['ch']} does not exist")
    if p.get('trace') and p['trace'] not in traces: err(f"pattern {p['id']}: unknown trace {p['trace']}")
seen = set()
for r in yaml.safe_load((ROOT / '_data/problems.yml').read_text()):
    if r['pat'] not in pat_ids: err(f"problem {r['n']}: unknown pattern {r['pat']}")
    if r['n'] in seen: err(f"problem {r['n']} listed twice")
    seen.add(r['n'])
for lab in yaml.safe_load((ROOT / '_data/labs.yml').read_text()):
    if lab['id'] not in lab_ids: err(f"labs.yml: unknown lab {lab['id']}")
    if not (ROOT / (lab['ch'] + '.md')).exists(): err(f"labs.yml: chapter {lab['ch']} does not exist")

# 5. sources.md is generated and current
r = subprocess.run([sys.executable, str(ROOT / 'tools/build_sources.py'), '--check'], capture_output=True, text=True)
if r.returncode: err(r.stdout.strip())

# 6. links and anchors in the built site
class Links(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(); self.links = []; self.ids = set()
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get('id'): self.ids.add(a['id'])
        if tag == 'a' and a.get('name'): self.ids.add(a['name'])
        for k in ('href', 'src'):
            if a.get(k) and tag in ('a', 'link', 'script', 'img'): self.links.append(a[k])
if not SITE.exists():
    err('_site/ not found: run `bundle exec jekyll build --baseurl /code` first')
else:
    parsed = {}
    for f in SITE.rglob('*.html'):
        p = Links(); p.feed(f.read_text(errors='ignore')); parsed[f] = p
    for f, p in parsed.items():
        for link in p.links:
            if link.startswith(('http:', 'https:', 'mailto:', 'data:', 'javascript:')) or '{{' in link: continue
            u = urllib.parse.urlparse(link)
            if u.path == '' and u.fragment:
                if u.fragment not in p.ids: err(f'{f.relative_to(SITE)}: missing in-page anchor #{u.fragment}')
                continue
            if u.path.startswith('/'):
                if not u.path.startswith(BASE): err(f'{f.relative_to(SITE)}: link outside {BASE}: {link}'); continue
                target = SITE / u.path[len(BASE):].lstrip('/')
            else:
                target = (f.parent / u.path).resolve()
            if target.is_dir(): target = target / 'index.html'
            if not target.exists():
                err(f'{f.relative_to(SITE)}: broken link {link}'); continue
            if u.fragment and target.suffix == '.html' and target in parsed and u.fragment not in parsed[target].ids:
                err(f'{f.relative_to(SITE)}: missing anchor {link}')
        for bad in ('.md"', ".md'"):
            pass

for e in errors: print('✗', e)
print(f"{'FAILED' if errors else 'OK'}: {len(errors)} problem(s); {len(pages)} pages, {len(traces)} traces, {len(plate_ids)} plates, {len(lab_ids) - 1} labs, {len(patterns)} patterns, {len(seen)} problems")
sys.exit(1 if errors else 0)
