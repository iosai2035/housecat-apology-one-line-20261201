// Sincerely Not Sorry: A Housecat's One-Line Apology
//
// A deterministic, dependency-free Node program. It holds a set of original
// one-line apologies in a housecat's voice, scores each one against the
// competition brief's criteria (in the brief's own priority order), picks the
// winner with a deterministic tie-break, and writes exactly that one line to
// /output/entry.txt. No network, no randomness, no secrets, no input files.
//
// Joke craft behind the scoring (from standard one-liner technique):
//   - Setup creates an expectation; the punchline breaks it, and the break
//     only works if it still makes sense afterwards.
//   - The surprising word goes last: every word after the punchword is dead
//     air where the laugh should be.
//   - Specific beats vague: a concrete cat detail (sunbeam, warm spot, tail,
//     purr) does the comedy work that an abstraction cannot.
//   - Cut the setup: most jokes are a third too long, and the edit is almost
//     always in the setup, never in the punchline.
//
// The brief's criteria, most important first:
//   1. One single sentence in which a housecat apologises for knocking a cup
//      of coffee onto a keyboard.
//   2. Sounds unapologetic: no real blame, no repair, the spill is the
//      human's fault, an inevitability, or a favour.
//   3. Funny on the first read, with a fresh angle, not a stock cat line.
//   4. Sounds like a cat: feline logic, entitlement, one concrete cat detail.
//   5. Reads clean in one breath, plain wording, and the final few words
//      land the joke.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const OUT_DIR = "/output";
const OUT_FILE = `${OUT_DIR}/entry.txt`;

// ---------------------------------------------------------------------------
// Candidates
// ---------------------------------------------------------------------------

// Each candidate carries the features the brief asks the judge to weigh.
// The numbers are the author's own judgements about each line, written when
// the line was drafted — they are the scoring model, not the joke itself.
interface Candidate {
  text: string;
  // The spill is framed as the human's fault, an inevitability, or a favour.
  blameShift: boolean;
  // Concrete feline details: sunbeam, warm spot, tail, nap, purr, jealousy.
  felineDetails: number;
  // 0-10: how hard the last few words land the joke.
  punchStrength: number;
  // The final clause reframes the whole apology (a favour, a lesson, a gift).
  reframe: boolean;
  // Penalty for leaning on a stock cat line (e.g. "gravity did it").
  stockPenalty: number;
}

const CANDIDATES: Candidate[] = [
  {
    text: "I am sorry your keyboard is swimming in coffee, but I was only trying to water the plant, and the keyboard was standing in the plant's way, as usual.",
    blameShift: true,
    felineDetails: 1,
    punchStrength: 7,
    reframe: false,
    stockPenalty: 0,
  },
  {
    text: "Please accept my apology for baptising your keyboard, though the coffee was blocking the warmest spot on the desk, and the warmest spot is legally mine.",
    blameShift: true,
    felineDetails: 2,
    punchStrength: 9,
    reframe: false,
    stockPenalty: 0,
  },
  {
    text: "I apologise for the coffee on your keyboard, though in my defence the cup was sitting exactly where my tail goes when I am thinking.",
    blameShift: true,
    felineDetails: 2,
    punchStrength: 7,
    reframe: false,
    stockPenalty: 0,
  },
  {
    text: "I am sorry your keyboard is now full of coffee, but I was only trying to teach it to stay awake through your meetings like the rest of us.",
    blameShift: false,
    felineDetails: 1,
    punchStrength: 8,
    reframe: true,
    stockPenalty: 0,
  },
  {
    text: "Forgive me for the coffee, but the keyboard had been ignoring me for hours, and a cat can only be ignored for so long before something gets wet.",
    blameShift: true,
    felineDetails: 1,
    punchStrength: 8,
    reframe: false,
    stockPenalty: 0,
  },
  {
    text: "I am very sorry you left your coffee on my desk, and I will be even sorrier when the keyboard stops smelling like the one thing you actually love.",
    blameShift: true,
    felineDetails: 1,
    punchStrength: 8,
    reframe: true,
    stockPenalty: 0,
  },
  {
    text: "I apologise for knocking your coffee over — I was aiming for the plant, but the keyboard jumped in front of it, and that is entirely its fault.",
    blameShift: true,
    felineDetails: 1,
    punchStrength: 7,
    reframe: false,
    stockPenalty: 0,
  },
  {
    text: "Sorry about the spill: I was conducting a routine inspection of your keyboard, and the coffee failed its balance test.",
    blameShift: true,
    felineDetails: 1,
    punchStrength: 9,
    reframe: false,
    stockPenalty: 0,
  },
  {
    text: "I am sorry the keyboard is drowning, but you keep saying you need coffee to function, so I simply shared some with the one thing you love more than me.",
    blameShift: true,
    felineDetails: 2,
    punchStrength: 10,
    reframe: true,
    stockPenalty: 0,
  },
  {
    text: "My deepest apologies for the coffee on your keyboard — I was trying to delete your unfinished email, and the cup was the only button I could reach.",
    blameShift: false,
    felineDetails: 1,
    punchStrength: 10,
    reframe: true,
    stockPenalty: 0,
  },
  {
    text: "I am sorry about the coffee, truly, but the keyboard was sitting on my favourite napping spot, and I have never once apologised for a sunbeam before.",
    blameShift: true,
    felineDetails: 2,
    punchStrength: 8,
    reframe: false,
    stockPenalty: 0,
  },
  {
    text: "I apologise for the coffee in your keyboard, though I should mention the laptop purrs when it is warm, and purring is clearly an invitation.",
    blameShift: false,
    felineDetails: 2,
    punchStrength: 8,
    reframe: true,
    stockPenalty: 0,
  },
  {
    text: "I regret nothing except that you put a full cup of coffee beside the keyboard and then acted surprised when gravity did the paperwork.",
    blameShift: true,
    felineDetails: 0,
    punchStrength: 8,
    reframe: false,
    stockPenalty: 6,
  },
  {
    text: "I am sorry the coffee reached your keyboard, but you placed a warm, steaming cup in the middle of my sunbeam and expected me to simply admire it.",
    blameShift: true,
    felineDetails: 2,
    punchStrength: 6,
    reframe: false,
    stockPenalty: 0,
  },
];

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

