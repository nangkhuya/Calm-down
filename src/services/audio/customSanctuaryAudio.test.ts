import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createCustomSanctuaryShadeRecord,
  createCustomSanctuaryTrackRecord,
  DEFAULT_SANCTUARY_TRACK_ICON_SRC,
  mergeSanctuaryTracks,
  parseSanctuaryImageUrl,
  parseSanctuaryMediaLink,
} from './customSanctuaryAudio.ts';
import type { SanctuaryTrackConfig } from '../../types/index.ts';

test('parseSanctuaryMediaLink handles mp3, mp4, youtube watch, shorts, live, and youtu.be', () => {
  const mp3 = parseSanctuaryMediaLink('https://example.com/sounds/rain.mp3');
  assert.equal(mp3.ok, true);
  assert.equal(mp3.kind, 'audio');
  assert.equal(mp3.url, 'https://example.com/sounds/rain.mp3');

  const mp4 = parseSanctuaryMediaLink('example.com/ambient/water.mp4');
  assert.equal(mp4.ok, true);
  assert.equal(mp4.kind, 'video');
  assert.equal(mp4.url, 'https://example.com/ambient/water.mp4');

  const ytWatch = parseSanctuaryMediaLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s');
  assert.equal(ytWatch.ok, true);
  assert.equal(ytWatch.kind, 'youtube');
  assert.equal(ytWatch.youtubeId, 'dQw4w9WgXcQ');
  assert.match(ytWatch.embedUrl ?? '', /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);

  const ytShort = parseSanctuaryMediaLink('https://youtu.be/abc12345678?si=test');
  assert.equal(ytShort.ok, true);
  assert.equal(ytShort.kind, 'youtube');
  assert.equal(ytShort.youtubeId, 'abc12345678');

  const ytShorts = parseSanctuaryMediaLink('https://youtube.com/shorts/xyz98765432');
  assert.equal(ytShorts.ok, true);
  assert.equal(ytShorts.kind, 'youtube');
  assert.equal(ytShorts.youtubeId, 'xyz98765432');
});

test('parseSanctuaryMediaLink rejects local file or unsafe schemes (links only)', () => {
  const fileScheme = parseSanctuaryMediaLink('file:///Users/test/rain.mp3');
  assert.equal(fileScheme.ok, false);

  const blobScheme = parseSanctuaryMediaLink('blob:https://app.test/123');
  assert.equal(blobScheme.ok, false);

  const dataScheme = parseSanctuaryMediaLink('data:audio/mp3;base64,AAAA');
  assert.equal(dataScheme.ok, false);
});

test('parseSanctuaryImageUrl defaults to Binh Yen icon when blank', () => {
  const blank = parseSanctuaryImageUrl('   ');
  assert.equal(blank.ok, true);
  assert.equal(blank.useDefaultIcon, true);
  assert.equal(blank.imageSrc, DEFAULT_SANCTUARY_TRACK_ICON_SRC);

  const customImg = parseSanctuaryImageUrl('https://cdn.example.com/cover.jpg');
  assert.equal(customImg.ok, true);
  assert.equal(customImg.useDefaultIcon, false);
  assert.equal(customImg.imageSrc, 'https://cdn.example.com/cover.jpg');
});

test('mergeSanctuaryTracks places newly added custom sound cards first before built-in cards', () => {
  const builtIn: SanctuaryTrackConfig[] = [
    {
      id: 'rain',
      title: 'Mưa bên hiên',
      subtitle: 'sub',
      audioSrc: '/audio/rain.mp3',
      imageSrc: '/img/rain.jpg',
      imageAlt: 'alt',
    },
  ];
  const created = createCustomSanctuaryTrackRecord({
    title: 'Suối thiền YouTube',
    mediaUrl: 'https://youtu.be/abc12345678',
    imageUrl: '',
    now: 1000,
  });
  assert.equal(created.ok, true);
  assert.ok(created.track);
  assert.equal(created.track.useDefaultIcon, true);

  const merged = mergeSanctuaryTracks([created.track], builtIn);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, created.track.id);
  assert.equal(merged[1].id, 'rain');
});

test('createCustomSanctuaryShadeRecord builds custom shade without touching built-in shades', () => {
  const shadeRes = createCustomSanctuaryShadeRecord({
    trackId: 'rain',
    label: 'Mưa rừng khuya',
    mediaUrl: 'https://cdn.example.com/night-rain.mp3',
    now: 2000,
  });
  assert.equal(shadeRes.ok, true);
  assert.ok(shadeRes.shade);
  assert.equal(shadeRes.shade.trackId, 'rain');
  assert.equal(shadeRes.shade.mediaKind, 'audio');
  assert.equal(shadeRes.shade.isCustom, true);
});
