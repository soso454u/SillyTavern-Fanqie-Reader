/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

/**
 * Fanqie Reader v2.2 补丁模块：群像「台词微高亮」
 * - 识别含对话引号的段落（“...” / 「...」 / 『...』 / "..."）
 * - 自动匹配已知角色名或说话动词前的人名，分配低饱和莫兰迪色系侧边细色条
 * - 完全无损：关闭时自动清除 data-fq-dialogue-* 属性，不破坏原文 DOM
 */

const MORANDI_PALETTE = [
    '#c97a63', // 陶土橘
    '#6d90a8', // 雾霾蓝
    '#7c9a7e', // 鼠尾草绿
    '#a37fa6', // 烟熏紫
    '#c49a52', // 麦芽金
    '#b56c7c', // 干枯玫瑰
    '#5e8f8c', // 青瓷绿
    '#8c7b6b', // 拿铁棕
];

const DIALOGUE_QUOTE_RE = /[“「『"][^”」』"]{2,}[”」』"]/;

function hashSpeakerColor(name) {
    let h = 0;
    for (let i = 0; i < name.length; i++) {
        h = (h * 31 + name.charCodeAt(i)) >>> 0;
    }
    return MORANDI_PALETTE[h % MORANDI_PALETTE.length];
}

export function prepareDialogueSpeakers(knownSpeakers = []) {
    return [...new Set(knownSpeakers.filter(Boolean))].sort((a, b) => b.length - a.length);
}

/**
 * 尝试从单个对话段落中识别说话人
 * @param {string} text
 * @param {string[]} knownSpeakers  已知角色名列表（按长度降序优先匹配）
 * @param {boolean} [preSorted=false]
 * @returns {string}
 */
export function detectParagraphSpeaker(text, knownSpeakers = [], preSorted = false) {
    const sorted = preSorted ? knownSpeakers : prepareDialogueSpeakers(knownSpeakers);

    // 1. 优先匹配引号前出现的已知角色名
    const firstQuotePos = text.search(/[“「『"]/);
    const prefix = firstQuotePos > 0 ? text.slice(0, firstQuotePos) : text;
    for (const name of sorted) {
        if (prefix.includes(name)) return name;
    }

    // 2. 再检查全段是否包含已知角色名
    for (const name of sorted) {
        if (text.includes(name)) return name;
    }

    // 3. 兜底：识别常见说话前缀（如 "陆沉低声道：" / "林晚："）
    const colonMatch = text.match(/^([\u4e00-\u9fa5A-Za-z·]{2,8})(?:[：:]|(?:轻声|低声|笑着|冷冷地?|淡淡地?)?(?:说|道|问|回|叹|笑))/);
    if (colonMatch) return colonMatch[1];

    return '对话';
}

/**
 * 对阅读区内的对话段落应用极克制的侧边色条微高亮
 *
 * @param {HTMLElement | null} rootEl          阅读区容器（如 #chat 或单条 .mes）
 * @param {object} [options]
 * @param {boolean} [options.enabled=true]
 * @param {string[]} [options.speakers=[]]     当前群像角色名列表
 * @param {Record<string, string>} [options.customColors={}] 用户自定义角色色映射
 */
export function applyDialogueTint(rootEl, options = {}) {
    if (!rootEl) return;
    const { enabled = true, speakers = [], customColors = {} } = options;

    if (!enabled) { clearDialogueTint(rootEl); return; }

    const sortedSpeakers = options.sortedSpeakers ?? prepareDialogueSpeakers(speakers);
    const selector = rootEl.matches?.('.mes')
        ? ':scope > .mes_block > .mes_text > p:not([class], [id], [style], [role], [onclick])'
        : '.mes_text > p:not([class], [id], [style], [role], [onclick])';
    const paragraphs = rootEl.querySelectorAll(selector);
    paragraphs.forEach((p) => {
        if (p.closest('think, details, .fq-chapter-reviews')) return;
        if (p.querySelector('button:not(.fq-para-bubble),a,input,textarea,iframe,details,canvas,table,pre')) return;
        const text = (p.textContent || '').trim();
        if (!DIALOGUE_QUOTE_RE.test(text)) {
            delete p.dataset.fqDialogueTint; delete p.dataset.fqSpeaker; delete p.dataset.fqDialogueColor; return;
        }

        const speaker = detectParagraphSpeaker(text, sortedSpeakers, true);
        const color = customColors[speaker] || hashSpeakerColor(speaker);
        p.dataset.fqDialogueTint = '1';
        p.dataset.fqSpeaker = speaker;
        p.dataset.fqDialogueColor = color;
    });
}

/**
 * 清除所有台词微高亮标记
 * @param {HTMLElement | null} rootEl
 */
export function clearDialogueTint(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('p[data-fq-dialogue-tint="1"]').forEach((p) => {
        delete p.dataset.fqDialogueTint;
        delete p.dataset.fqSpeaker;
        delete p.dataset.fqDialogueColor;
    });
}
