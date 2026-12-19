"""Pack trusted local media from a SPACE-APP source into a single student JSON."""
import argparse
import base64
import json
from pathlib import Path

LIMIT = 96 * 1024 * 1024
TYPES = {'.mp3':'audio/mpeg', '.wav':'audio/wav', '.m4a':'audio/mp4', '.ogg':'audio/ogg',
         '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.webp':'image/webp'}

def pack(source, target):
    root = source.resolve().parent
    if source.resolve() == target.resolve() or not target.name.endswith('.test.json'):
        raise ValueError('Use a different output path ending in .test.json')
    if source.stat().st_size > LIMIT:
        raise ValueError('Source exceeds 96 MiB')
    data = json.loads(source.read_text(encoding='utf-8-sig'))
    if data.get('format') != 'space-test-v1':
        raise ValueError('Expected space-test-v1')
    remaining = LIMIT
    def embed(obj, field):
        nonlocal remaining
        item = obj.get(field)
        if not isinstance(item, dict) or 'file' not in item:
            return
        ref = Path(item['file'])
        if ref.anchor or '..' in ref.parts:
            raise ValueError('Only relative media in the source folder is allowed')
        path = (root / ref).resolve(strict=True)
        mime = TYPES.get(path.suffix.lower(),'')
        if root not in path.parents or not path.is_file() or not mime.startswith(field+'/'):
            raise ValueError('Invalid media file: '+str(ref))
        remaining -= ((path.stat().st_size + 2)//3)*4
        if remaining < 0:
            raise ValueError('Media too large. Compress audio or images before packing.')
        obj[field] = {'mime':mime,'base64':base64.b64encode(path.read_bytes()).decode('ascii')}
    for part in data['sections']:
        embed(part, 'audio')
        for group in part['groups']:
            embed(group, 'image')
    raw = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',',':')).encode('utf8')
    if len(raw) > LIMIT:
        raise ValueError('Output exceeds 96 MiB')
    target.write_bytes(raw)
    print(target, len(raw), 'bytes')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    pack(args.source, args.output)
