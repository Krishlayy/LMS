"""Build src/data/modulesData.ts and public/guide-images/* straight from MQB Guide/*.docx.

Run from the project root:  python scripts/build_content.py
Nothing is written by hand: text, tables, images and quizzes all come from the Word files.
"""
import glob, json, math, os, re, shutil, sys, zipfile
import xml.etree.ElementTree as ET

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
WP = '{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
PR = '{http://schemas.openxmlformats.org/package/2006/relationships}'

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(ROOT, 'public', 'guide-images')
TARGET_WORDS = 900  # soft size of one reading part (about 5 minutes)

# Reading order. The appendix file has no quiz and is read last.
ORDER = ['Module_1-2', 'Module_3-6', 'Module_7-10', 'Module_11-12', 'Module_13-16', 'Module_Appendix']


def ptext(p):
    out = []
    for n in p.iter():
        if n.tag == W + 't':
            out.append(n.text or '')
        elif n.tag in (W + 'tab', W + 'br'):
            out.append(' ')
    return ''.join(out)


def clean_bullet(t):
    """Return (is_bullet, text). Word bullets are symbol-font private-use characters."""
    m = re.match(r'^[-●•▪○]\s*(.*)$', t, re.S)
    return (True, m.group(1)) if m else (False, t)


def inline(p):
    """Paragraph runs -> markdown with **bold** and *italic*."""
    segs = []
    for r in p.iter(W + 'r'):
        txt = ''
        for n in r:
            if n.tag == W + 't':
                txt += n.text or ''
            elif n.tag in (W + 'tab', W + 'br'):
                txt += ' '
        if not txt:
            continue
        rp = r.find(W + 'rPr')
        b = i = False
        if rp is not None:
            be = rp.find(W + 'b')
            ie = rp.find(W + 'i')
            b = be is not None and be.get(W + 'val') not in ('0', 'false')
            i = ie is not None and ie.get(W + 'val') not in ('0', 'false')
        if segs and segs[-1][1] == (b, i):
            segs[-1][0] += txt
        else:
            segs.append([txt, (b, i)])
    out = ''
    for txt, (b, i) in segs:
        core = txt.strip()
        if not core:
            out += txt
            continue
        lead = txt[:len(txt) - len(txt.lstrip())]
        trail = txt[len(txt.rstrip()):]
        mark = ('**' if b else '') + ('*' if i else '')
        out += lead + mark + core + mark[::-1] + trail
    return out


class Doc:
    def __init__(self, path, tag):
        self.tag = tag
        self.z = zipfile.ZipFile(path)
        self.root = ET.fromstring(self.z.read('word/document.xml'))
        rels = ET.fromstring(self.z.read('word/_rels/document.xml.rels'))
        self.rels = {r.get('Id'): r.get('Target') for r in rels.findall(PR + 'Relationship')}
        self.img_n = 0
        self.images = []

    def images_in(self, p):
        res = []
        for d in p.iter():
            if d.tag == A + 'blip':
                rid = d.get(R + 'embed')
                target = self.rels.get(rid)
                if not target:
                    continue
                src = 'word/' + target.lstrip('/').replace('word/', '')
                ext = os.path.splitext(src)[1].lower()
                self.img_n += 1
                name = f'{self.tag}-{self.img_n}{ext}'
                os.makedirs(IMG_DIR, exist_ok=True)
                with open(os.path.join(IMG_DIR, name), 'wb') as f:
                    f.write(self.z.read(src))
                alt = ''
                for pr in p.iter(WP + 'docPr'):
                    alt = pr.get('descr') or pr.get('name') or ''
                    break
                alt = re.sub(r'[\[\]\n]', ' ', alt).strip()
                self.images.append(name)
                res.append(f'![{alt}](/guide-images/{name})')
        return res

    def table_md(self, tbl):
        rows = tbl.findall(W + 'tr')
        cells = [[c for c in r.findall(W + 'tc')] for r in rows]
        ncols = max(len(r) for r in cells)
        if len(rows) == 1 and ncols == 1:
            return self.callout(cells[0][0])

        def cell_text(tc):
            parts = []
            for p in tc.findall(W + 'p'):
                imgs = self.images_in(p)
                is_b, t = clean_bullet(inline(p).strip())
                t = t.strip()
                if t:
                    parts.append(('• ' if is_b else '') + t)
                parts.extend(imgs)
            return '<br>'.join(x.replace('|', '\\|') for x in parts)

        lines = []
        for ri, r in enumerate(cells):
            row = [cell_text(c) for c in r] + [''] * (ncols - len(r))
            lines.append('| ' + ' | '.join(row) + ' |')
            if ri == 0:
                lines.append('| ' + ' | '.join(['---'] * ncols) + ' |')
        return '\n'.join(lines)

    def callout(self, tc):
        lines = []
        for p in tc.findall(W + 'p'):
            imgs = self.images_in(p)
            is_b, t = clean_bullet(inline(p).strip())
            t = t.strip()
            if t:
                lines.append(('• ' if is_b else '') + t)
            lines.extend(imgs)
        if not lines:
            return ''
        out = ['> [!NOTE] ' + lines[0]]
        out += ['> ' + l for l in lines[1:]]
        return '\n'.join(out)

    def blocks(self):
        """Yield dict blocks in document order."""
        body = self.root.find(W + 'body')
        for el in body:
            if el.tag == W + 'p':
                ps = el.find(W + 'pPr/' + W + 'pStyle')
                style = ps.get(W + 'val') if ps is not None else ''
                imgs = self.images_in(el)
                raw = inline(el).strip()
                plain = ptext(el).strip()
                if style in ('Heading1', 'Heading2', 'Heading3'):
                    if plain:
                        yield {'k': style, 'text': plain}
                    continue
                if raw:
                    is_b, t = clean_bullet(raw)
                    yield {'k': 'p', 'bullet': is_b, 'md': t.strip(), 'plain': clean_bullet(plain)[1].strip()}
                for im in imgs:
                    yield {'k': 'img', 'md': im}
            elif el.tag == W + 'tbl':
                md = self.table_md(el)
                rows = el.findall(W + 'tr')
                plain_cells = [[[ptext(p).strip() for p in tc.findall(W + 'p')] for tc in r.findall(W + 'tc')] for r in rows]
                yield {'k': 'tbl', 'md': md, 'cells': plain_cells}


