#!/usr/bin/env node
/**
 * Builds the word pack bundled in the app, so every listed word works offline
 * and never waits on the dictionary API.
 *
 * Reads scripts/wordpack/words.txt, fetches each word once from
 * dictionaryapi.dev (responses are kept in scripts/wordpack/.cache.json, so a
 * rerun only fetches words it hasn't seen), leaves out words whose headline
 * definition is unusable, and writes:
 *
 *   src/data/wordPack/index.json    [word, category, difficulty][]
 *   src/data/wordPack/entries.json  { word: compact dictionary entry }
 *   scripts/wordpack/report.md      counts, and each word left out and why
 *
 * scripts/wordpack/examples.txt holds hand-written fixes, one per line:
 *   word: An example sentence.          becomes the headline's example
 *   word = Better definition.           replaces the headline definition
 *   word = adjective | Definition.      ...and its part of speech
 * Hand-written examples replace the dictionary's, so the sentence always
 * shows the sense the app displays.
 *
 * Usage:
 *   node scripts/buildWordPack.cjs             fetch what's missing, then build
 *   node scripts/buildWordPack.cjs --offline   build from the cache only
 *
 * Entries come from Wiktionary through dictionaryapi.dev and are licensed
 * CC BY-SA; the app must credit Wiktionary wherever it shows them.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(__dirname, 'wordpack/words.txt');
const EXAMPLES = path.join(__dirname, 'wordpack/examples.txt');
const CACHE = path.join(__dirname, 'wordpack/.cache.json');
const REPORT = path.join(__dirname, 'wordpack/report.md');
const OUT_DIR = path.join(ROOT, 'src/data/wordPack');
const API = 'https://api.dictionaryapi.dev/api/v2/entries/en/';

const CATEGORIES = ['everyday', 'academic', 'literature', 'science', 'history', 'business', 'arts', 'technology'];
const DIFFICULTIES = ['easy', 'medium', 'hard'];

// Size caps per word, applied after the headline sense is chosen and moved
// to the front, so it is always kept.
const MAX_MEANINGS = 4;
const MAX_DEFINITIONS = 6;
const MAX_RELATED = 8;
const MAX_EXAMPLE = 220;

// The API allows 450 requests per 5 minutes; stay under it.
const REQUEST_GAP_MS = 700;

const offline = process.argv.includes('--offline');

// ─── Source list ─────────────────────────────────────────────────────────────

function readSource() {
  const words = [];
  const seen = new Map();
  const duplicates = [];
  let group = null;
  fs.readFileSync(SOURCE, 'utf8').split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const header = line.match(/^##\s+(\w+)\s+(\w+)\s*$/);
    if (header) {
      const [, category, difficulty] = header;
      if (!CATEGORIES.includes(category) || !DIFFICULTIES.includes(difficulty)) {
        throw new Error(`words.txt line ${i + 1}: unknown group "${line}"`);
      }
      group = { category, difficulty };
      return;
    }
    if (line.startsWith('#')) return;
    if (!group) throw new Error(`words.txt line ${i + 1}: words before any ## group`);
    for (const token of line.split(/\s+/)) {
      const word = token.toLowerCase();
      if (!/^[a-z]+$/.test(word)) throw new Error(`words.txt line ${i + 1}: "${token}" is not a plain word`);
      if (seen.has(word)) {
        duplicates.push(`${word} (${group.category} ${group.difficulty}; kept ${seen.get(word)})`);
        continue;
      }
      seen.set(word, `${group.category} ${group.difficulty}`);
      words.push({ word, ...group });
    }
  });
  return { words, duplicates };
}

const PARTS_OF_SPEECH = ['noun', 'verb', 'adjective', 'adverb'];

/** { examples: word → sentence, definitions: word → { s?, d } } from examples.txt */
function readExamples() {
  const examples = new Map();
  const definitions = new Map();
  if (!fs.existsSync(EXAMPLES)) return { examples, definitions };
  fs.readFileSync(EXAMPLES, 'utf8').split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const ex = line.match(/^([a-z]+):\s+(.+)$/);
    const def = line.match(/^([a-z]+)\s+=\s+(?:([a-z]+)\s*\|\s*)?(.+)$/);
    if (ex) examples.set(ex[1], ex[2]);
    else if (def) {
      if (def[2] && !PARTS_OF_SPEECH.includes(def[2])) throw new Error(`examples.txt line ${i + 1}: unknown part of speech "${def[2]}"`);
      definitions.set(def[1], { s: def[2], d: def[3] });
    } else throw new Error(`examples.txt line ${i + 1}: expected "word: sentence" or "word = definition"`);
  });
  return { examples, definitions };
}

