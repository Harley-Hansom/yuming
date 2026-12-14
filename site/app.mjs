import { setRadicalCatalog, radicalOptions, normalizeRadical, characterRadical, normalizeCharacters, generatePoetryNames, validateNameRules } from './engine.mjs';

const $ = id => document.getElementById(id);
const BOOKS = { shijing: '诗经', chuci: '楚辞', tangshi: '唐诗', songci: '宋词', yuefu: '乐府诗集', gushi: '古诗三百首', cifu: '著名辞赋' };
/** 本站收藏独立保存在浏览器，不存储输入的出生日期与时刻。 */
const STORAGE_KEY = 'yuming:favorites:v1';
/** 与结果卡片版式对应的每页数量。 */
const PAGE_SIZE = 6;
const state = { mode: 'poetry', names: [], total: 0, page: 1, taskId: null, last: null, busy: false, catalogReady: false, favorites: [] };
const books = new Map();
let toastTimer;

function element(tag, className = '', text = '') {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== '') node.textContent = String(text);
  return node;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}

function toast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3000);
}

function rulesFromForm() {
  if (!$('radical').value) return { radical: '', at_least_one: false, first: 'any', second: 'any' };
  return { radical: normalizeRadical($('radical').value), at_least_one: $('require-radical').checked, first: $('first-rule').value, second: $('second-rule').value };
}

function formSnapshot() {
  return { mode: state.mode, surname: $('surname').value.trim(), book: $('book').value, birth: $('birth-time').value,
    sex: $('sex').value, avoid: normalizeCharacters($('avoid-chars').value), required: normalizeCharacters($('require-chars').value), rules: rulesFromForm() };
}

/** 不限部首时关闭位置要求；独立的必含字和避用字输入保持可用。 */
function updateRadicalControls() {
  const disabled = state.busy || !state.catalogReady || !$('radical').value;
  for (const id of ['require-radical', 'first-rule', 'second-rule']) $(id).disabled = disabled;
  $('radical').disabled = state.busy || !state.catalogReady;
  $('generate').disabled = state.busy || !state.catalogReady;
}

/** 两种取名模式使用服务端同一份部首目录；失败时可直接重新加载。 */
async function loadRadicals() {
  state.catalogReady = false;
  $('retry-radicals').hidden = true;
  updateRadicalControls();
  try {
    setRadicalCatalog(await api('radicals'));
    const none = element('option', '', '不限部首'); none.value = '';
    const common = element('optgroup'); common.label = '常用部首';
    const others = element('optgroup'); others.label = '其他部首';
    const order = ['土', '木', '水', '火', '金', '艸', '玉', '宀', '人', '心', '手', '口', '日', '月', '山', '雨', '竹', '禾', '糸', '言'];
    const groups = new Map(radicalOptions().map(group => [group.radical, group]));
    for (const target of [...order, ...[...groups.keys()].filter(key => !order.includes(key))]) {
      const group = groups.get(target); if (!group) continue;
      const option = element('option', '', group.label); option.value = target;
      (order.includes(target) ? common : others).append(option);
    }
    $('radical').replaceChildren(none, common, others);
    $('radical').value = '土';
    state.catalogReady = true;
    showFormError();
    renderFavorites();
  } catch {
    showFormError('部首资料加载失败，请确认网站服务正常后点击重新加载。');
    $('retry-radicals').hidden = false;
  } finally { updateRadicalControls(); }
}

function showFormError(message = '') {
  $('form-error').textContent = message;
  $('form-error').hidden = !message;
}

function showEmpty(title, description) {
  $('empty-state').hidden = false;
  $('empty-state').querySelector('h3').textContent = title;
  $('empty-state').querySelector('p').textContent = description;
}