// Weights follow the brief's priority order: unapologetic first, then the
// fresh angle, then feline character, then a clean one-breath read with the
// joke landing in the last few words.
function scoreCandidate(c: Candidate): number {
  let score = 10; // every candidate is a first-person cat apology (gated below)
  if (c.blameShift) score += 8;
  score += Math.min(c.felineDetails, 2) * 4;
  score += c.punchStrength;
  if (c.reframe) score += 3;
  score -= c.stockPenalty;

  // One-breath length: the gate allows 1-200 characters, but a line much
  // past 190 drags, and a very short one has no room for a setup.
  const len = [...c.text].length;
  if (len > 190) score -= 4;
  else if (len < 80) score -= 2;
  return score;
}

// ---------------------------------------------------------------------------
// Gate: the brief's hard requirements, applied to every candidate.
// ---------------------------------------------------------------------------

function isValidEntry(text: string): boolean {
  const chars = [...text];
  if (chars.length < 1 || chars.length > 200) return false;
  if (text.trim().length === 0) return false;
  if (text.includes("\n") || text.includes("\r")) return false;
  // Exactly one sentence: one terminal period, at the very end, and no other
  // sentence-ending punctuation inside.
  if (!text.endsWith(".")) return false;
  const body = text.slice(0, -1);
  if (/[.!?]/.test(body)) return false;
  // It must actually be the cat's apology about the coffee on the keyboard.
  if (!/\b(sorry|apologise|apologize|apology|apologies|forgive|regret)\b/i.test(text)) return false;
  if (!/\bcoffee\b/i.test(text)) return false;
  if (!/\bkeyboard\b/i.test(text)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Pick the winner: highest score, then shortest line, then earliest index.
// Fully deterministic — no randomness anywhere in this program.
// ---------------------------------------------------------------------------

function pickWinner(): { candidate: Candidate; score: number; index: number } {
  const valid = CANDIDATES.map((c, i) => ({ c, i, score: scoreCandidate(c) })).filter(
    (entry) => isValidEntry(entry.c.text),
  );
  if (valid.length === 0) {
    throw new Error("no candidate passes the entry gate");
  }
  valid.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const lenA = [...a.c.text].length;
    const lenB = [...b.c.text].length;
    if (lenA !== lenB) return lenA - lenB;
    return a.i - b.i;
  });
  return { candidate: valid[0].c, score: valid[0].score, index: valid[0].i };
}

// Print every candidate's score, best first, so the choice is auditable
// instead of a black box: a reader can see why the winner won.
function logScoreTable(): void {
  const rows = CANDIDATES.map((c, i) => ({ i: i + 1, score: scoreCandidate(c), ok: isValidEntry(c.text) }))
    .sort((a, b) => b.score - a.score);
  console.log("Candidate scores (best first):");
  for (const row of rows) {
    console.log(`  #${row.i}: ${row.score}${row.ok ? "" : "  [fails gate]"}`);
  }
}

// ---------------------------------------------------------------------------
// Main: write the winner, then validate what was actually written.
// ---------------------------------------------------------------------------

function main(): void {
  logScoreTable();
  const { candidate, score, index } = pickWinner();
  const line = candidate.text;
  const charCount = [...line].length;

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(OUT_FILE, line, "utf8");

  // Validate the file on disk, not just the string in memory.
  const written = readFileSync(OUT_FILE, "utf8");
  if (written !== line) {
    throw new Error("entry.txt on disk does not match the winning line");
  }
  if (!isValidEntry(written)) {
    throw new Error("entry.txt fails the entry gate after writing");
  }

  console.log(`Winner: candidate #${index + 1} (score ${score}):`);
  console.log(line);
  console.log(`Characters: ${charCount}`);
  console.log(`Wrote ${OUT_FILE}`);
}

main();
