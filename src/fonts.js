/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 仅提取字体声明，不把远端 CSS 的选择器／样式写入酒馆。
export function parseFontCSS(text, baseURL) {
  const sheet = new CSSStyleSheet(); sheet.replaceSync(text);
  const result = [];
  const visit = rules => {
    for (const rule of rules) {
      if (rule.type !== CSSRule.FONT_FACE_RULE) { if (rule.cssRules) visit(rule.cssRules); continue; }
      const style = rule.style, family = style.getPropertyValue('font-family').trim().replace(/^(['"])(.*)\1$/, '$2');
      const source = style.getPropertyValue('src').replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi, (_, quoted, single, plain) => {
        const url = new URL((quoted ?? single ?? plain).trim(), baseURL);
        if (!['https:', 'http:', 'data:'].includes(url.protocol) || url.username || url.password) throw new Error('字体地址不是有效的 HTTP(S) 链接。');
        return `url(${JSON.stringify(url.href)})`;
      });
      if (!family || !source) continue;
      const descriptors = { display: 'swap' };
      for (const [css, key] of [['font-style','style'], ['font-weight','weight'], ['font-stretch','stretch'], ['unicode-range','unicodeRange'], ['font-feature-settings','featureSettings'], ['font-variation-settings','variationSettings']]) {
        const value = style.getPropertyValue(css); if (value) descriptors[key] = value;
      }
      result.push({ family, source, descriptors });
    }
  };
  visit(sheet.cssRules);
  if (!result.length) throw new Error('CSS 接口中没有可用的 @font-face 声明。');
  return result;
}

export async function loadFontResource(record, signal) {
  if (record.source === 'local') return { family: record.family, faces: [], dispose() {} };
  let definitions, buffer;
  if (record.blob) buffer = await record.blob.arrayBuffer();
  else {
    const url = new URL(record.url);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('请输入有效的 HTTP(S) 字体链接。');
    const response = await fetch(url.href, { signal, credentials: 'omit' });
    if (!response.ok) throw new Error(`字体请求失败（${response.status}）。`);
    const blob = await response.blob();
    if (blob.size > 8 * 1024 * 1024) throw new Error('字体文件不能超过 8 MB。');
    const type = response.headers.get('content-type') ?? '';
    if (/\.css$/i.test(new URL(response.url || url.href).pathname) || /text\/|css|json|html/i.test(type) || /@font-face/i.test(await blob.slice(0, 8192).text())) {
      if (blob.size > 2 * 1024 * 1024) throw new Error('字体 CSS 不能超过 2 MB。');
      definitions = parseFontCSS(await blob.text(), response.url || url.href);
    } else buffer = await blob.arrayBuffer();
  }
  signal?.throwIfAborted();
  const family = `FQReaderFont${crypto.randomUUID().replaceAll('-', '')}`, faces = [];
  const originalFamily = definitions?.[0].family;
  try {
    if (definitions) {
      for (const definition of definitions) if (definition.family === originalFamily) faces.push(new FontFace(family, definition.source, definition.descriptors));
    } else faces.push(await new FontFace(family, buffer, { display: 'swap' }).load());
    signal?.throwIfAborted();
    // 不逐个 load()：保留 unicode-range 的浏览器按字加载机制。
    for (const face of faces) document.fonts.add(face);
    return { family, originalFamily, faces, dispose() { for (const face of faces) document.fonts.delete(face); } };
  } catch (error) { for (const face of faces) document.fonts.delete(face); throw error; }
}
