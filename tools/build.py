"""无第三方依赖的发布构建：单一 JS 入口、单一 CSS、内容版本号。"""
from pathlib import Path
import hashlib
import json
import re

root = Path(__file__).resolve().parents[1]
author_header = (root / 'AUTHOR_HEADER.txt').read_text().strip()

def read_source(path):
    source = path.read_text()
    if not source.startswith(author_header + '\n'):
        raise ValueError(f'{path.relative_to(root)} 缺少指定作者署名，请保留 AUTHOR_HEADER.txt 的完整头注释')
    return source[len(author_header):].lstrip('\n')

# 一份原生界面名单 + 一份 CSS 模板，同时维护插件与独立主题。
# 外壳与控件分开：顶栏/输入栏只接入配色，不改变原有背景布局。
native_panels = [
    '#top-settings-holder > .drawer > .drawer-content:not(#fq-reader-panel)',
    '#left-nav-panel', '#right-nav-panel', '#rm_api_block', '#AdvancedFormatting',
    '#WorldInfo', '#user-settings-block', '#Backgrounds', '#rm_extensions_block',
    '#PersonaManagement', '#completion_prompt_manager_popup', '#floatingPrompt',
    '#cfgConfig', '#logprobsViewer', '.dialogue_popup:not(.transparent_dialogue_popup)',
    '.popup:not(.transparent_dialogue_popup)', '#options', '#extensionsMenu',
    '#select_chat_popup', '#character_popup', '#dialogue_popup:not(.transparent_dialogue_popup)', '#dialogue_del_mes',
    '#character_context_menu', '#world_popup', '#export_format_popup',
]
native_controls = native_panels + ['#form_sheld', '#preloader', '.extensions_info', '#fq-extension-switch', '.select2-container--open']
native_colors = read_source(root / 'src/native-colors.css')
# 顶栏只继承色板，不将原生控件外观规则扩散到阅读器自己的设置面板。
for placeholder, selectors in [('.fq-native-palette', native_controls + ['#top-settings-holder', 'dialog:not(.transparent_dialogue_popup)']), ('.fq-native-ui', native_controls), ('.fq-native-surface', native_panels)]:
    native_colors = native_colors.replace(placeholder, ':is(' + ', '.join(selectors) + '):not(#chat .mes_text *)')
standalone_path = root / 'standalone.css'
standalone = standalone_path.read_text()
start_marker, end_marker = '/* BEGIN GENERATED NATIVE COLORS */', '/* END GENERATED NATIVE COLORS */'
if standalone.count(start_marker) != 1 or standalone.count(end_marker) != 1:
    raise ValueError('standalone.css 缺少唯一原生配色生成区')
a = standalone.index(start_marker) + len(start_marker)
b = standalone.index(end_marker, a)
standalone = standalone[:a] + '\n' + native_colors.rstrip() + '\n' + standalone[b:]
if standalone_path.read_text() != standalone:
    standalone_path.write_text(standalone)

modules = ['perf.js', 'config.js', 'assets.js', 'ui.js', 'listen.js', 'top-icons.js', 'ambient.js', 'interactions.js', 'fonts.js', 'customization.js', 'cinema-strip.js', 'share-settings.js', 'share-privacy.js', 'share-stationery.js', 'stats-card.js', 'radar-timeline.js', 'ergonomics.js', 'comment-api.js', 'para-comments.js', 'notebook.js', 'dialogue-tint.js', 'reading-modes.js', 'editorial-common.js', 'command-palette.js', 'backup-reminder.js', 'screen-awake.js', 'data-manager.js', 'daily-excerpt.js', 'bookshelf.js', 'cross-search.js', 'year-report.js', 'lore-popover.js', 'text-replacer.js', 'volume-frontispiece.js', 'editorial.js', 'enhancements.js', 'mood-ribbon.js', 'recap-card.js', 'share.js', 'share-editor.js', 'annotations.js', 'sound.js', 'pager.js', 'epub-cover.js', 'ebook.js', 'styles.js', 'theme.js', 'native-ui.js', 'comment-hook.js', 'app.js', 'lifecycle.js']
manifest = json.loads((root / 'manifest.json').read_text())
package = json.loads((root / 'package.json').read_text())
if manifest['version'] != package['version']:
    raise ValueError('package.json 与 manifest.json 的版本必须一致')
theme_path = root / 'themes' / 'Selene-reader.json'
theme = json.loads(theme_path.read_text())
theme['name'] = 'Selene「书籍阅读」'
theme['custom_css'] = (root / 'standalone.css').read_text()
theme['reader_version'] = manifest['version']
theme_text = json.dumps(theme, ensure_ascii=False, indent=2) + '\n'
if theme_path.read_text() != theme_text:
    theme_path.write_text(theme_text)
sources = {name: read_source(root / 'src' / name) for name in modules}
css = read_source(root / 'standalone.css')
css = re.sub(r'body :is\(#bg1, #bg_custom\)\s*\{[^}]*\}', '', css)
css = css.replace(':root', ':root[data-fq-enabled]')
# 只给 body 类型选择器加开关；不能改写 --reasoning-body-color 等属性名。
css = re.sub(r'(?<![\w#.-])body(?=[\s.#:\[>{+~,)])', 'body[data-fq-enabled]', css)
style = css + '\n' + re.sub(r'^@import[^\n]*\n', '', read_source(root / 'src/reader.css'))
# 隔离运行时变量与原生可导入的独立美化（含旧版已导入的主题）。
# 保持 standalone.css 和主题 JSON 的自定义属性接口，不让原生主题与插件互相覆盖。
style = style.replace('--fq-', '--fqr-')
sources = {name: source.replace('--fq-', '--fqr-') for name, source in sources.items()}
version = hashlib.sha256((author_header + manifest['version'] + style + ''.join(sources.values())).encode())
for asset in sorted([*(root / 'assets').glob('*.jpg'), *(root / 'assets').glob('*.png'), *(root / 'assets').glob('*.webp'), *(root / 'themes').glob('*.json')]):
    version.update(asset.read_bytes())
build_id = manifest['version'] + '-' + version.hexdigest()[:12]
chunks = []
for name, source in sources.items():
    source = re.sub(r'^import .+?;\s*$', '', source, flags=re.MULTILINE)
    if name != 'lifecycle.js':
        source = re.sub(r'^export ', '', source, flags=re.MULTILINE)
    source = source.replace('__FQ_BUILD_VERSION__', build_id)
    source = source.replace('__FQ_RELEASE_VERSION__', manifest['version'])
    source = source.replace("new URL('reader.css', import.meta.url)", f"new URL('style.css?v={build_id}', import.meta.url)")
    source = source.replace("${thumb ? '-thumb' : ''}.${extension}`", f"${{thumb ? '-thumb' : ''}}.${{extension}}?v={build_id}`")
    source = source.replace("assets/${name}.png`", f"assets/${{name}}.png?v={build_id}`")
    chunks.append(f'// Source: src/{name}\n{source.strip()}\n')
(root / 'index.js').write_text(author_header + '\n\n// Generated by python3 tools/build.py.\n// Build: ' + build_id + '\n\n' + '\n'.join(chunks))
(root / 'style.css').write_text(author_header + '\n\n/* Generated by python3 tools/build.py. Build: ' + build_id + ' */\n' + style)
print(f"Built {manifest['version']} ({build_id})")
