import test from 'node:test';
import assert from 'node:assert/strict';
import { setRadicalCatalog, characterRadical, normalizeRadical, validateNameRules, matchesNameRules, generatePoetryNames } from '../site/engine.mjs';

setRadicalCatalog({ aliases: { '氵': '水', '艹': '艸', '钅': '金' }, radicals: [
  { radical: '土', characters: '培城堂基' }, { radical: '木', characters: '林森松柏' },
  { radical: '水', characters: '清河泽' }, { radical: '艸', characters: '芳荣' },
  { radical: '金', characters: '铭锦' }, { radical: '宀', characters: '安宇' },
  { radical: '火', characters: '然' }
] });

test('部首来自目录，常见写法归组，五行不能代替部首', () => {
  assert.equal(normalizeRadical('氵'), '水');
  assert.equal(characterRadical('安'), '宀');
  assert.equal(matchesNameRules('安林', { radical: '土', at_least_one: true }), false);
  assert.equal(matchesNameRules('清林', { radical: '氵', first: 'required', second: 'excluded' }), true);
});

test('可只选部首、只填必含字、两项同时使用或完全不限', () => {
  assert.equal(matchesNameRules('安林', { radical: '木', at_least_one: true }), true);
  assert.equal(matchesNameRules('安清', { radical: '' }, '安'), true);
  assert.equal(matchesNameRules('安林', { radical: '木', at_least_one: true }, '安'), true);
  assert.equal(matchesNameRules('安清', { radical: '' }), true);
  assert.equal(matchesNameRules('清林', { radical: '木', at_least_one: true }, '安'), false);
});

test('必须包含的字按名字整体检查，两字都填时每个都要出现', () => {
  assert.equal(matchesNameRules('安林', { radical: '' }, '安林'), true);
  assert.equal(matchesNameRules('林安', { radical: '' }, '安林'), true);
  assert.equal(matchesNameRules('清林', { radical: '' }, '安林'), false);
  assert.match(validateNameRules({}, '安林清'), /最多/);
  assert.match(validateNameRules({}, '安', '安'), /同时/);
});

test('位置与必含字无解时提前报错，两个位置不能交换凑条件', () => {
  assert.match(validateNameRules({ radical: '木', first: 'required', second: 'required' }, '安'), /冲突/);
  assert.equal(validateNameRules({ radical: '木', first: 'required', second: 'excluded' }, '安林'), '');
  assert.equal(matchesNameRules('安林', { radical: '木', first: 'required', second: 'excluded' }, '安'), false);
});

const passages = [{ title: '测试原文', author: '测试作者', book: '测试典籍', content: '安林清河。城培芳荣。' }];

test('诗词只从真实原句取字并按顺序组合，条件不足不补字', () => {
  const names = generatePoetryNames(passages, { radical: '木', second: 'required' }, 6, '', '安');
  assert.deepEqual(names.map(item => item.name), ['安林']);
  assert.equal(names[0].title, '测试原文');
  assert.equal(names[0].sentence, '安林清河。');
  assert.deepEqual(generatePoetryNames(passages, { radical: '金', at_least_one: true }, 6), []);
});

test('切换部首或必含字后不会复用上一组缓存', () => {
  const wood = generatePoetryNames(passages, { radical: '木', at_least_one: true }, 6, '', '安');
  const water = generatePoetryNames(passages, { radical: '水', at_least_one: true }, 6, '', '安');
  assert.ok(wood.every(item => item.name.includes('林')));
  assert.ok(water.length > 0 && water.every(item => [...item.name].some(char => characterRadical(char) === '水')));
  assert.deepEqual(generatePoetryNames(passages, { radical: '' }, 6, '', '安芳'), []);
});
