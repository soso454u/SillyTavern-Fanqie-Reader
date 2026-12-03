/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 隐私转换只接受导出副本；每个 token 保留原始区间，划线随替换后的排版移动。
export function sharePeople(context, messages = []) {
  const people = [], add = (id, name, role = 'char') => {
    if (!name || people.some(p => p.id === id)) return;
    people.push({ id, anonIndex: people.length, original: String(name), aliases: '', custom: '', mode: 'original', role, color: '#7c8273', hiddenWord: '某位人物' });
  };
  add('user', context.name1 || context.chat?.find(m => m.is_user)?.name, 'user');
  const group = context.groups?.find(g => String(g.id) === String(context.groupId));
  for (const [i, c] of (context.characters ?? []).entries()) {
    if (i === Number(context.characterId) || group?.members?.includes(c.avatar)) add(`char:${c.avatar ?? i}`, c.name);
  }
  for (const m of context.chat ?? []) if (m.name && !people.some(p => p.original === m.name && p.role === (m.is_user ? 'user' : 'char'))) add(`speaker:${m.name}`, m.name, m.is_user ? 'user' : 'char');
  for (const m of messages) {
    const name = m.getAttribute('ch_name') || m.querySelector('.name_text')?.textContent?.trim();
    if (name && !people.some(p => p.original === name)) add(`speaker:${name}`, name, m.getAttribute('is_user') === 'true' ? 'user' : 'char');
  }
  return people;
}
export function personTerms(person) {
  return [...new Set([person.original, ...String(person.aliases ?? '').split(/[\n/,，、]/)].map(s => String(s ?? '').trim()).filter(Boolean))];
}
export function privateTokens(text, people, enabled, marks = []) {
  const rules = enabled ? people.flatMap((person, index) => person.mode === 'original' ? [] : personTerms(person).map(term => ({ term, person, index }))).sort((a, b) => b.term.length - a.term.length) : [];
  const tokens = [], add = (value, a, b, mask = null) => {
    const mark = marks.find(m => m.start < b && m.end > a);
    if (mask) tokens.push({ value: '', start: a, end: b, mask, mark: mark?.style });
    else for (const char of value) tokens.push({ value: char, start: a, end: b, mark: mark?.style });
  };
  for (let at = 0; at < text.length;) {
    const rule = rules.find(r => text.startsWith(r.term, at));
    if (rule) {
      const { person: p, index, term } = rule, end = at + term.length;
      if (p.mode === 'anonymous') add('', at, end, { index: Number.isSafeInteger(p.anonIndex) ? p.anonIndex : index, color: p.color });
      else add(p.mode === 'hidden' ? p.hiddenWord || '某位人物' : p.custom || `人物${index + 1}`, at, end);
      at = end;
    } else {
      const char = String.fromCodePoint(text.codePointAt(at)); add(char, at, at + char.length); at += char.length;
    }
  }
  return tokens;
}
export function privateHeader(person, people) {
  if (!person || person.mode === 'hidden') return [];
  if (person.mode === 'anonymous') return [{ value: '', mask: { index: Number.isSafeInteger(person.anonIndex) ? person.anonIndex : Math.max(0, people.indexOf(person)), color: person.color } }];
  return privateTokens(person.mode === 'custom' ? person.custom || '人物' : person.original, [], false);
}
export function privacyFindings(tokenGroups, people) {
  const text = tokenGroups.map(tokens => tokens.map(t => t.mask ? '\uFFFC' : t.value).join('')).join('\n');
  return [...new Set(people.flatMap(personTerms).filter(term => text.includes(term)))];
}
