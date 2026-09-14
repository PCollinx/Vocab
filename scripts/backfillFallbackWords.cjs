#!/usr/bin/env node
/**
 * Seeds the shared Firestore word cache directly from the bundled
 * FALLBACK_WORDS data (src/data/fallbackWords.ts) — no live dictionary API
 * call involved, so it works even while api.dictionaryapi.dev is down (as
 * observed repeatedly this session).
 *
 * This is a stopgap for backfillWordCache.cjs, which needs the live API and
 * so can't make progress during an outage: run this one first to guarantee
 * the ~100 fallback-covered words are cached immediately, then run
 * backfillWordCache.cjs later (once the live API recovers) to fill in the
 * rest of the curated list.
 *
 * Run with: node scripts/backfillFallbackWords.cjs
 */
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ts = require('typescript');
const { doc, getDoc, setDoc, serverTimestamp } = require('firebase/firestore');
const { init, createThrowawayAccount, cleanupThrowawayAccount } = require('./lib/firestoreBot.cjs');

const { auth, db } = init();

// fallbackWords.ts is plain TS (interfaces + a couple of helper functions,
// no JSX/decorators), so a single-file transpile is enough to load it under
// plain Node without adding a ts-node/tsx dependency to the project.
function loadFallbackWords() {
  const filePath = path.join(__dirname, '../src/data/fallbackWords.ts');
  const source = fs.readFileSync(filePath, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  });

  const m = new Module(filePath, module);
  m.filename = filePath;
  m.paths = Module._nodeModulePaths(path.dirname(filePath));
  m._compile(outputText, filePath);

  return m.exports.FALLBACK_WORDS;
}

async function main() {
  await createThrowawayAccount(auth);
  console.log(`Signed in as throwaway account ${auth.currentUser?.email}`);

  try {
    const words = loadFallbackWords();
    console.log(`Loaded ${words.length} bundled fallback words. Seeding cache...`);

    let alreadyCached = 0;
    let seeded = 0;

    for (const [i, word] of words.entries()) {
      const id = word.word.toLowerCase();
      process.stdout.write(`[${i + 1}/${words.length}] ${id} ... `);

      const existing = await getDoc(doc(db, 'words', id));
      if (existing.exists()) {
        console.log('already cached');
        alreadyCached++;
        continue;
      }

      await setDoc(doc(db, 'words', id), { ...word, cachedAt: serverTimestamp() });
      console.log('seeded');
      seeded++;
    }

    console.log(`\nDone. Already cached: ${alreadyCached}, newly seeded: ${seeded}.`);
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
