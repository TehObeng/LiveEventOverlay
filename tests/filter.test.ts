import assert from 'node:assert/strict';
import test from 'node:test';
import { basicFilterIntelligence, buildModerationFingerprint } from '../src/lib/filter.ts';

test('basicFilterIntelligence blocks links', () => {
  const result = basicFilterIntelligence('visit https://example.com now');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'link');
});

test('basicFilterIntelligence flags risky short messages', () => {
  const result = basicFilterIntelligence('ok');
  assert.equal(result.ok, true);
  assert.equal(result.riskLevel, 'risky');
});

test('basicFilterIntelligence accepts clean messages', () => {
  const result = basicFilterIntelligence('Selamat datang di event ini!');
  assert.equal(result.ok, true);
  assert.equal(result.riskLevel, 'safe');
  assert.equal(result.cleanedText, 'Selamat datang di event ini!');
});

test('basicFilterIntelligence blocks obfuscated profanity with mixed symbols', () => {
  const result = basicFilterIntelligence('F%75KK FiCKYOU!!!');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks profanity split by punctuation', () => {
  const result = basicFilterIntelligence('f.u.c.k y.o.u');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks strong chinese profanity', () => {
  const result = basicFilterIntelligence('你这个傻逼');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks percent-encoded profanity', () => {
  const result = basicFilterIntelligence('F%75cK y%6Fu');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks javascript-style unicode escapes', () => {
  const result = basicFilterIntelligence('\\u0066\\u0075\\u0063\\u006b you');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks html-entity profanity', () => {
  const result = basicFilterIntelligence('f&#117;ck yourself');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks repeated-letter profanity and insult phrases', () => {
  const result = basicFilterIntelligence('fuuuuccckkk youuu');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks violent harassment phrases', () => {
  const result = basicFilterIntelligence('please kill yourself');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks chinese abusive family insults', () => {
  const result = basicFilterIntelligence('去你妈的，滚开');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks spanish profanity', () => {
  const result = basicFilterIntelligence('eres un hijo de puta');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks portuguese profanity', () => {
  const result = basicFilterIntelligence('vai se foder');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks russian profanity', () => {
  const result = basicFilterIntelligence('иди нахуй');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks arabic harassment', () => {
  const result = basicFilterIntelligence('اقتل نفسك');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks hindi profanity', () => {
  const result = basicFilterIntelligence('तू चूतिया है');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks korean profanity', () => {
  const result = basicFilterIntelligence('씨발');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks japanese profanity', () => {
  const result = basicFilterIntelligence('くそ');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks raw escape sequences outright', () => {
  const result = basicFilterIntelligence('hello %75ser');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('basicFilterIntelligence blocks zero-width obfuscation outright', () => {
  const result = basicFilterIntelligence('f\u200buck');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'blacklist');
});

test('buildModerationFingerprint normalizes punctuation and repeated characters', () => {
  assert.equal(
    buildModerationFingerprint('Go!!! Team!!!'),
    buildModerationFingerprint('go team'),
  );
});