function clearResults() {
  state.names = [];
  state.total = 0;
  state.taskId = null;
  state.last = null;
  $('name-grid').replaceChildren();
  $('active-filters').replaceChildren();
  $('refresh-results').hidden = true;
  $('pagination').hidden = true;
  $('results-title').textContent = '等一个好名字';
  $('results-status').textContent = '偏好已更新，点击“开始取名”生成符合当前条件的名字。';
  showEmpty('好名字，值得慢慢遇见', '选好取名方式和偏旁要求，再为孩子找一个喜欢的名字。');
  showFormError(validateNameRules(rulesFromForm(), $('require-chars').value, $('avoid-chars').value));
}

function switchMode(mode) {
  if (state.busy || mode === state.mode) return;
  state.mode = mode;
  for (const value of ['poetry', 'bazi']) {
    $('mode-' + value).classList.toggle('active', value === mode);
    $('mode-' + value).setAttribute('aria-selected', String(value === mode));
  }
  $('poetry-fields').hidden = mode !== 'poetry';
  $('bazi-fields').hidden = mode !== 'bazi';
  $('mode-description').textContent = mode === 'poetry' ? '从原诗句中取字，为名字保留真实出处。' : '使用完整 FATE 引擎，结合八字、五格、音韵与字义。';
  clearResults();
}

function setBusy(busy) {
  state.busy = busy;
  for (const field of $('naming-form').elements) field.disabled = busy;
  for (const mode of ['poetry', 'bazi']) $('mode-' + mode).disabled = busy;
  $('refresh-results').disabled = busy;
  document.querySelector('.results-panel').setAttribute('aria-busy', String(busy));
  $('empty-state').classList.toggle('loading', busy);
  $('generate').querySelector('span').textContent = busy ? '正在认真挑选…' : '开始取名';
  updateRadicalControls();
}

async function loadBook(book) {
  if (!BOOKS[book]) throw Error('请选择有效的典籍。');
  if (!books.has(book)) {
    const response = await fetch('./data/' + book + '.json');
    if (!response.ok) throw Error('典籍加载失败，请刷新页面重试。');
    const content = await response.json();
    if (!Array.isArray(content)) throw Error('典籍文件格式不正确。');
    books.set(book, content);
  }
  return books.get(book);
}

async function api(path, options = {}) {
  const response = await fetch('./api/v1/' + path, { ...options, headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(120000) });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw Error('取名服务尚未连接，请检查网站服务后重试。');
  }
  const body = await response.json();
  if (!response.ok) throw Error(body.error || '八字生成失败，请检查输入后重试。');
  return body;
}

function renderFilterTags(snapshot) {
  const labels = [snapshot.mode === 'poetry' ? BOOKS[snapshot.book] : 'FATE 完整算法'];
  const radical = snapshot.rules.radical + '部';
  if (snapshot.rules.at_least_one) labels.push('至少一个' + radical + '字');
  const positions = [['first', '第一字'], ['second', '第二字']];
  for (const [key, label] of positions) {
    if (snapshot.rules[key] === 'required') labels.push(label + '带' + radical);
    if (snapshot.rules[key] === 'excluded') labels.push(label + '不带' + radical);
  }
  if (snapshot.required) labels.push('必含：' + snapshot.required);
  if (snapshot.avoid) labels.push('已避开指定用字');
  $('active-filters').replaceChildren(...labels.map(text => element('span', 'filter-tag', text)));
}

function isValidFavorite(item) {
  return item && ['poetry', 'bazi'].includes(item.kind) && typeof item.surname === 'string' &&
    [...item.surname].length > 0 && [...item.surname].length <= 2 && typeof item.name === 'string' &&
    [...item.name].length === 2 && item.payload && typeof item.payload === 'object' &&
    (item.highlightRadical === undefined || typeof item.highlightRadical === 'string') &&
    (item.required === undefined || typeof item.required === 'string' && [...item.required].length <= 2);
}

function itemKey(item) { return [item.kind, item.surname, item.name].join('|'); }
function isSaved(item) { return state.favorites.some(saved => itemKey(saved) === itemKey(item)); }

function persistFavorites(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  state.favorites = items;
  $('favorite-count').textContent = String(items.length);
}

