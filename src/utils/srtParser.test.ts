import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSrtTimestamp,
  parseSrtContent,
  getActiveSubtitle,
  buildSubtitleLines,
} from './srtParser';
import { DEFAULT_SUBTITLES } from '../data/subtitles';

test('parseSrtTimestamp parses comma and dot millisecond formats accurately', () => {
  assert.equal(parseSrtTimestamp('00:00:01,697'), 1.697);
  assert.equal(parseSrtTimestamp('00:01:05.250'), 65.25);
  assert.equal(parseSrtTimestamp('01:00:00,000'), 3600);
  assert.ok(Number.isNaN(parseSrtTimestamp('invalid')));
});

test('parseSrtContent parses valid cues and skips malformed blocks', () => {
  const sample = `
1
00:00:00,100 --> 00:00:01,500
Tujuh tahun lalu

bad block without timing

2
00:00:02,000 --> 00:00:03,400
Sekarang
peringkat tiga
`;
  const parsed = parseSrtContent(sample);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].text, 'TUJUH TAHUN LALU');
  assert.equal(parsed[0].start, 0.1);
  assert.equal(parsed[0].end, 1.5);
  assert.equal(parsed[1].text, 'SEKARANG PERINGKAT TIGA');
  assert.equal(parsed[1].start, 2.0);
  assert.equal(parsed[1].end, 3.4);
});

test('getActiveSubtitle locates built-in cues accurately and returns null in gaps', () => {
  const cue1 = getActiveSubtitle(DEFAULT_SUBTITLES, 0.5);
  assert.equal(cue1?.text, '7 TAHUN LALU DI KASTA 4 ITALIA');

  const cue2 = getActiveSubtitle(DEFAULT_SUBTITLES, 21.5);
  assert.equal(cue2?.text, 'COMO DUDUK DI PERINGKAT 3!');

  const gap = getActiveSubtitle(DEFAULT_SUBTITLES, 3.4);
  assert.equal(gap, null);
});

test('buildSubtitleLines marks highlight ranges accurately across lines', () => {
  const cue = DEFAULT_SUBTITLES[1]; // SEKARANG #3 LIGA CHAMPIONS!
  const lines = buildSubtitleLines(cue);
  assert.equal(lines.length, 2);
  assert.deepEqual(lines[0], [{ text: 'SEKARANG', highlighted: false }]);
  assert.deepEqual(lines[1], [{ text: '#3 LIGA CHAMPIONS!', highlighted: true }]);

  const inlineHighlight = DEFAULT_SUBTITLES[0]; // 7 TAHUN LALU DI KASTA 4 ITALIA (highlight: KASTA 4)
  const inlineLines = buildSubtitleLines(inlineHighlight);
  const highlightedText = inlineLines
    .flat()
    .filter((s) => s.highlighted)
    .map((s) => s.text)
    .join('');
  assert.equal(highlightedText, 'KASTA 4');
});