def render_block(b):
    if b['k'] == 'p':
        return ('- ' if b['bullet'] else '') + b['md']
    return b['md']


def join_blocks(mds):
    """Blank line between blocks, but keep list items together so lists render as one list."""
    import re as _re
    out = ''
    for i, m in enumerate(mds):
        if i:
            prev = mds[i - 1]
            both_bullets = prev.startswith('- ') and m.startswith('- ')
            both_numbered = _re.match(r'^\d+\.\s', prev) and _re.match(r'^\d+\.\s', m)
            out += '\n' if (both_bullets or both_numbered) else '\n\n'
        out += m
    return out


def words(s):
    return len(re.findall(r"\S+", re.sub(r'!\[[^\]]*\]\([^)]*\)', '', s)))


def parse_quiz(blocks):
    """blocks after the 'Checkpoint quiz' heading -> (intro, questions)."""
    intro, qs, cur, answers = [], [], None, {}
    for b in blocks:
        if b['k'] == 'tbl':
            cell = b['cells'][0][0] if b['cells'] and b['cells'][0] else []
            if cell and cell[0].lower().startswith('answer'):
                for line in cell[1:]:
                    m = re.match(r'^(\d+)\.\s*([A-E])\b', line)
                    if m:
                        answers[int(m.group(1))] = m.group(2)
            continue
        if b['k'] != 'p':
            continue
        t = b['plain']
        mq = re.match(r'^(\d+)\.\s+(.*)$', t)
        mo = re.match(r'^([A-E])\.\s+(.*)$', t)
        if mo and cur:
            cur['options'].append({'letter': mo.group(1), 'text': mo.group(2).strip()})
        elif mq:
            cur = {'num': int(mq.group(1)), 'stem': mq.group(2).strip(), 'options': []}
            qs.append(cur)
        elif not qs:
            intro.append(t)
    out = []
    for q in qs:
        if q['num'] not in answers or len(q['options']) != 5:
            sys.exit(f"Quiz parse problem: Q{q['num']} options={len(q['options'])} answer={q['num'] in answers}")
        out.append({'questionNumber': q['num'], 'stem': q['stem'], 'options': q['options'], 'correctAnswer': answers[q['num']]})
    return ' '.join(intro), out


def chunk_sections(sections):
    """sections: list of (title, [md blocks]) inside one module block -> list of parts (title, [md blocks])."""
    parts, cur, cur_w, cur_title = [], [], 0, None
    for title, mds in sections:
        w = sum(words(m) for m in mds)
        if cur and cur_w + w > TARGET_WORDS * 1.25:
            parts.append((cur_title, cur))
            cur, cur_w, cur_title = [], 0, None
        if cur_title is None:
            cur_title = title
        cur.extend(mds)
        cur_w += w
    if cur:
        parts.append((cur_title, cur))
    # merge a tiny tail into the previous part
    if len(parts) > 1 and sum(words(m) for m in parts[-1][1]) < 150:
        t, m = parts.pop()
        parts[-1] = (parts[-1][0], parts[-1][1] + m)
    return parts