// ─── Fetching ────────────────────────────────────────────────────────────────

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadCache() {
  return fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
}

function saveCache(cache) {
  fs.writeFileSync(CACHE, JSON.stringify(cache));
}

/** { status, body } for a definite answer; null for a network failure. */
async function fetchWord(word) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(API + encodeURIComponent(word), { signal: AbortSignal.timeout(15000) });
      if (res.status === 429 || res.status >= 500) {
        await sleep(res.status === 429 ? 60000 : 3000);
        continue;
      }
      if (res.status === 404) return { status: 404 };
      if (!res.ok) return { status: res.status };
      return { status: 200, body: await res.json() };
    } catch {
      await sleep(3000);
    }
  }
  return null;
}

async function fillCache(words, cache) {
  const missing = words.filter(({ word }) => !cache[word]);
  if (!missing.length) return;
  console.log(`Fetching ${missing.length} words (about ${Math.ceil((missing.length * REQUEST_GAP_MS) / 60000)} min)…`);
  let done = 0;
  for (const { word } of missing) {
    const started = Date.now();
    const result = await fetchWord(word);
    if (result) cache[word] = result;
    done++;
    if (done % 25 === 0 || done === missing.length) {
      saveCache(cache);
      console.log(`  ${done}/${missing.length}`);
    }
    await sleep(Math.max(0, REQUEST_GAP_MS - (Date.now() - started)));
  }
}

// ─── Checking and compacting ─────────────────────────────────────────────────

const uniq = (list) => [...new Set(list.filter(Boolean).map((s) => s.trim()).filter(Boolean))];

// The app's old sense ranking (primaryMeaningIndex in src/utils/wordSense.ts).
const NUDGE = { adjective: 1, verb: 1, adverb: 0.5 };

