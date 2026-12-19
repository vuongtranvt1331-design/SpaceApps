"""Refresh checked-in local web fonts, Phosphor subset and Tailwind v3 output.
Run npm ci and python -m pip install fonttools brotli before regenerating.
"""
import re
from pathlib import Path
import subprocess
from shutil import copyfile
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
fonts = root / 'assets/fonts'
fonts.mkdir(exist_ok=True)
modules = root / 'node_modules'
jakarta = modules / '@fontsource-variable/plus-jakarta-sans'
phosphor = modules / '@phosphor-icons/web'
copyfile(jakarta / 'LICENSE', fonts / 'Plus-Jakarta-Sans-LICENSE.txt')
copyfile(phosphor / 'LICENSE', fonts / 'Phosphor-LICENSE.txt')
rules = []
for face in (jakarta / 'index.css').read_text(encoding='utf8').split('}'):
    if 'cyrillic' in face or '@font-face' not in face:
        continue
    name = re.search(r'files/([-\w.]+\.woff2)', face).group(1)
    copyfile(jakarta / 'files' / name, fonts / name)
    rules.append(face.strip().replace('./files/', '../assets/fonts/').replace('Sans Variable','Sans') + '}')

sources = [root/'index.html', *(root/'js').rglob('*.js')]
icons = set(re.findall(r'\bph-[a-z-]+\b', '\n'.join(p.read_text(encoding='utf8') for p in sources)))
icons.difference_update({'ph-bold', 'ph-fill'})
for style in ('bold','fill'):
    name = 'Phosphor-' + style.title()
    folder = phosphor / 'src' / style
    source = (folder / 'style.css').read_text(encoding='utf8')
    selectors = re.findall(r'(\.ph-\w+\.(ph-[a-z-]+):before\s*\{\s*content:\s*"\\([0-9a-f]+)";\s*\})', source)
    chosen = {icon:(css,int(code,16)) for css, icon, code in selectors if icon in icons}
    if icons - chosen.keys():
        raise ValueError(icons - chosen.keys())
    font = TTFont(folder / (name + '.ttf'), recalcTimestamp=False)
    sub = subset.Subsetter()
    sub.populate(unicodes=[point for css,point in chosen.values()])
    sub.subset(font)
    font.flavor = 'woff2'
    font.save(fonts / (name+'.woff2'))
    rules.extend([f'@font-face{{font-family:{name};src:url("../assets/fonts/{name}.woff2") format("woff2");font-display:block}}',
        f'.ph-{style}{{font-family:{name}!important;font-style:normal;font-weight:400;line-height:1;display:inline-block;text-transform:none;letter-spacing:normal;-webkit-font-smoothing:antialiased}}'])
    rules.extend(rule for rule,point in chosen.values())
(root/'css/fonts.css').write_text('\n'.join(rules)+'\n',encoding='utf8')
for destination,scope in [('css/utilities.css','./index.html,./js/**/*.js'),
                          ('apps/poker/css/utilities.css','./apps/poker/index.html,./apps/poker/js/**/*.js'),
                          ('apps/sky-dominators/css/utilities.css','./apps/sky-dominators/index.html,./apps/sky-dominators/js/**/*.js')]:
    subprocess.run(['node','node_modules/tailwindcss/lib/cli.js','-i','tools/tailwind.css',
        '--content',scope,'--minify','-o',destination],cwd=root,check=True)
