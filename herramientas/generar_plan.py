"""Genera plan_b2.js a partir del texto del plan (Plan_B2_First_v2.docx.txt).

Uso:  python3 herramientas/generar_plan.py RUTA/Plan_B2_First_v2.docx.txt
Lee la sección 15 (calendario día a día) y la tabla de días libres (sección 14)
y escribe plan_b2.js en la carpeta raíz de la app. No hace falta tocar nada más.
"""
import json, re, sys, pathlib

MESES = {'ene': 1, 'feb': 2, 'mar': 3, 'abr': 4, 'may': 5, 'jun': 6, 'jul': 7,
         'ago': 8, 'sep': 9, 'oct': 10, 'nov': 11, 'dic': 12}
DIA_RE = re.compile(r'^\| (lun|mar|mié|jue|vie|sáb|dom) (\d+) (\w+) (\d{4}) \|')
SEM_RE = re.compile(r'^### S(\d+) · (.+?) · (\d+) min(?: · (.*))?$')
FASE_RE = re.compile(r'^## (F\d) · (.+)$')
ITEM_RE = re.compile(r'^(?P<n>[A-Za-zÁÉÍÓÚáéíóúñ ]+?) (?P<m>\d+)(?P<x>(?: [^:·→]*)?): (?P<t>.*)$')
COLORES = [('Anki', 'A'), ('Murphy', 'G'), ('Use of English', 'U'), ('Writing', 'W'),
           ('Listening', 'L'), ('Shadowing', 'L'), ('Speaking', 'S'), ('Reading', 'R'),
           ('Cuaderno', 'C'), ('Revisión', 'C'), ('Simulacro', 'X'), ('Serie', 'L'), ('Essay', 'W'), ('Control', 'X'), ('Examen', 'X'), ('Corrección', 'C')]


def fecha(m):
    return f'{m.group(4)}-{MESES[m.group(3)]:02d}-{int(m.group(2)):02d}'


def color(nombre):
    for k, c in COLORES:
        if nombre.startswith(k):
            return c
    return 'D'


def item(txt):
    m = ITEM_RE.match(txt)
    if m:
        extra = m.group('x').strip()
        t = (extra + ': ' if extra else '') + m.group('t')
        return {'n': m.group('n'), 'm': int(m.group('m')), 't': t, 'c': color(m.group('n'))}
    if ' → ' in txt and (': ' not in txt or txt.index(' → ') < txt.index(': ')):
        n, t = txt.split(' → ', 1)
        return {'n': n, 'm': None, 't': t, 'c': color(n)}
    if ': ' in txt and txt.index(': ') < 110:
        n, t = txt.split(': ', 1)
        return {'n': n, 'm': None, 't': t, 'c': color(n)}
    return {'n': '', 'm': None, 't': txt, 'c': 'D'}


def main(ruta):
    lineas = pathlib.Path(ruta).read_text(encoding='utf-8').split('\n')
    ini = next(i for i, l in enumerate(lineas) if l.startswith('# 15.'))
    fin = next(i for i, l in enumerate(lineas) if i > ini and l.startswith('# 16.'))
    fases, semanas, dias = {}, [], {}
    fase = None
    for l in lineas[ini:fin]:
        if (m := FASE_RE.match(l)):
            fase = m.group(1); fases[fase] = m.group(2)
        elif (m := SEM_RE.match(l)):
            semanas.append({'n': int(m.group(1)), 'f': fase, 'rango': m.group(2),
                            'min': int(m.group(3)), 'etq': m.group(4) or ''})
        elif (m := DIA_RE.match(l)):
            c = [x.strip() for x in l.strip().strip('|').split('|')]
            tipo, mins, ses = c[1], int(c[2]), c[3]
            nota = ''
            if ' Nota: ' in ses:
                ses, nota = ses.split(' Nota: ', 1)
            items = [item(x.strip()) for x in ses.split('•') if x.strip()]
            d = {'s': semanas[-1]['n'], 'tipo': tipo, 'min': mins, 'items': items}
            if tipo.startswith('Día libre'):
                fest = re.match(r'Festivo: ([^.]+)\.', ses.strip(' •'))
                d['items'] = [{'n': 'Anki', 'm': 10, 't': 'Opcional (recomendado): solo repasos, para que no se acumulen', 'c': 'A', 'opc': 1}]
                d['libre'] = fest.group(1) if fest else tipo.split(' · ', 1)[-1]
            if nota:
                d['nota'] = nota.replace('Excepción: ', '')
            dias[fecha(m)] = d
    # Metas de Anki (sección 8)
    metas = {}
    for i, l in enumerate(lineas):
        if l.startswith('| **Semana** | **S16**'):
            sem = re.findall(r'S(\d+)', l)
            val = [int(x.replace('.', '')) for x in re.findall(r'\| ([\d.]+) ', lineas[i + 2] + ' ')]
            metas = dict(zip(sem, val))
            break
    datos = {'inicio': min(dias), 'fin': max(dias), 'fases': fases, 'semanas': semanas,
             'metasAnki': metas, 'dias': dias}
    salida = pathlib.Path(__file__).resolve().parent.parent / 'plan_b2.js'
    salida.write_text("'use strict';\n/* plan_b2.js — GENERADO con herramientas/generar_plan.py a partir del Plan B2 First v2.\n"
                      "   No lo edites a mano: cambia el plan y vuelve a generarlo. */\nconst PLAN = "
                      + json.dumps(datos, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    print(f'{len(dias)} días, {len(semanas)} semanas, fases {list(fases)}, metas Anki {metas} → {salida}')


if __name__ == '__main__':
    main(sys.argv[1])