function toggleFavorite(item) {
  const saved = isSaved(item);
  try {
    persistFavorites(saved ? state.favorites.filter(value => itemKey(value) !== itemKey(item)) : [{ ...item, savedAt: Date.now() }, ...state.favorites]);
    renderCards($('name-grid'), state.names);
    renderFavorites();
    toast(saved ? '已取消收藏' : '已收藏，慢慢挑选');
  } catch { toast('浏览器无法保存收藏，请检查存储权限。'); }
}

function renderCards(container, items) {
  container.replaceChildren();
  for (const item of items) {
    const card = element('article', 'name-card');
    const eyebrow = item.kind === 'poetry' ? item.payload.book || '古诗文' : 'FATE · 八字取名';
    card.append(element('p', 'card-eyebrow', eyebrow));
    const favorite = element('button', 'icon-button card-favorite');
    favorite.type = 'button';
    favorite.setAttribute('aria-label', (isSaved(item) ? '取消收藏' : '收藏') + item.surname + item.name);
    favorite.setAttribute('aria-pressed', String(isSaved(item)));
    favorite.append(icon('heart'));
    favorite.addEventListener('click', () => toggleFavorite(item));
    card.append(favorite);
    const heading = element('h3', 'card-name');
    heading.append(element('span', 'card-surname', item.surname));
    const target = item.highlightRadical === undefined ? '土' : item.highlightRadical;
    for (const char of item.name) heading.append(element('span', target && characterRadical(char) === target ? 'name-earth' : '', char));
    card.append(heading);
    const tags = element('div', 'card-tags');
    for (const char of [...new Set([...item.name].filter(char => target && characterRadical(char) === target))]) tags.append(element('span', 'card-tag', char + ' · ' + target + '部'));
    for (const char of item.required || '') tags.append(element('span', 'card-tag', char + ' · 指定字'));
    if (item.kind === 'bazi') {
      for (const c of [item.payload.char1, item.payload.char2]) tags.append(element('span', 'card-tag', c.wu_xing || '五行待定'));
    }
    card.append(tags);
    const quote = item.kind === 'poetry' ? item.payload.sentence : [item.payload.char1.meaning, item.payload.char2.meaning].filter(Boolean).join('；');
    card.append(element('p', 'card-quote', quote || '结合八字、五格与字义，慢慢比较。'));
    const source = item.kind === 'poetry' ? '《' + item.payload.title + '》 · ' + (item.payload.author || '佚名') : '三才：' + item.payload.san_cai + ' · ' + item.payload.grade;
    card.append(element('p', 'card-source', source));
    const footer = element('div', 'card-footer');
    const detail = element('button', 'detail-button', item.kind === 'poetry' ? '读一读出处' : '查看完整解析');
    detail.type = 'button';
    detail.append(icon('arrow'));
    detail.addEventListener('click', () => showDetails(item));
    footer.append(detail);
    if (item.kind === 'bazi') {
      const score = element('span', 'card-score', Number(item.payload.score).toFixed(0));
      score.append(element('small', '', '参考分'));
      footer.append(score);
    }
    container.append(card);
    card.append(footer);
  }
}

function renderResults() {
  const count = state.names.length;
  $('results-title').textContent = state.last.mode === 'poetry' ? '为' + state.last.surname + '家，寻得 ' + count + ' 个名字' : '为' + state.last.surname + '家，寻得 ' + state.total.toLocaleString() + ' 个候选';
  $('results-status').textContent = count ? (state.last.mode === 'poetry' ? '每个名字都取自下方原句，并按你选择的偏旁要求筛选。' : '以下结果由原 FATE 引擎生成。评分仅供参考，请重点检查谐音、字义与日常书写。') : '当前条件下没有匹配结果，可以尝试更换典籍或调整条件。';
  renderFilterTags(state.last);
  renderCards($('name-grid'), state.names);
  $('empty-state').hidden = count > 0;
  if (!count) showEmpty('暂时没有符合条件的名字', '筛选条件会严格保留，不会用不符合偏旁要求的名字凑数。');
  $('refresh-results').hidden = count === 0;
  $('refresh-results').querySelector('span').textContent = state.mode === 'poetry' ? '换一组' : '下一组';
  $('pagination').hidden = state.mode !== 'bazi' || state.total <= PAGE_SIZE;
  $('page-label').textContent = '第 ' + state.page + ' / ' + Math.max(1, Math.ceil(state.total / PAGE_SIZE)) + ' 页';
  $('previous-page').disabled = state.page <= 1;
  $('next-page').disabled = state.page * PAGE_SIZE >= state.total;
}

