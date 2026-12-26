"""Build static cache metadata; no network, database, or user-storage access."""
import argparse
from pathlib import Path
from urllib.parse import urlsplit, unquote
from datetime import datetime, timezone, timedelta
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
SAIGON_TZ = timezone(timedelta(hours=7))
VERSION = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
# Reuse the same approved Hub logo bytes across game loading screens. They are
# cached on first view, not downloaded as part of the installation precache.
SHARED_LOGOS = ['./apps/arcade/assets/logo/' + name + '_logo.webp' for name in
                ('sky_dominators', 'word_battles', 'wild_west_poker')] + ['./apps/arcade/assets/logo/dictation_practice.webp',
                 './apps/arcade/assets/logo/space_dominator_super_update.webp', './apps/arcade/assets/logo/152-studio.png',
                 './apps/arcade/assets/logo/grammar_space.webp']


def write_if_changed(path, text):
    if not path.exists() or path.read_text(encoding='utf-8') != text:
        path.write_text(text, encoding='utf-8')


def format_saigon_display(iso_str):
    dt = datetime.fromisoformat(iso_str).astimezone(SAIGON_TZ)
    return dt.strftime('%d/%m/%Y %H:%M')


def load_lexical_release(now_dt, update_lexical=False, lexical_version=None):
    path = ROOT / 'lexical-release.json'
    if path.exists():
        data = json.loads(path.read_text(encoding='utf-8'))
    else:
        data = {'name': 'LexicalSpace', 'version': '0.0.1', 'date': now_dt.date().isoformat(),
                'updatedAt': now_dt.isoformat(timespec='seconds')}
    if lexical_version:
        data['version'] = lexical_version
    if update_lexical or lexical_version or not path.exists():
        data['date'] = now_dt.date().isoformat()
        data['updatedAt'] = now_dt.isoformat(timespec='seconds')
        write_if_changed(path, json.dumps(data, indent=2) + '\n')
    return data


