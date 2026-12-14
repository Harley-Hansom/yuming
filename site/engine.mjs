// 部首目录来自同一 FATE 字库接口；包含字与部首规则独立、共同约束名字两字。
let catalog = { radicals: [], aliases: {} };
let characterRadicals = new Map();
let indexCache = new WeakMap();
/** 保留旧模块导出；目录加载后由 FATE 数据填充，不再维护固定土字表。 */
export const earthCharacters = new Set();

/** 一次装入服务端实际字表，诗词模式据此在浏览器筛选。 */
export function setRadicalCatalog(data) {
  if (!data || !Array.isArray(data.radicals) || !data.radicals.length) throw Error('部首资料格式不正确。');
  const mapping = new Map();
  for (const group of data.radicals) {
    if (typeof group.radical !== 'string' || typeof group.characters !== 'string') throw Error('部首资料格式不正确。');
    for (const char of group.characters) mapping.set(char, group.radical);
  }
  catalog = { ...data, aliases: data.aliases || {} };
  characterRadicals = mapping;
  earthCharacters.clear();
  for (const [char, radical] of mapping) if (radical === '土') earthCharacters.add(char);
  indexCache = new WeakMap();
}

export const radicalOptions = () => catalog.radicals;
export const normalizeRadical = value => catalog.aliases[String(value || '').trim()] || String(value || '').trim();
export const characterRadical = char => characterRadicals.get(char) || '';
export const normalizeCharacters = value => [...new Set([...String(value || '').replace(/[,，、\s]/gu, '')])].join('');
const targetFor = rules => normalizeRadical(rules.radical === undefined ? '土' : rules.radical);
const activeRules = rules => rules.at_least_one || rules.first === 'required' || rules.first === 'excluded' || rules.second === 'required' || rules.second === 'excluded';

function matchesPosition(radical, rule, target) {
  if (!rule || rule === 'any') return true;
  if (rule === 'required') return radical === target;
  if (rule === 'excluded') return radical !== target;
  return false;
}

function matchesRadicals(first, second, rules) {
  const target = targetFor(rules);
  return matchesPosition(first, rules.first, target) && matchesPosition(second, rules.second, target) &&
    (!rules.at_least_one || first === target || second === target);
}

/** 先校验可行性；必含字最多两个，每个都必须出现，姓氏不参与。 */
export function validateNameRules(rules = {}, required = '', avoid = '') {
  const values = ['', 'any', 'required', 'excluded'];
  if (!values.includes(rules.first || '') || !values.includes(rules.second || '')) return '部首位置选项无效。';
  const target = targetFor(rules);
  if (!target && activeRules(rules)) return '请先选择部首，或取消部首位置限制。';
  if (target && !catalog.radicals.some(group => group.radical === target)) return '请选择字库支持的部首。';
  if (rules.at_least_one && rules.first === 'excluded' && rules.second === 'excluded') return '已要求至少一个字包含所选部首，两个位置不能同时选择“不能带”。';
  const chars = [...normalizeCharacters(required)], avoided = [...normalizeCharacters(avoid)];
  if (chars.length > 2) return '名字只有两个字，必须包含的字最多填写两个。';
  if ([...chars, ...avoided].some(char => !/\p{Script=Han}/u.test(char))) return '指定用字只能填写汉字。';
  for (const char of chars) {
    if (avoided.includes(char)) return '“' + char + '”同时出现在必含字和避用字中。';
    if (!characterRadical(char)) return '字库未收录“' + char + '”，请更换必含字。';
  }
  if (chars.length === 2) {
    if (!matchesRadicals(characterRadical(chars[0]), characterRadical(chars[1]), rules) &&
        !matchesRadicals(characterRadical(chars[1]), characterRadical(chars[0]), rules)) return '必须包含的字与部首位置要求冲突，请调整条件。';
  } else if (chars.length === 1) {
    const radical = characterRadical(chars[0]);
    if (![target, '__other__'].some(other => matchesRadicals(radical, other, rules) || matchesRadicals(other, radical, rules))) return '必须包含的字与部首位置要求冲突，请调整条件。';
  }
  return '';
}