async function loadCandidatePage(page) {
  const response = await api('names?' + new URLSearchParams({ task_id: state.taskId, page: String(page), size: String(PAGE_SIZE) }));
  state.page = page;
  state.total = response.total;
  state.names = response.names.map(payload => ({ kind: 'bazi', surname: payload.surname, name: payload.char1.char + payload.char2.char, highlightRadical: state.last.rules.radical, required: state.last.required, payload }));
  renderResults();
}

async function generate(event) {
  event?.preventDefault();
  if (state.busy || !state.catalogReady) return;
  const snapshot = formSnapshot();
  let error = validateNameRules(snapshot.rules, snapshot.required, snapshot.avoid);
  if (!/^[\p{Script=Han}]{1,2}$/u.test(snapshot.surname)) error = '请填写一个或两个汉字的姓氏。';
  if (snapshot.mode === 'bazi' && !snapshot.birth) error = '八字取名需要填写出生日期和时刻。';
  if (error) { showFormError(error); return; }
  showFormError();
  setBusy(true);
  $('name-grid').replaceChildren();
  $('pagination').hidden = true;
  $('refresh-results').hidden = true;
  showEmpty(snapshot.mode === 'poetry' ? '正在翻阅典籍…' : '正在排盘，认真挑选…', snapshot.mode === 'poetry' ? '从真实诗句中寻找符合偏旁要求的字。' : '正在使用 FATE 原始引擎计算，请稍候。');
  $('results-status').textContent = '生成中，请稍候。';
  try {
    state.last = snapshot;
    state.page = 1;
    if (snapshot.mode === 'poetry') {
      const passages = await loadBook(snapshot.book);
      await new Promise(resolve => setTimeout(resolve, 40));
      const names = generatePoetryNames(passages, snapshot.rules, PAGE_SIZE, snapshot.avoid, snapshot.required);
      state.names = names.map(payload => ({ kind: 'poetry', surname: snapshot.surname, name: payload.name, highlightRadical: snapshot.rules.radical, required: snapshot.required, payload }));
      state.total = names.length;
      state.taskId = null;
      renderResults();
    } else {
      const response = await api('generate', { method: 'POST', body: JSON.stringify({ surname: snapshot.surname,
        born: snapshot.birth.replace('T', ' ').replaceAll('-', '/'), sex: snapshot.sex, poetry_mode: 0,
        avoid_chars: [...snapshot.avoid].join(','), require_chars: [...snapshot.required].join(','), radical_rules: snapshot.rules }) });
      state.taskId = response.task_id;
      await loadCandidatePage(1);
    }
  } catch (error) {
    state.names = [];
    state.taskId = null;
    showFormError(error.name === 'TimeoutError' ? '生成用时较长，请稍后再试。' : error.message);
    showEmpty('这次未能完成取名', '请查看左侧提示，调整后可以重新尝试。');
    $('results-status').textContent = '生成未完成。';
  } finally { setBusy(false); }
}

function detailSection(title, text, className = '') {
  const section = element('section', 'detail-section');
  section.append(element('h3', '', title), element('p', className, text || '原引擎未提供此项信息。'));
  $('detail-content').append(section);
  return section;
}

