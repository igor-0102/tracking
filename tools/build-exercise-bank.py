#!/usr/bin/env python3
"""Tracking · genera el banco de fotos de ejercicios (exercise-bank.js e img/bank/).

Fuente: free-exercise-db (dominio público, «Unlicense») https://github.com/yuhonas/free-exercise-db
Uso (necesita Pillow):
  1. Descarga dist/exercises.json y la carpeta exercises/ del banco (con sus fotos .jpg) en una carpeta.
  2. python3 tools/build-exercise-bank.py <carpeta>
No edites exercise-bank.js a mano: vuelve a ejecutar este script.
Los ejercicios que ya usa el catálogo (exercise-images.js) reutilizan su foto de img/ex/ (no se duplican).
"""
import json
import os
import re
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATS = {'strength', 'powerlifting', 'olympic weightlifting', 'cardio', 'plyometrics', 'strongman'}
EQUIP = {'barbell': 'Barra', 'dumbbell': 'Mancuernas', 'body only': 'Peso corporal', 'cable': 'Polea',
         'machine': 'Máquina', 'kettlebells': 'Kettlebell', 'bands': 'Banda', 'e-z curl bar': 'Barra Z', None: ''}
MUSCLE = {'chest': 'Pecho', 'lats': 'Espalda', 'middle back': 'Espalda', 'lower back': 'Espalda', 'traps': 'Espalda',
          'shoulders': 'Hombros', 'biceps': 'Bíceps', 'triceps': 'Tríceps', 'quadriceps': 'Piernas',
          'hamstrings': 'Piernas', 'adductors': 'Piernas', 'abductors': 'Glúteos', 'glutes': 'Glúteos',
          'calves': 'Piernas', 'abdominals': 'Core', 'forearms': 'Otro', 'neck': 'Otro'}
WIDTH, QUALITY = 300, 50


def slug(fid):
    return re.sub(r'[^a-z0-9]+', '-', fid.lower()).strip('-')


def catalog_sources():
    src = open(os.path.join(ROOT, 'exercise-images.js'), encoding='utf-8').read()
    return {fid: cid for cid, fid in re.findall(r"'([a-z0-9-]+)': '([^']+)'", src)}


def convert(src, dst):
    im = Image.open(src).convert('RGB')
    h = round(im.size[1] * WIDTH / im.size[0])
    im.resize((WIDTH, h), Image.LANCZOS).save(dst, 'WEBP', quality=QUALITY, method=6)


def main(folder):
    data = json.load(open(os.path.join(folder, 'exercises.json'), encoding='utf-8'))
    used = catalog_sources()
    out_dir = os.path.join(ROOT, 'img', 'bank')
    os.makedirs(out_dir, exist_ok=True)
    rows = []
    for x in sorted(data, key=lambda e: e['name'].lower()):
        wanted = x['category'] in CATS and len(x['images']) >= 2 and (x['equipment'] in EQUIP or x['category'] == 'strongman')
        if not wanted and x['id'] not in used:
            continue
        s = slug(x['id'])
        if x['id'] in used:
            file = 'ex/' + used[x['id']]
        else:
            file = 'bank/' + s
            for i in (0, 1):
                dst = os.path.join(out_dir, f'{s}-{i}.webp')
                if not os.path.exists(dst):
                    convert(os.path.join(folder, 'exercises', x['images'][i]), dst)
        muscle = MUSCLE.get((x['primaryMuscles'] or ['?'])[0], 'Otro')
        if x['category'] == 'cardio':
            muscle = 'Cardio'
        rows.append([s, x['name'], EQUIP.get(x['equipment'], ''), muscle, file])
    body = ',\n'.join('    ' + json.dumps(r, ensure_ascii=False) for r in rows)
    js = f"""/* Tracking · banco de fotos de ejercicios: {len(rows)} ejercicios de free-exercise-db (dominio público, «Unlicense»).
   ARCHIVO GENERADO con tools/build-exercise-bank.py: no lo edites a mano.
   Cada fila: [id, nombre en inglés, material, grupo muscular, archivo] → fotos img/<archivo>-0.webp y -1.webp. */
(function (root, factory) {{
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExerciseBank = api;
}})(typeof self !== 'undefined' ? self : globalThis, function () {{
  'use strict';
  const rows = [
{body}
  ];
  const items = rows.map(([id, name, equipment, muscle, file]) => ({{ id, name, equipment, muscle, file }}));
  const byId = new Map(items.map(it => [it.id, it]));
  const get = id => {{ const it = byId.get(id); return it ? [`img/${{it.file}}-0.webp`, `img/${{it.file}}-1.webp`] : null; }};
  const files = () => items.filter(it => it.file.startsWith('bank/')).flatMap(it => get(it.id));
  return {{ items, byId, get, files }};
}});
"""
    open(os.path.join(ROOT, 'exercise-bank.js'), 'w', encoding='utf-8').write(js)
    print(f'{len(rows)} ejercicios en el banco')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
