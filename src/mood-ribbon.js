/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

/**
 * Fanqie Reader v2.3 补丁模块：「情绪色带」进度条
 * - 按章节标签或正文关键词为每章识别情绪色调：
 *   sweet（甜/日常 暖杏）、angst（虐/刀子 雾蓝）、hype（高燃/反转 朱红）、mystery（悬疑/暗涌 暗紫）、neutral（平叙 中性灰）
 * - 在底部渲染一条极淡、可点击跳转的情绪色带，二刷直达高能章
 */

export const MOOD_PALETTE = {
    sweet: {
        label: '甜 / 日常',
        color: '#e6b48a',
        keywords: ['温柔', '笑了', '吻', '拥抱', '脸红', '撒娇', '牵手', '发甜', '暖', '心动', '甜'],
    },
    angst: {
        label: '虐 / 刀子',
        color: '#7c9cb8',
        keywords: ['眼泪', '哭', '心痛', '告别', '失落', '哽咽', '寂寞', '伤', '冷雨', '刀', '虐'],
    },
    hype: {
        label: '高燃 / 反转',
        color: '#cf6a5a',
        keywords: ['拔剑', '轰然', '猛地', '真相', '反转', '血', '怒', '决战', '破局', '震撼', '高燃'],
    },
    mystery: {
        label: '悬疑 / 暗涌',
        color: '#8e7cab',
        keywords: ['阴影', '秘密', '诡异', '低语', '伏笔', '失踪', '试探', '暗处', '线索', '悬疑'],
    },
    neutral: {
        label: '平叙',
        color: 'rgba(148, 152, 160, 0.36)',
        keywords: [],
    },
};

/**
 * 为单个章节判定主情绪
 * @param {string} text
 * @param {string} [tag='']
 * @returns {'sweet' | 'angst' | 'hype' | 'mystery' | 'neutral'}
 */
export function classifyChapterMood(text = '', tag = '') {
    const tagStr = String(tag || '');
    for (const [mood, meta] of Object.entries(MOOD_PALETTE)) {
        if (mood === 'neutral') continue;
        if (meta.keywords.some((kw) => tagStr.includes(kw))) return mood;
    }

    const body = String(text || '').slice(0, 1600);
    let bestMood = 'neutral';
    let bestScore = 0;

    for (const [mood, meta] of Object.entries(MOOD_PALETTE)) {
        if (mood === 'neutral') continue;
        let score = 0;
        for (const kw of meta.keywords) {
            if (body.includes(kw)) score += 1;
        }
        if (score > bestScore) {
            bestScore = score;
            bestMood = mood;
        }
    }

    return bestScore >= 2 ? bestMood : 'neutral';
}

/**
 * 每条消息的情绪识别缓存：正文与卷标/标题不变时直接复用，仅对新增或变化的消息重新识别。
 * 结果只取决于输入文本，聊天切换时清空即可隔离，不会串用。
 */
export function createMoodCache() {
    let entries = [], misses = 0;
    return {
        classify(id, text, label) {
            const entry = entries[id];
            if (entry && entry.text === text && entry.label === label) return entry.mood;
            misses++;
            const mood = classifyChapterMood(text, label);
            entries[id] = { text, label, mood };
            return mood;
        },
        trim(length) { if (entries.length > length) entries.length = length; },
        clear() { entries = []; },
        get size() { return entries.reduce(count => count + 1, 0); },
        get misses() { return misses; },
    };
}

/**
 * 为整本聊天生成情绪色带数据
 * @param {Array<{ mes?: string, is_system?: boolean }>} chat
 * @param {Record<string | number, { title?: string, tag?: string }>} [titles={}]
 * @param {ReturnType<typeof createMoodCache>} [cache]
 */
export function analyzeBookMoodRibbon(chat = [], titles = {}, cache = null) {
    const segments = [];
    for (let id = 0; id < chat.length; id++) {
        const item = chat[id];
        if (!item || item.is_system) continue;
        const meta = titles?.[id] || titles?.[String(id)] || {};
        const text = item.mes || '', label = meta.tag || meta.title || '';
        const mood = cache ? cache.classify(id, text, label) : classifyChapterMood(text, label);
        segments.push({
            id,
            title: (meta.title || '').trim() || `第 ${id + 1} 章`,
            mood,
            moodLabel: MOOD_PALETTE[mood].label,
            color: MOOD_PALETTE[mood].color,
        });
    }
    cache?.trim(chat.length);
    return segments;
}

// 仅在目录打开时渲染；长聊天分组，限制节点数，避免手机窗口被撑宽。
// 分组结果与当前章节都未变化时保留已有节点，只更新跳转回调。
export function mountMoodRibbon(hostEl, { chat = [], titles = {}, currentId = -1, onJump = null, cache = null } = {}) {
    hostEl.fqMoodJump = onJump;
    const segments = analyzeBookMoodRibbon(chat, titles, cache);
    if (!segments.length) { hostEl.replaceChildren(); hostEl.fqMoodSignature = ''; return; }
    const step = Math.max(1, Math.ceil(segments.length / 120));
    const cells = [];
    for (let i = 0; i < segments.length; i += step) {
        const group = segments.slice(i, i + step);
        cells.push({ seg: group[0], count: group.length, current: group.some(item => item.id === currentId) });
    }
    const signature = cells.map(({ seg, count, current }) => `${seg.id}\u0001${seg.mood}\u0001${seg.title}\u0001${count}\u0001${current ? 1 : 0}`).join('\u0002');
    if (signature === hostEl.fqMoodSignature && hostEl.firstElementChild) return;
    hostEl.fqMoodSignature = signature;
    const bar = document.createElement('div');
    bar.className = 'fq-mood-ribbon';
    bar.setAttribute('role', 'navigation');
    bar.setAttribute('aria-label', '剧情情绪色带，按关键词粗略分类');
    for (const { seg, count, current } of cells) {
        const cell = document.createElement('button');
        cell.type = 'button'; cell.className = 'fq-mood-seg';
        cell.dataset.moodId = String(seg.id);
        cell.style.setProperty('--fq-mood-color', seg.color);
        cell.title = `${seg.title} · ${seg.moodLabel}${count > 1 ? `（含后续 ${count - 1} 章）` : ''}`;
        cell.setAttribute('aria-label', cell.title);
        if (current) cell.setAttribute('aria-current', 'true');
        bar.append(cell);
    }
    bar.addEventListener('click', event => {
        const id = event.target.closest?.('[data-mood-id]')?.dataset.moodId;
        if (id != null) hostEl.fqMoodJump?.(Number(id));
    });
    hostEl.replaceChildren(bar);
}