function showDetails(item) {
  $('detail-title').textContent = item.surname + item.name;
  $('detail-kicker').textContent = item.kind === 'poetry' ? '取字于经典 · 古诗文起名' : 'FATE 原始引擎 · 完整解析';
  $('detail-content').replaceChildren();
  const data = item.payload;
  if (item.kind === 'poetry') {
    detailSection('名字的来处', '《' + data.title + '》\n' + [data.dynasty, data.author, data.book].filter(Boolean).join(' · '));
    detailSection('取字原句', data.sentence, 'poem-full');
    detailSection('原文', data.content?.replace(/<[^>]*>/g, ''), 'poem-full');
  } else {
    if (data.bazi) {
      const section = detailSection('八字四柱', [data.bazi.zodiac, data.bazi.constellation].filter(Boolean).join(' · '));
      const grid = element('div', 'detail-grid');
      for (let i = 0; i < 4; i++) {
        const cell = element('div', 'detail-cell');
        cell.append(element('small', '', ['年柱', '月柱', '日柱', '时柱'][i]), element('strong', '', data.bazi.four_pillars[i]), element('span', '', data.bazi.na_yin[i]));
        grid.append(cell);
      }
      section.append(grid);
    }
    if (data.wu_xing) detailSection('五行与喜用神', ['喜：' + data.wu_xing.xi, '忌：' + data.wu_xing.ji, '日主：' + data.wu_xing.ri_zhu_qiang_ruo, '用神：' + data.wu_xing.yong_shen, data.wu_xing.analysis].filter(Boolean).join('\n'));
    for (const [i, char] of [data.char1, data.char2].entries()) {
      detailSection('名字第' + (i === 0 ? '一' : '二') + '字 · ' + char.char, [char.pinyin, '部首：' + (char.radical || '未知'), '五行：' + char.wu_xing, char.meaning].filter(Boolean).join('\n'));
    }
    if (data.wu_ge) detailSection('五格与三才', Object.values(data.wu_ge).map(ge => ge.name + '：' + ge.stroke + '画 · ' + ge.lucky + (ge.analysis ? '\n' + ge.analysis : '')).join('\n\n') + '\n\n三才：' + data.san_cai + ' · ' + data.san_cai_luck + '\n' + (data.san_cai_detail || ''));
    if (data.score_detail) detailSection('分项参考评分', [['文化印象', 'wen_hua_yin_xiang'], ['五行八字', 'wu_xing_ba_zi'], ['生肖', 'sheng_xiao'], ['五格数理', 'wu_ge_shu_li'], ['音韵', 'yin_yun']].map(([label, key]) => label + '：' + Number(data.score_detail[key]).toFixed(1)).join('\n'));
    if (data.zhou_yi) detailSection('周易卦象', ['本卦：' + data.zhou_yi.ben_gua_name, data.zhou_yi.ben_gua_desc, '变卦：' + data.zhou_yi.bian_gua_name, data.zhou_yi.dong_yao_desc].filter(Boolean).join('\n'));
    if (data.interpret) detailSection('引擎综合解析', data.interpret);
  }
  detailSection('慢慢挑，认真选', '部首按字库主部首识别，不等同于五行或字中任意部件。名字还需要结合谐音、寓意和家人的真实偏好来选择。', 'dialog-note');
  $('detail-dialog').showModal();
}

function renderFavorites() {
  $('favorite-count').textContent = String(state.favorites.length);
  $('favorites-status').textContent = state.favorites.length ? '已为未来收藏 ' + state.favorites.length + ' 个名字。' : '还没有收藏名字。遇见心动的名字，点一下卡片右上角的爱心。';
  renderCards($('favorites-grid'), state.favorites);
}