def build():
    files = glob.glob(os.path.join(ROOT, 'MQB Guide', '*.docx'))
    ordered = []
    for key in ORDER:
        hit = [f for f in files if key in os.path.basename(f)]
        if len(hit) != 1:
            sys.exit(f'Expected exactly one file for {key}, got {hit}')
        ordered.append((key, hit[0]))
    if os.path.isdir(IMG_DIR):
        shutil.rmtree(IMG_DIR)

    units, stats = [], []
    for ui, (key, path) in enumerate(ordered, start=1):
        doc = Doc(path, f'u{ui}')
        blocks = list(doc.blocks())

        # split off quiz
        qi = next((i for i, b in enumerate(blocks) if b['k'] == 'Heading3' and b['text'].lower().startswith('checkpoint quiz')), None)
        label = None
        quiz_intro, questions = '', []
        if qi is not None:
            label = re.sub(r'^checkpoint quiz:\s*', '', blocks[qi]['text'], flags=re.I)
            # the quiz ends at the next Heading2 (none in practice) or the end
            qend = next((i for i in range(qi + 1, len(blocks)) if blocks[i]['k'] in ('Heading2', 'Heading1')), len(blocks))
            quiz_intro, questions = parse_quiz(blocks[qi + 1:qend])
            study = blocks[:qi] + blocks[qend:]
        else:
            study = blocks

        # group by Heading2 -> Heading3 sections
        pending_h1 = None
        h2_blocks = []  # (h2 title or None, [(h3 title or None, [md])])
        for b in study:
            if b['k'] == 'Heading1':
                pending_h1 = b['text']
                continue
            if b['k'] == 'Heading2':
                h2_blocks.append([b['text'], [(None, [])], pending_h1])
                pending_h1 = None
                continue
            if not h2_blocks:
                h2_blocks.append([None, [(None, [])], None])
            secs = h2_blocks[-1][1]
            if b['k'] == 'Heading3':
                secs.append((b['text'], ['### ' + b['text']]))
            else:
                secs[-1][1].append(render_block(b))
        # Heading1 (document title) is not study content: fold it into the next block heading
        parts_out, pn = [], 0
        module_names = []
        for h2, secs, h1 in h2_blocks:
            if h2 is None:
                continue
            if re.match(r'^Module\s+\d+', h2):
                module_names.append(re.sub(r'^Module\s+\d+\.?\s*', '', h2))
            elif h2.lower().startswith('appendix'):
                module_names.append(h2)
            sections = []
            for t3, mds in secs:
                # first section carries the H2 heading itself
                sections.append((t3, mds))
            sections[0] = (sections[0][0], (['# ' + h1] if h1 else []) + ['## ' + h2] + sections[0][1])
            sections = [(t or h2, [m for m in mds if m != '']) for t, mds in sections]
            sections = [s for s in sections if s[1]]
            for title, mds in chunk_sections(sections):
                pn += 1
                body = join_blocks(mds)
                parts_out.append({
                    'id': f'{ui}.{pn}',
                    'partNumber': pn,
                    'title': title,
                    'suggestedMinutes': max(1, math.ceil(words(body) / 200)),
                    'contentMarkdown': body,
                })

        unit = {
            'id': f'module-{ui}',
            'number': ui,
            'label': label or (module_names[0] if module_names else f'Unit {ui}'),
            'title': ' / '.join(module_names) if module_names else '',
            'parts': parts_out,
            'quiz': {'intro': quiz_intro, 'passingPercentage': 80, 'questions': questions},
        }
        units.append(unit)
        stats.append((os.path.basename(path), len(doc.images), len(parts_out), len(questions)))

    # Part numbers restart per unit; ids are unique across units via unit prefix.
    # Answers stay on the server: the client only learns the question count.
    quizzes = {u['id']: {'title': u['label'], 'intro': u['quiz']['intro'], 'questions': u['quiz']['questions']} for u in units}
    for u in units:
        u['quiz'] = {'intro': u['quiz']['intro'], 'passingPercentage': 80, 'questionCount': len(u['quiz']['questions'])}
    ts = (        '// GENERATED by scripts/build_content.py from MQB Guide/*.docx. Do not edit by hand.\n'
        "import { ModuleData } from '../types';\n\n"
        'export const MODULES_DATA: ModuleData[] = ' + json.dumps(units, ensure_ascii=False, indent=1) + ';\n'
    )
    with open(os.path.join(ROOT, 'src', 'data', 'modulesData.ts'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(ts)
    with open(os.path.join(ROOT, 'api', '_units.ts'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('// GENERATED by scripts/build_content.py. Do not edit by hand.\n')
        f.write('export const UNIT_IDS = ' + json.dumps([u['id'] for u in units]) + ';\n')
    with open(os.path.join(ROOT, 'api', '_quizzes.ts'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('// GENERATED by scripts/build_content.py. Do not edit by hand. Server only: holds the answer keys.\n')
        f.write('export interface BuiltInQuiz { title: string; intro: string; questions: { questionNumber: number; stem: string; options: { letter: string; text: string }[]; correctAnswer: string }[] }\n')
        f.write('export const QUIZZES: Record<string, BuiltInQuiz> = ' + json.dumps(quizzes, ensure_ascii=False) + ';\n')
    for s in stats:
        print(s)
    print('units', len(units), 'parts', sum(len(u['parts']) for u in units), 'questions', sum(q['quiz']['questionCount'] for q in units))


if __name__ == '__main__':
    build()