/** 名字必须按实际顺序符合每个位置要求，且包含全部指定字。 */
export function matchesNameRules(name, rules = {}, required = '') {
  const chars = [...name];
  return chars.length === 2 && matchesRadicals(characterRadical(chars[0]), characterRadical(chars[1]), rules) &&
    [...normalizeCharacters(required)].every(char => chars.includes(char));
}

export const validateEarthRules = rules => validateNameRules(rules);
export const matchesEarthRules = (name, rules) => matchesNameRules(name, rules);

// 沿用 gushi_namer 的忌字表，位置筛选不替换诗句中的字，也不伪造出处。
const badCharacters = new Set([...'胸鬼懒禽鸟鸡我邪罪凶丑仇鼠蟋蟀淫秽妹狐鸡鸭蝇悔鱼肉苦犬吠窥血丧饥女搔父母昏狗蟊疾病痛死潦哀痒害蛇牲妇狸鹅穴畜烂兽靡爪氓劫鬣螽毛婚姻匪婆羞辱']);
const isHan = char => /\p{Script=Han}/u.test(char);

function shuffle(array) {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * 先索引符合部首及必含字要求的原句，再按原句先后顺序取名字两字。
 * 1. 部首、两个位置、避用字和必含字均进入缓存键，切换条件不会复用错误结果。
 * 2. 保留原句、篇名、作者和典籍；没有匹配就返回空数组，绝不放宽要求。
 * 3. 每一组名字去重，不以任意补字或倒置诗句字符凑结果。
 */
export function generatePoetryNames(passages, rules = {}, limit = 6, avoid = '', required = '') {
  if (validateNameRules(rules, required, avoid) || !Array.isArray(passages)) return [];
  required = normalizeCharacters(required);
  avoid = normalizeCharacters(avoid);
  const key = JSON.stringify([targetFor(rules), !!rules.at_least_one, rules.first || '', rules.second || '', avoid, required]);
  let cache = indexCache.get(passages);
  if (!cache) { cache = new Map(); indexCache.set(passages, cache); }
  let eligible = cache.get(key);
  if (!eligible) {
    eligible = [];
    const avoided = new Set([...avoid]);
    const needsRadical = rules.at_least_one || rules.first === 'required' || rules.second === 'required';
    for (const passage of passages) {
      if (typeof passage.content !== 'string') continue;
      const sentences = passage.content.replace(/<[^>]*>/g, '').match(/[^。！？；]+[。！？；]?/gu) || [];
      for (const raw of sentences) {
        const sentence = raw.trim();
        const chars = [...sentence].filter(char => isHan(char) && !badCharacters.has(char) && !avoided.has(char));
        if (chars.length < 2 || [...required].some(char => !chars.includes(char))) continue;
        if (needsRadical && !chars.some(char => characterRadical(char) === targetFor(rules))) continue;
        const firstIndices = [];
        for (let i = 0; i < chars.length - 1; i++) {
          if (!matchesPosition(characterRadical(chars[i]), rules.first, targetFor(rules))) continue;
          if (chars.slice(i + 1).some(char => matchesNameRules(chars[i] + char, rules, required))) firstIndices.push(i);
        }
        if (firstIndices.length) eligible.push({ passage, sentence, chars, firstIndices });
      }
    }
    cache.set(key, eligible);
  }
  const names = [], seen = new Set();
  for (let pass = 0; pass < 24 && names.length < limit; pass++) {
    for (const item of shuffle(eligible)) {
      const first = item.firstIndices[Math.floor(Math.random() * item.firstIndices.length)];
      const seconds = item.chars.slice(first + 1).filter(char => matchesNameRules(item.chars[first] + char, rules, required));
      const name = item.chars[first] + seconds[Math.floor(Math.random() * seconds.length)];
      if (seen.has(name)) continue;
      seen.add(name);
      names.push({ ...item.passage, sentence: item.sentence, name });
      if (names.length >= limit) break;
    }
  }
  return names;
}