function showView(favorites) {
  $('workbench').hidden = favorites;
  $('favorites-view').hidden = !favorites;
  $('nav-workbench').classList.toggle('active', !favorites);
  $('nav-favorites').classList.toggle('active', favorites);
  if (favorites) renderFavorites();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

$('naming-form').addEventListener('submit', generate);
for (const mode of ['poetry', 'bazi']) $('mode-' + mode).addEventListener('click', () => switchMode(mode));
document.querySelector('.mode-tabs').addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    switchMode(state.mode === 'poetry' ? 'bazi' : 'poetry');
    $('mode-' + state.mode).focus();
  }
});
for (const field of ['surname', 'book', 'birth-time', 'sex', 'avoid-chars', 'require-chars', 'require-radical', 'first-rule', 'second-rule']) $(field).addEventListener('change', clearResults);
$('radical').addEventListener('change', () => {
  if (!$('radical').value) {
    $('require-radical').checked = false;
    $('first-rule').value = 'any'; $('second-rule').value = 'any';
  } else if ($('first-rule').value === 'any' && $('second-rule').value === 'any') {
    $('require-radical').checked = true;
  }
  updateRadicalControls(); clearResults();
});
$('retry-radicals').addEventListener('click', loadRadicals);
$('nav-workbench').addEventListener('click', () => showView(false));
$('nav-favorites').addEventListener('click', () => showView(true));
$('close-dialog').addEventListener('click', () => $('detail-dialog').close());
$('detail-dialog').addEventListener('click', event => { if (event.target === $('detail-dialog')) $('detail-dialog').close(); });
async function changePage(page) {
  if (state.busy) return;
  setBusy(true);
  try { await loadCandidatePage(page); } catch (error) { showFormError(error.message); } finally { setBusy(false); }
}
$('previous-page').addEventListener('click', () => changePage(state.page - 1));
$('next-page').addEventListener('click', () => changePage(state.page + 1));
$('refresh-results').addEventListener('click', () => state.mode === 'poetry' ? generate() : changePage(state.page * PAGE_SIZE >= state.total ? 1 : state.page + 1));
$('export-favorites').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ app: 'yuming', version: 1, favorites: state.favorites }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob), anchor = document.createElement('a');
  anchor.href = url; anchor.download = '予名-收藏.json'; anchor.click(); URL.revokeObjectURL(url);
});
$('import-favorites').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', async event => {
  try {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) throw Error('收藏文件过大，请导入小于 2MB 的文件。');
    const data = JSON.parse(await file.text());
    if (data.app !== 'yuming' || data.version !== 1 || !Array.isArray(data.favorites) || !data.favorites.every(isValidFavorite)) throw Error('文件格式不正确，请使用本站导出的收藏文件。');
    const unique = new Map(state.favorites.map(item => [itemKey(item), item]));
    for (const item of data.favorites) unique.set(itemKey(item), item);
    persistFavorites([...unique.values()].slice(0, 1000));
    renderFavorites(); toast('收藏已导入');
  } catch (error) { toast(error.message); } finally { event.target.value = ''; }
});
$('about-sources').addEventListener('click', () => {
  $('detail-title').textContent = '关于予名';
  $('detail-kicker').textContent = '取字于经典，寄意于新生';
  $('detail-content').replaceChildren();
  detailSection('两个引擎，一个工作台', '诗词取名基于 holynova/gushi_namer 的诗句取字思路与典籍数据，扩展了确定性的偏旁位置筛选。八字取名直接使用 babyname/fate 的 Go 引擎，保留八字、五格、音韵和原始评分算法。');
  detailSection('部首与指定字', '按 FATE 字库主部首筛选，支持土、木、水、金、艹等选项及常见写法归组。部首、必含字可以任选其一、同时使用或都不限制。第一字和第二字均指名字，不含姓氏；必含字最多两个，每个都必须出现。');
  detailSection('数据在哪里计算', '诗词取名在浏览器运行；八字取名由本站 FATE 后端计算。收藏保存在当前浏览器，可导出 JSON 备份。');
  $('detail-dialog').showModal();
});
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  state.favorites = Array.isArray(saved) ? saved.filter(isValidFavorite).slice(0, 1000) : [];
} catch { state.favorites = []; }
renderFavorites();
loadRadicals();
