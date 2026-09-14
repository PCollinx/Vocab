#!/usr/bin/env node
/**
 * One-time (safely re-runnable) backfill for the shared Firestore word
 * cache — see src/services/wordCache.ts for what reads this at runtime.
 *
 * Without this, the cache only warms up organically as real users request
 * words. This script seeds it up front from the curated word list so the
 * cache has broad coverage from day one, and skips any word that's already
 * cached so it's safe to re-run (e.g. after adding new curated words).
 *
 * Run with: node scripts/backfillWordCache.cjs
 *
 * firestore.rules requires sign-in to write cache entries (same rule every
 * real user's device satisfies once logged in — no special privilege here).
 * This script creates a throwaway account with a random, in-memory-only
 * password to satisfy that, and deletes the account again when it's done —
 * no credential is ever written to disk or reused between runs.
 */
const fs = require('fs');
const path = require('path');
const { doc, getDoc, setDoc, serverTimestamp } = require('firebase/firestore');
const { init, createThrowawayAccount, cleanupThrowawayAccount } = require('./lib/firestoreBot.cjs');

const { auth, db } = init();

const API_BASE_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en';

function extractWordEntries() {
  const src = fs.readFileSync(path.join(__dirname, '../src/data/wordList.ts'), 'utf8');
  const entries = [];
  const re = /\{\s*word:\s*'([^']+)',\s*category:\s*'([^']+)',\s*difficulty:\s*'([^']+)'\s*\}/g;
  let m;
  while ((m = re.exec(src))) {
    entries.push({ word: m[1], category: m[2], difficulty: m[3] });
  }
  return entries;
}

function resolvePhonetic(apiResponse) {
  if (apiResponse.phonetic) return apiResponse.phonetic;
  const withText = (apiResponse.phonetics || []).find((p) => p.text && p.text.trim());
  return withText?.text ?? '';
}

function resolveAudio(apiResponse) {
  const phonetics = apiResponse.phonetics || [];
  const mp3 = phonetics.find((p) => p.audio?.endsWith('.mp3'));
  if (mp3?.audio) return mp3.audio;
  const any = phonetics.find((p) => p.audio && p.audio.trim());
  return any?.audio;
}

// Mirrors transformAPIResponse() in src/services/dictionaryApi.ts — kept as
// a plain-JS duplicate here since this script runs under Node, not Metro.
function transform(apiResponse, category, difficulty) {
  const primaryMeaning = apiResponse.meanings?.[0];
  const primaryDefinition = primaryMeaning?.definitions?.[0];

  const meanings = (apiResponse.meanings || []).map((m) => ({
    partOfSpeech: m.partOfSpeech,
    definitions: (m.definitions || []).map((d) => ({
      definition: d.definition,
      ...(d.example ? { example: d.example } : {}),
    })),
    synonyms: m.synonyms ?? [],
    antonyms: m.antonyms ?? [],
  }));

  const synonyms = [];
  const antonyms = [];
  (apiResponse.meanings || []).forEach((m) => {
    synonyms.push(...(m.synonyms ?? []));
    antonyms.push(...(m.antonyms ?? []));
    (m.definitions || []).forEach((d) => {
      synonyms.push(...(d.synonyms ?? []));
      antonyms.push(...(d.antonyms ?? []));
    });
  });

  const word = {
    id: `${apiResponse.word}-${category}`,
    word: apiResponse.word,
    partOfSpeech: primaryMeaning?.partOfSpeech ?? 'noun',
    pronunciation: resolvePhonetic(apiResponse),
    definition: primaryDefinition?.definition ?? 'No definition available',
    synonyms: [...new Set(synonyms)].slice(0, 8),
    antonyms: [...new Set(antonyms)].slice(0, 8),
    meanings,
    category,
    difficulty,
  };
  const audioUrl = resolveAudio(apiResponse);
  if (audioUrl) word.audioUrl = audioUrl;
  if (primaryDefinition?.example) word.example = primaryDefinition.example;
  return word;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWord(word, attempt = 0) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${API_BASE_URL}/${encodeURIComponent(word.toLowerCase())}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!res.ok) {
      if (res.status >= 500 && attempt < 2) {
        await sleep(1500);
        return fetchWord(word, attempt + 1);
      }
      return null;
    }
    return await res.json();
  } catch {
    clearTimeout(timeoutId);
    if (attempt < 2) {
      await sleep(1500);
      return fetchWord(word, attempt + 1);
    }
    return null;
  }
}

async function main() {
  await createThrowawayAccount(auth);
  console.log(`Signed in as throwaway account ${auth.currentUser?.email}`);

  try {
    const entries = extractWordEntries();
    console.log(`Found ${entries.length} curated words. Checking cache / backfilling...`);

    let alreadyCached = 0;
    let newlyCached = 0;
    let failed = 0;

    for (const [i, entry] of entries.entries()) {
      const id = entry.word.toLowerCase();
      process.stdout.write(`[${i + 1}/${entries.length}] ${id} ... `);

      const existing = await getDoc(doc(db, 'words', id));
      if (existing.exists()) {
        console.log('already cached');
        alreadyCached++;
        continue;
      }

      const raw = await fetchWord(entry.word);
      if (!raw || !raw[0]) {
        console.log('FAILED (no live definition right now)');
        failed++;
        continue;
      }

      const word = transform(raw[0], entry.category, entry.difficulty);
      await setDoc(doc(db, 'words', id), { ...word, cachedAt: serverTimestamp() });
      console.log('cached');
      newlyCached++;

      await sleep(300); // be polite to the free dictionary API
    }

    console.log(
      `\nDone. Already cached: ${alreadyCached}, newly cached: ${newlyCached}, failed: ${failed}.`
    );
    if (failed > 0) {
      console.log('Re-run this script later to retry the failed words.');
    }
  } finally {
    await cleanupThrowawayAccount(auth);
    console.log('Cleaned up throwaway account.');
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
