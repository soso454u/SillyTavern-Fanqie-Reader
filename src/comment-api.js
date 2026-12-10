/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 与缓存记忆采用相同的酒馆原生代理契约，不读取或修改酒馆保存的密钥。
let commentHostModule;
async function commentHost(config = {}) {
  const context = config.getContext?.() ?? globalThis.SillyTavern?.getContext?.() ?? {};
  return { context, core: async () => {
    commentHostModule ??= import('/script.js').catch(error => { commentHostModule = null; throw error; });
    return commentHostModule;
  } };
}
export function normalizeCommentApiUrl(value) {
  let url;
  try { url = new URL(String(value || '').trim()); } catch { throw new Error('请填写有效的自定义 API 地址。'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('API 地址必须是无内嵌账号密码的 HTTP(S) 链接。');
  url.hash = ''; url.search = '';
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/(?:chat\/completions|models)$/i, '') || '/v1';
  return url.href.replace(/\/+$/, '');
}
function commentApiError(message, secrets) {
  let text = String(message || '接口未返回有效响应。');
  for (const key of secrets.filter(Boolean)) text = text.split(key).join('[已隐藏]');
  return new Error(text.replace(/Bearer\s+[^\s"'<>]+/gi, 'Bearer [已隐藏]').slice(0, 240));
}
async function requestCommentApi(config, { kind = 'completion', prompt, signal } = {}) {
  if (signal?.aborted) throw new DOMException('请求已取消', 'AbortError');
  const baseUrl = normalizeCommentApiUrl(config.baseUrl);
  const apiKey = String(config.apiKey || '').trim();
  const { context, core } = await commentHost(config);
  const getHeaders = context.getRequestHeaders ?? globalThis.getRequestHeaders ?? (await core()).getRequestHeaders;
  if (typeof getHeaders !== 'function') throw new Error('当前酒馆缺少请求头接口，请更新酒馆后重试。');
  const headers = new Headers(getHeaders.call(context));
  if (!headers.get('X-CSRF-Token')) throw new Error('未能获取酒馆 CSRF 请求头，请刷新酒馆后重试。');
  headers.set('Content-Type', 'application/json');
  const payload = {
    chat_completion_source: 'custom', custom_url: baseUrl,
    custom_include_headers: JSON.stringify({ Authorization: apiKey ? `Bearer ${apiKey}` : '' }),
    // 缓存记忆的请求桥用此标记区分插件内部请求与主聊天，避免给段评注入主聊天缓存。
    cache_memory_internal: true,
  };
  if (kind !== 'models') {
    const model = String(config.model || '').trim();
    if (!model) throw new Error('请先选择或填写段评模型。');
    Object.assign(payload, { model, stream: false, temperature: .85, custom_prompt_post_processing: '', messages: [
      { role: 'system', content: '你只输出严格的 JSON 对象，不输出任何额外说明。' },
      { role: 'user', content: prompt },
    ] });
  }
  if (signal?.aborted) throw new DOMException('请求已取消', 'AbortError');
  let response;
  try {
    response = await fetch(`/api/backends/chat-completions/${kind === 'models' ? 'status' : 'generate'}`, {
      method: 'POST', headers, credentials: 'same-origin', signal, body: JSON.stringify(payload),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('酒馆代理请求未能完成，请检查酒馆与接口连接。');
  }
  const raw = await response.text();
  if (signal?.aborted) throw new DOMException('请求已取消', 'AbortError');
  let data;
  try { data = JSON.parse(raw); } catch {
    throw new Error(`酒馆代理未返回有效 JSON（HTTP ${response.status}），请检查代理路由与 API 地址。`);
  }
  if (!response.ok || data?.error) throw commentApiError(
    `接口请求失败（HTTP ${response.status}）：${typeof data?.error === 'string' ? data.error : data?.error?.message || data?.message || response.statusText}`,
    [apiKey, encodeURIComponent(apiKey), ...headers.values()],
  );
  return data;
}
export async function fetchCommentModels(config, signal) {
  const payload = await requestCommentApi(config, { kind: 'models', signal });
  const list = [payload, payload?.data, payload?.models, payload?.data?.models, payload?.result?.data, payload?.result?.models, payload?.result?.data?.models].find(Array.isArray) ?? [];
  const models = [...new Set(list.slice(0, 3000).map(row => typeof row === 'string' ? row.trim() : String(row?.id ?? row?.name ?? row?.model ?? row?.model_id ?? row?.model_name ?? '').trim()).filter(name => name && name.length <= 200))];
  if (!models.length) throw new Error('接口没有返回可识别的模型列表，仍可手动填写模型名。');
  return models.sort((a, b) => a.localeCompare(b));
}
export async function generateCommentText(config, prompt, signal) {
  if (signal?.aborted) throw new DOMException('请求已取消', 'AbortError');
  if (config.mode === 'main-hook') throw new Error('当前选择随正文生成，请发送或重新生成正文；不会另发段评请求。');
  if (config.mode !== 'openai') {
    const { context, core } = await commentHost(config);
    const generate = context.generateQuietPrompt ?? (await core()).generateQuietPrompt;
    if (typeof generate !== 'function') throw new Error('当前酒馆缺少静默生成接口，请更新酒馆或选择自定义接口。');
    if (signal?.aborted) throw new DOMException('请求已取消', 'AbortError');
    const output = await generate.call(context, { quietPrompt: prompt, quietToLoud: false, skipWIAN: true });
    if (signal?.aborted) throw new DOMException('请求已取消', 'AbortError');
    return output;
  }
  const data = await requestCommentApi(config, { prompt, signal });
  if (data?.choices?.[0]?.finish_reason === 'length') throw new Error('段评输出达到接口长度上限，请调整模型或接口设置后重试。');
  const content = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text ?? data?.response;
  const output = Array.isArray(content) ? content.map(part => typeof part === 'string' ? part : part?.text || '').join('') : content;
  if (typeof output !== 'string' || !output.trim()) throw new Error('接口返回成功，但没有可用的段评正文。');
  return output;
}