def build(update_lexical=False, lexical_version=None, keep_hub_time=False):
    now_dt = datetime.now(SAIGON_TZ).replace(second=0, microsecond=0)
    release_path = ROOT / 'suite/release.json'
    prev_release = json.loads(release_path.read_text(encoding='utf-8')) if release_path.exists() else {}
    if keep_hub_time and prev_release.get('updatedAt'):
        hub_updated_at = prev_release['updatedAt']
        hub_day = prev_release.get('date') or datetime.fromisoformat(hub_updated_at).astimezone(SAIGON_TZ).date().isoformat()
    else:
        hub_updated_at = now_dt.isoformat(timespec='seconds')
        hub_day = now_dt.date().isoformat()
    hub_display = format_saigon_display(hub_updated_at)

    lexical_release = load_lexical_release(now_dt, update_lexical=update_lexical, lexical_version=lexical_version)
    lexical_ver = lexical_release['version']
    lexical_updated_at = lexical_release['updatedAt']
    lexical_day = lexical_release.get('date') or datetime.fromisoformat(lexical_updated_at).astimezone(SAIGON_TZ).date().isoformat()
    lexical_display = format_saigon_display(lexical_updated_at)
    versioned = [*list((ROOT / 'suite').rglob('*.js')), *list((ROOT / 'suite').rglob('*.css'))]
    versioned += [ROOT / name for name in (
        'js/features/loading.js', 'js/features/appearance.js', 'js/features/interface-language.js', 'css/main.css', 'css/fonts.css', 'css/utilities.css', 'apps/poker/css/utilities.css', 'apps/sky-dominators/css/utilities.css', 'css/recall-ui.css', 'css/lexical-layout.css', 'css/theme.css', 'css/entry-ui.css', 'js/core/offline.js', 'apps/grammar/js/app.js', 'apps/grammar/css/style.css',
        'apps/vocabulary-test/js/test-tools.js', 'apps/vocabulary-test/js/test-records.js', 'apps/vocabulary-test/js/result-sync.js', 'apps/vocabulary-test/js/exam.js', 'apps/vocabulary-test/css/exam.css',
        'apps/vocabulary-test/js/homework.js', 'apps/vocabulary-test/css/homework.css', 'teacher/listening.js',
        'apps/family/family.css', 'apps/family/family.js', 'apps/family/timeline.css', 'apps/family/progress.css',
        'apps/tools/tools.css', 'apps/tools/picker.js', 'apps/tools/stage.js', 'apps/tools/tools.js',
        'apps/tools/revolver.js', 'apps/tools/race.js', 'apps/tools/effects.js',
        'apps/quick-ears/practice.css', 'apps/quick-ears/i18n.js', 'apps/quick-ears/history.js', 'apps/quick-ears/practice.js', 'apps/arcade/js/arcade-2.js', 'apps/arcade/js/space-chase.js', 'apps/arcade/css/arcade-1.css', 'apps/arcade/css/action-frames.css',
        'apps/space-dominators/studio-intro.css', 'apps/space-dominators/station.css', 'apps/space-dominators/station.js', 'apps/space-dominators/flight-ranks.js',
        'apps/space-dominators/art.js', 'apps/space-dominators/inspecting-dock.js', 'apps/space-dominators/capital-art.js', 'apps/space-dominators/background.js', 'apps/space-dominators/game.js', 'apps/space-dominators/coop-room.js',
        'apps/space-dominators/coop-lobby.js', 'apps/space-dominators/boss-campaign.js',
        'apps/space-dominators/boss-encounters.js', 'apps/space-dominators/asteroid-belt.js', 'apps/space-dominators/boss-six-preview.js',
        'apps/space-dominators/dreadnought-config.js', 'apps/space-dominators/dreadnought.js', 'apps/space-dominators/dreadnought-formations.js', 'apps/space-dominators/dreadnought-ending.js',
        'apps/space-dominators/dock-nine-story.js', 'apps/space-dominators/campaign-entry.js', 'apps/space-dominators/fleet-study.js', 'apps/space-dominators/sfx-config.js', 'apps/space-dominators/fleet-arrival.js', 'apps/space-dominators/boss-practice.js', 'apps/space-dominators/sound.js',
        'apps/poker/js/poker-1.js', 'apps/poker/css/poker-1.css',
        'apps/quick-drawn/css/duel.css', 'apps/quick-drawn/js/chess.js', 'apps/quick-drawn/js/duel.js',
        'apps/quick-drawn/js/ui-sprites.js', 'apps/quick-drawn/js/connection-recovery.js',
        'apps/sky-dominators/css/game.css', 'apps/sky-dominators/js/ui/events.js',
        'apps/sky-dominators/js/ui/progress.js', 'apps/sky-dominators/css/progress.css',
        'apps/sky-dominators/js/systems/input.js', 'apps/sky-dominators/js/ui/hangar.js', 'apps/sky-dominators/js/ui/hud.js',
        'apps/sky-dominators/js/ui/navigation.js', 'apps/sky-dominators/js/systems/progress/client.js')]
    stamps = {p.resolve(): hashlib.sha256(p.read_bytes()).hexdigest()[:10] for p in versioned}
    for page in ROOT.rglob('*.html'):
        # Only the root tools/ directory is for development. apps/tools/ ships with the suite.
        parts = page.relative_to(ROOT).parts
        if parts[0] == 'tools' or any(part in {'node_modules', '.git', 'tests'} for part in parts):
            continue
        text = page.read_text(encoding='utf-8-sig')

        def stamp(match):
            raw = match.group('url')
            url = urlsplit(raw)
            if url.scheme or raw.startswith('//'):
                return match[0]
            target = (page.parent / unquote(url.path)).resolve()
            if target not in stamps:
                return match[0]
            value = url.path + '?v=' + VERSION + '-' + stamps[target]
            if url.fragment:
                value += '#' + url.fragment
            return match.group('attribute') + '=' + match.group('quote') + value + match.group('quote')

        updated = re.sub(r'''(?P<attribute>\b(?:src|href))=(?P<quote>["'])(?P<url>[^"']+)(?P=quote)''', stamp, text)
        # Stamp the installed shell itself so offline clients see their actual build.
        if page == ROOT / 'apps/arcade/index.html':
            for tag, value in [
                (r'<span data-hub-version>[^<]*</span>', f'<span data-hub-version>v{VERSION}</span>'),
                (r'<time data-hub-date datetime="[^"]+">[^<]*</time>',
                 f'<time data-hub-date datetime="{hub_updated_at}">{hub_display}</time>'),
            ]:
                updated, count = re.subn(tag, value, updated)
                if count != 1:
                    raise ValueError('Expected a single version and date in SPACE-APP settings')
        # LexicalSpace carries its own independent version and timestamp from lexical-release.json.
        if page == ROOT / 'index.html':
            for tag, value in [
                (r'<span data-lexical-version>[^<]*</span>', f'<span data-lexical-version>v{lexical_ver}</span>'),
                (r'<span class="drawer-build-ref" data-lexical-build-ref>[^<]*</span>',
                 f'<span class="drawer-build-ref" data-lexical-build-ref>LexicalSpace-v{lexical_ver}</span>'),
                (r'<time data-lexical-date datetime="[^"]+">[^<]*</time>',
                 f'<time data-lexical-date datetime="{lexical_updated_at}">{lexical_display}</time>'),
            ]:
                updated, count = re.subn(tag, value, updated)
                if count < 1:
                    raise ValueError('Expected LexicalSpace version and date markers in index.html')
        if updated != text:
            write_if_changed(page, updated)

    # Icon-only controls must be visible on the first offline game launch.
    # Cache the navigation and learning shell. Game art, sound, teacher libraries
    # and optional banks use the worker's existing on-demand cache.
    core = ['./', './apps/arcade/assets/audio/game-open.mp3', './apps/arcade/assets/audio/menu-exit.mp3',
            './apps/arcade/assets/ui_spritesheet.png', './apps/arcade/assets/system-controls.png',
            './apps/arcade/assets/action-buttons.png', './apps/grammar/assets/matcha-logo.png',
            './apps/tools/assets/west.webp', './apps/tools/assets/western.wav',
            './apps/arcade/assets/logo/lexicalspace.webp', './apps/arcade/assets/logo/companion.webp',
            './apps/arcade/assets/logo/vocabulary_test.webp', './apps/arcade/assets/logo/tools.webp',
            './apps/arcade/assets/logo/family.webp']
    on_demand = ('apps/quick-drawn/', 'apps/poker/', 'apps/sky-dominators/', 'apps/space-dominators/',
                 'apps/quick-ears/', 'apps/vocabulary-test/assets/', 'teacher/', 'docs/', 'tools/')
    excluded = {'tests', '.git', 'node_modules', 'firestore', '__pycache__'}
    for path in sorted(ROOT.rglob('*')):
        if not path.is_file():
            continue
        relative = path.relative_to(ROOT).as_posix()
        if relative.startswith(on_demand):
            continue
        # Older releases can still request these SVGs. Only precache the current artwork.
        if relative.startswith('apps/arcade/assets/logo/') and path.name in {
            'lexicalspace.svg', 'companion.svg', 'tools.svg', 'family.svg'
        }:
            continue
        if any(part in excluded for part in Path(relative).parts):
            continue
        if relative in {'service-worker.js', 'suite/release.json', 'lexical-release.json', 'docs/suite-baseline.json', 'PROJECT-CONTEXT.json'} or relative.endswith('/service-worker.js'):
            continue
        # Sentence data is fetched only when the student opens that lesson.
        if relative.startswith('apps/quick-ears/lesson-packs/') and path.name != 'available.json':
            continue
        if path.suffix.lower() in {'.js', '.css', '.html', '.json', '.webmanifest', '.svg'} or relative.startswith(('assets/icons/', 'suite/wave/')) or (relative.startswith('assets/fonts/') and relative.endswith('.woff2')) or relative == 'apps/space-dominators/assets/fonts/PressStart2P-Regular.ttf':
            if path.name.startswith(('test_', 'boss-test')) or path.stat().st_size > 1600000 or path.name in {'package-lock.json', 'package.json'}:
                continue
            core.append('./' + relative)

    worker = (ROOT / 'tools/service-worker.template.js').read_text(encoding='utf-8')
    fingerprints = [name + '\0' + hashlib.sha256((ROOT / name.removeprefix('./')).read_bytes()).hexdigest() for name in [*core, *SHARED_LOGOS] if name != './']
    digest = hashlib.sha256((worker + '\n' + '\n'.join(fingerprints)).encode()).hexdigest()[:14]
    write_if_changed(ROOT / 'service-worker.js', worker.replace('__VERSION__', VERSION + '-' + digest).replace('__CORE__', json.dumps(core)).replace('__SHARED_LOGOS__', json.dumps(SHARED_LOGOS)))
    release = {'name': 'SpaceApps', 'version': VERSION, 'date': hub_day, 'updatedAt': hub_updated_at,
               'lexicalVersion': lexical_ver, 'lexicalDate': lexical_day, 'lexicalUpdatedAt': lexical_updated_at,
               'root': 'SpaceApps',
               'modules': ['lexical', 'grammar', 'arcade', 'quick-drawn', 'sky-dominators', 'space-dominators', 'poker', 'vocabulary-test', 'companion', 'quick-ears', 'tools', 'family'],
               'cacheVersion': digest}
    write_if_changed(release_path, json.dumps(release, indent=2))
    print(json.dumps({'version': VERSION, 'updatedAt': hub_updated_at,
                      'lexicalVersion': lexical_ver, 'lexicalUpdatedAt': lexical_updated_at,
                      'cache': digest, 'coreFiles': len(core),
                      'coreMB': round(sum((ROOT / n.removeprefix('./')).stat().st_size for n in core if n != './') / 1048576, 2)}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--update-lexical', action='store_true', help='Refresh lexical-release.json timestamp to now')
    parser.add_argument('--lexical-version', default=None, help='Set LexicalSpace version in lexical-release.json')
    parser.add_argument('--keep-hub-time', action='store_true', help='Keep existing SPACE-APP date/updatedAt unchanged')
    args = parser.parse_args()
    build(update_lexical=args.update_lexical, lexical_version=args.lexical_version, keep_hub_time=args.keep_hub_time)
