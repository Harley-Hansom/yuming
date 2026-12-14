// 部首字表来源：babyname/fate resources/character.json，保留 radical=土 的全部记录。
// 使用部首而非五行字段，避免把“宇、安”等五行属土的字误算成土字旁。
export const earthCharacters = new Set([..."㘩㘪㘫㘬㘲㘶㘷㘹㘺㙂㙃㙄㙅㙇㙊㙐㙓㙕㙙㙛㙥㙨㙩㙱㙳㙴㙺㙻㙼土圠圡圢圣圤圥圦圧在圩圪圫圬圭圮圯地圱圲圳圴圵圶圷圸圹场圻圼圽圾圿址坁坂坃坄坅坆均坈坉坊坋坌坍坎坏坐坑坒坓坔坕坖块坘坙坚坛坜坝坞坟坠坡坢坣坤坥坦坧坨坩坪坫坬坭坮坯坰坱坲坳坴坵坶坷坸坹坺坻坼坽坾坿垀垁垂垃垄垅垆垇垈垉垊型垌垍垎垏垐垑垒垓垔垕垖垗垘垙垚垛垜垝垞垟垠垡垢垣垤垥垦垧垨垩垪垫垬垭垮垯垰垱垲垳垴垵垶垷垸垹垺垻垼垽垾垿埀埁埂埃埄埅埆埇埈埉埊埋埌埍城埏埐埑埒埓埔埕埖埗埘埙埚埛埜埝埞域埠埡埢埣埤埥埦埧埨埩埪埫埬埭埮埯埰埱埲埳埴埵埶執埸培基埻埼埽埾埿堀堁堂堃堄堅堆堇堈堉堊堋堌堍堎堏堐堑堒堓堔堕堖堗堘堙堚堛堜堝堞堟堠堡堢堣堤堥堦堧堨堩堪堫堬堭堮堯堰報堲堳場堵堶堷堸堹堺堻堼堽堾堿塀塁塂塃塄塅塆塇塈塉塊塋塌塍塎塏塐塑塒塓塔塕塖塗塘塙塚塛塜塝塞塟塠塡塢塣塤塥塦塧塨塩塪填塬塭塮塯塰塱塲塳塴塵塶塷塸塹塺塻塼塽塾塿墀墁墂境墄墅墆墇墈墉墊墋墌墍墎墏墐墑墒墓墔墕墖増墘墙墚墛墜墝增墟墠墡墢墣墤墥墦墧墩墪墫墬墭墮墯墰墱墲墳墴墵墶墷墸墹墺墻墼墽墾墿壀壁壂壃壄壅壆壇壈壉壊壋壌壍壎壏壐壑壒壓壔壕壖壗壘壙壚壛壜壝壞壟壠壢壣壤壥壦壧壨壩壪𡉊𡉎𡉐𡉘𡉚𡉩𡉪𡉬𡉮𡉳𡉶𡉷𡊃𡊄𡊅𡊆𡊇𡊈𡊛𡊤𡊦𡊽𡋝𡋠𡋨𡋩𡋭𡋮𡋯𡋸𡌝𡌞𡌟𡌭𡌱𡍓𡍔𡍧𡍩𡍫𡍱𡎍𡎰𡎻𡎾𡏂𡏇𡏮𡏯𡏸𡐐𡐞𡐟𡐪𡐾𡒐𡒨𡒱𡒲𡓴𡓼𡔁𡔇𡔈𡔋𡔕𡔗𡔙𡔚𦥈"]);

/** 位置要求使用 any / required / excluded；空值兼容为不限。 */
export function validateEarthRules(rules = {}) {
  const values = ['', 'any', 'required', 'excluded'];
  if (!values.includes(rules.first || '') || !values.includes(rules.second || '')) return '土字旁位置选项无效。';
  if (rules.at_least_one && rules.first === 'excluded' && rules.second === 'excluded') {
    return '已勾选“至少一个字带土字旁”，两个位置不能同时选择“不能带”。';
  }
  return '';
}

function matchesPosition(char, rule) {
  if (!rule || rule === 'any') return true;
  if (rule === 'required') return earthCharacters.has(char);
  if (rule === 'excluded') return !earthCharacters.has(char);
  return false;
}

/** 只检查名字两字；复姓不参与，两个位置不得互换。 */
export function matchesEarthRules(name, rules = {}) {
  const chars = [...name];
  return chars.length === 2 && !validateEarthRules(rules) &&
    matchesPosition(chars[0], rules.first) && matchesPosition(chars[1], rules.second) &&
    (!rules.at_least_one || chars.some(c => earthCharacters.has(c)));
}

// 沿用 gushi_namer 的忌字表，位置筛选不替换诗句中的字，也不伪造出处。
const badCharacters = new Set([...'胸鬼懒禽鸟鸡我邪罪凶丑仇鼠蟋蟀淫秽妹狐鸡鸭蝇悔鱼肉苦犬吠窥血丧饥女搔父母昏狗蟊疾病痛死潦哀痒害蛇牲妇狸鹅穴畜烂兽靡爪氓劫鬣螽毛婚姻匪婆羞辱']);
const indexCache = new WeakMap();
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
 * 先索引符合硬性位置要求的原句，再从原句中按先后顺序取两字。
 * 1. 稀少的土部字直接定位，不靠随机重试碰运气。
 * 2. 保留原句、篇名、作者和典籍；无匹配时返回空数组，绝不放宽限制。
 * 3. 批次内按名字去重，结果不足时如实返回实际数量。
 */
export function generatePoetryNames(passages, rules = {}, limit = 6, avoid = '') {
  if (validateEarthRules(rules) || !Array.isArray(passages)) return [];
  const key = JSON.stringify([rules.at_least_one || false, rules.first || '', rules.second || '', avoid]);
  let cache = indexCache.get(passages);
  if (!cache) { cache = new Map(); indexCache.set(passages, cache); }
  let eligible = cache.get(key);
  if (!eligible) {
    eligible = [];
    const avoided = new Set([...avoid]);
    const needsEarth = rules.at_least_one || rules.first === 'required' || rules.second === 'required';
    for (const passage of passages) {
      if (typeof passage.content !== 'string') continue;
      const sentences = passage.content.replace(/<[^>]*>/g, '').match(/[^。！？；]+[。！？；]?/gu) || [];
      for (const raw of sentences) {
        const sentence = raw.trim();
        const chars = [...sentence].filter(c => isHan(c) && !badCharacters.has(c) && !avoided.has(c));
        if (chars.length < 2 || (needsEarth && !chars.some(c => earthCharacters.has(c)))) continue;
        const firstIndices = [];
        for (let i = 0; i < chars.length - 1; i++) {
          if (!matchesPosition(chars[i], rules.first)) continue;
          if (chars.slice(i + 1).some(c => matchesEarthRules(chars[i] + c, rules))) firstIndices.push(i);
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
      const seconds = item.chars.slice(first + 1).filter(c => matchesEarthRules(item.chars[first] + c, rules));
      const name = item.chars[first] + seconds[Math.floor(Math.random() * seconds.length)];
      if (seen.has(name)) continue;
      seen.add(name);
      names.push({ ...item.passage, sentence: item.sentence, name });
      if (names.length >= limit) break;
    }
  }
  return names;
}