// Words that mark a definition as the sense a category means: "browser" in
// Technology should be the program, not "a person or animal who browses".
const CATEGORY_SENSE = {
  technology: /\b(computers?|computing|software|programs?|programming|data|digital|networks?|internet|online|web|electronic|devices?|code|files?|users?|servers?|bytes?|bits|keyboard|screen|display|machines?|algorithms?|encrypt\w*|app|applications?|smartphones?|technolog\w*|hardware|memory|processors?|operating system|mobile|signal|circuit\w*|wireless|video|images?|aircraft|vehicles?|remotely|robots?|electric\w*|transmi\w*|cryptograph\w*|encod\w*|messages?|audio|streaming)\b/gi,
  science: /\b(biology|biological|chemistry|chemical|physics|physical|organisms?|cells?|atoms?|atomic|molecules?|molecular|energy|planets?|stars?|scientific|species|tissues?|genes?|genetic|elements?|plants?|animals?|earth|matter|particles?|reaction|blood|body|bodies|temperature|liquid|gas|solid|rock|water|light|force|orbit|disease|medicine|medical)\b/gi,
  arts: /\b(music|musical|art|arts|artistic|artists?|painting|paint|painted|sculpture|theatre|theater|dance|dancing|film|drawing|composition|stage|opera|performance|instruments?|singing|sung|voice|song|melody|notes?|pitch|tempo|canvas|colou?rs?|architecture|decorative|design|style)\b/gi,
  business: /\b(business|company|companies|money|financial|finance|markets?|trade|trading|commerce|commercial|payment|price|prices|economic|economy|employees?|customers?|goods|invest\w*|profit|tax|taxes|loans?|banks?|banking|debt|shares?|stock|sales?|sell|selling|buy|buying|contract|legal|law|property|capital|assets?|costs?|income)\b/gi,
  history: /\b(history|historical|historically|ancient|medieval|kings?|queens?|rulers?|empire|government|war|wars|military|state|political|politics|period|century|feudal|nations?|rule|ruled|power|reign|dynasty|army|soldiers?|people|society|tribe|land|lord|church|revolution)\b/gi,
  literature: /\b(literature|literary|poems?|poetry|poetic|verse|novels?|story|stories|narratives?|writing|written|writer|text|books?|rhetoric|rhetorical|figure of speech|characters?|play|drama|dramatic|words?|phrases?|author|lines?|syllables?|speech|language|expression|tale|fiction)\b/gi,
  academic: /\b(study|studies|research|argument|logic|logical|knowledge|theory|theories|reasoning|philosophy|philosophical|academic|scholars?|scholarly|science|scientific|method|analysis|concept|statement|proposition|university|students?|teaching|learning|thought)\b/gi,
};
// "The state of being latent.", "Of or pertaining to strategy.": a short
// definition that only points back at the word itself.
const CIRCULAR_SHAPE = /^(\([^)]*\)\s*)?(the |an? )?((state|quality|property|act|condition|fact|process) of (being )?|of,? (or )?(relating|pertaining) to|relating to|pertaining to|in the form of|having the form of|capable of being)\b[^.;]{0,30}[.;]?$/i;
const isCircular = (word, def) =>
  CIRCULAR_SHAPE.test(def) && def.toLowerCase().includes(word.slice(0, Math.min(4, word.length)));
const LABELLED_OLD = /^\(([^)]*\b(obsolete|archaic|dated|rare|historical)\b[^)]*)\)/i;

/**
 * Index [meaning, definition] of the headline sense: the most-defined
 * meaning (nudged to adjectives and verbs, as the app used to pick it),
 * strongly preferring a definition that fits the word's category, and
 * avoiding old senses and definitions that use the word itself.
 */
function chooseSense(word, meanings, category) {
  const self = new RegExp(`\\b${word}`, 'i');
  const fits = CATEGORY_SENSE[category];
  let best = [0, 0];
  let bestScore = -Infinity;
  meanings.forEach((m, mi) => {
    // Later entries are other etymologies ("bard" the horse armour after
    // "bard" the poet); later definitions are usually rarer senses.
    const base = m.d.length + (NUDGE[m.s] ?? 0) - (m.e > 0 ? 10 : 0);
    m.d.forEach(([def], di) => {
      let score = base - di * 2;
      const hits = fits ? (def.match(fits) || []).length : 0;
      if (hits) score += 100 + 10 * Math.min(hits - 1, 3);
      if (LABELLED_OLD.test(def) || BAD_LABEL.test(def)) score -= 50;
      if (FORM_OF.test(def)) score -= 50;
      if (isCircular(word, def)) score -= 20;
      if (self.test(def)) score -= 5;
      if (score > bestScore) {
        best = [mi, di];
        bestScore = score;
      }
    });
  });
  return best;
}

/**
 * Compact entry: { p: phonetic, m: [{ s: partOfSpeech, d: [[definition, example?]], y: synonyms, n: antonyms }] }
 * The headline sense is always m[0].d[0]; the app shows it as stored.
 */
function compact(body, word, category) {
  // The API splits a word into one entry per etymology ("drone" the bee and
  // "drone" the aircraft); pool them so every sense can be considered.
  const apis = body.filter((a) => a.word.toLowerCase() === word);
  const phonetic = apis.map((a) => a.phonetic || (a.phonetics || []).find((p) => p.text && p.text.trim())?.text).find(Boolean) || '';
  let meanings = apis.flatMap((a, entry) => (a.meanings || []).map((m) => ({ ...m, entry })))
    .map((m) => {
      const defs = (m.definitions || []).filter((d) => d.definition && d.definition.trim());
      return {
        e: m.entry,
        s: m.partOfSpeech,
        d: defs.map((d) => {
          const ex = d.example && d.example.length <= MAX_EXAMPLE ? d.example : undefined;
          return ex ? [d.definition, ex] : [d.definition];
        }),
        y: uniq([...(m.synonyms || []), ...defs.flatMap((d) => d.synonyms || [])]).slice(0, MAX_RELATED),
        n: uniq([...(m.antonyms || []), ...defs.flatMap((d) => d.antonyms || [])]).slice(0, MAX_RELATED),
      };
    })
    .filter((m) => m.s && m.d.length);
  if (meanings.length) {
    const [mi, di] = chooseSense(word, meanings, category);
    const head = meanings[mi];
    head.d = [head.d[di], ...head.d.filter((_, i) => i !== di)];
    meanings = [head, ...meanings.filter((_, i) => i !== mi)];
  }
  meanings = meanings.slice(0, MAX_MEANINGS);
  for (const m of meanings) {
    delete m.e;
    m.d = m.d.slice(0, MAX_DEFINITIONS);
    if (!m.y.length) delete m.y;
    if (!m.n.length) delete m.n;
  }
  return { p: phonetic, m: meanings };
}

/** Whether the stored headline fits the word's category (always true for everyday). */
function fitsCategory(entry, category) {
  const fits = CATEGORY_SENSE[category];
  return !fits || (entry.m[0].d[0][0].match(fits) || []).length > 0;
}

const FORM_OF = /^(\([^)]*\)\s*)?(alternative|archaic|obsolete|dated|rare|nonstandard|informal|plural|simple|past|present|third|comparative|superlative|misspelling|abbreviation|initialism|acronym|contraction|eye dialect|synonym)\b[^.]{0,40}?\bof\b/i;
const BAD_LABEL = /^\(([^)]*\b(obsolete|archaic|vulgar|offensive|slur|derogatory|ethnic|pejorative)\b[^)]*)\)/i;
const NAME_ONLY = /^(a |an )?(surname|given name|male given name|female given name|placename|place name)\b/i;

/** Why the word can't go in the pack, or null when it can. */
function rejection(word, category, cached) {
  if (!cached) return 'not fetched (network)';
  if (cached.status === 404) return 'not in the dictionary';
  if (cached.status !== 200) return `dictionary error ${cached.status}`;
  const api = cached.body?.[0];
  if (!api) return 'empty response';
  if (api.word.toLowerCase() !== word) return `dictionary returned "${api.word}"`;
  const entry = compact(cached.body, word, category);
  if (!entry.m.length) return 'no definitions';
  const headline = entry.m[0].d[0][0];
  if (FORM_OF.test(headline)) return `headline is a form of another word: "${headline}"`;
  if (BAD_LABEL.test(headline)) return `headline sense is labelled: "${headline}"`;
  if (isCircular(word, headline)) return `headline only restates the word: "${headline}"`;
  if (NAME_ONLY.test(headline)) return `headline is a name: "${headline}"`;
  if (headline.replace(/^\([^)]*\)\s*/, '').length < 10) return `headline too short: "${headline}"`;
  return null;
}

// ─── Output ──────────────────────────────────────────────────────────────────

// Stable order by hash, so categories are mixed (the word of the day walks
// this list) and adding a word doesn't reshuffle the rest.
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function writeOutputs(words, cache, duplicates, { examples, definitions }) {
  const kept = [];
  const rejected = [];
  const offTopic = [];
  const noExample = [];
  const oddExamples = [];
  const entries = {};
  let withExample = 0;
  for (const w of words) {
    const reason = rejection(w.word, w.category, cache[w.word]);
    if (reason) {
      rejected.push({ ...w, reason });
      continue;
    }
    const entry = compact(cache[w.word].body, w.word, w.category);
    const ownDef = definitions.get(w.word);
    if (ownDef) {
      entry.m[0].d[0] = [ownDef.d];
      if (ownDef.s) entry.m[0].s = ownDef.s;
    }
    const own = examples.get(w.word);
    if (own) entry.m[0].d[0] = [entry.m[0].d[0][0], own];
    if (!entry.m[0].d[0][1]) noExample.push(w.word);
    if (own && !own.toLowerCase().includes(w.word.slice(0, Math.max(3, w.word.length - 3)))) {
      oddExamples.push(`${w.word}: ${own}`);
    }
    entries[w.word] = entry;
    if (!fitsCategory(entry, w.category)) offTopic.push(`${w.word} (${w.category} ${w.difficulty}): "${entry.m[0].d[0][0]}"`);
    if (entry.m.some((m) => m.d.some((d) => d[1]))) withExample++;
    kept.push(w);
  }
  const keptWords = new Set(kept.map((w) => w.word));
  const unusedExamples = [...new Set([...examples.keys(), ...definitions.keys()])].filter((w) => !keptWords.has(w));
  kept.sort((a, b) => hash(a.word) - hash(b.word) || a.word.localeCompare(b.word));

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const index = {
    source: 'Wiktionary via dictionaryapi.dev, CC BY-SA 3.0',
    words: kept.map((w) => [w.word, w.category, w.difficulty]),
  };
  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), JSON.stringify(index));
  const sortedEntries = Object.fromEntries(Object.keys(entries).sort().map((k) => [k, entries[k]]));
  fs.writeFileSync(path.join(OUT_DIR, 'entries.json'), JSON.stringify(sortedEntries));

  // Report
  const count = (c, d) => kept.filter((w) => w.category === c && (!d || w.difficulty === d)).length;
  const lines = [
    '# Word pack report',
    '',
    'Generated by `node scripts/buildWordPack.cjs`. Do not edit by hand.',
    '',
    `**${kept.length} words** in the pack; ${withExample} have at least one example sentence. ${rejected.length} left out, ${duplicates.length} duplicates in words.txt.`,
    '',
    '| Category | Easy | Medium | Hard | Total |',
    '|---|---:|---:|---:|---:|',
    ...CATEGORIES.map((c) => `| ${c} | ${DIFFICULTIES.map((d) => count(c, d)).join(' | ')} | ${count(c)} |`),
    `| **all** | ${DIFFICULTIES.map((d) => kept.filter((w) => w.difficulty === d).length).join(' | ')} | ${kept.length} |`,
    '',
    '## Left out',
    '',
    ...(rejected.length ? rejected.map((r) => `- **${r.word}** (${r.category} ${r.difficulty}): ${r.reason}`) : ['None.']),
    '',
    '## Example sentences',
    '',
    `${noExample.length} words have no example for their headline definition; add them to examples.txt.`,
    '',
    ...(noExample.length ? [noExample.join(', ')] : []),
    '',
    ...(oddExamples.length ? ['Hand-written examples that don\'t seem to use the word:', '', ...oddExamples.map((o) => `- ${o}`), ''] : []),
    ...(unusedExamples.length ? [`Examples for words not in the pack (ignored): ${unusedExamples.join(', ')}`, ''] : []),
    '## Headline sense not obviously in its category',
    '',
    'Kept, but worth a look: the main definition shown has none of the category\'s key words.',
    '',
    ...(offTopic.length ? offTopic.map((o) => `- ${o}`) : ['None.']),
    '',
    '## Duplicates in words.txt',
    '',
    ...(duplicates.length ? duplicates.map((d) => `- ${d}`) : ['None.']),
    '',
  ];
  fs.writeFileSync(REPORT, lines.join('\n'));

  const kb = (f) => (fs.statSync(path.join(OUT_DIR, f)).size / 1024).toFixed(0);
  console.log(`Pack: ${kept.length} words (index ${kb('index.json')} KB, entries ${kb('entries.json')} KB). Left out: ${rejected.length}. Report: scripts/wordpack/report.md`);
}

async function main() {
  const { words, duplicates } = readSource();
  const cache = loadCache();
  if (!offline) await fillCache(words, cache);
  writeOutputs(words, cache, duplicates, readExamples());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
