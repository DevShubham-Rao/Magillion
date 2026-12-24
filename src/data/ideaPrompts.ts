import type { CardFace, QuestionCategory, QuestionDefinition, ScryfallCard } from '../types/mtg';
import { faceHasSubtype, faceHasType, getFaces, stripReminderText } from '../lib/cardFaces';
import { cardColors, cardNames, cardQuestion, typeSummary } from './questionFactories';

/**
 * Prompts about what a card does, makes or is called, rather than which
 * keyword it has. Anyone who has played a while can answer these without
 * knowing Magic's obscure creature types or old ability words.
 *
 * Tests may only use facts that are the same on every printing: name, types,
 * rules text, colors, costs and stats. The card data holds one printing per
 * card, so artist, set, rarity or flavor text would turn away right answers.
 */

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const text = (face: CardFace) => stripReminderText(face.oracleText);
/** Rules text without the "whenever …," part of each trigger, which describes what others do. */
const effects = (face: CardFace) => text(face).replace(/\bwhenever [^,.]*,/gi, '');
const landText = (face: CardFace) => text(face).replace(/\bnonland permanents?\b/gi, '');
const LAND = '\\b(?:lands?|permanents?|plains|islands?|swamps?|mountains?|forests?)\\b';
const TAPS_FOR_MANA = /\{T\}[^\n]*\badd\b/i;
const DRAWS = /\bdraws?\b(?! step)[^.]*\bcards?\b/i;
const is = (face: CardFace, ...types: string[]) => types.some((t) => faceHasType(face, t));

interface Idea {
  id: string;
  /** Completes "Name …", without the period. */
  ask: string;
  label: string;
  hint: string;
  query: string;
  test: (face: CardFace, card: ScryfallCard) => boolean;
}

/** One face has to pass the test by itself. */
const ideas = (category: QuestionCategory, list: Idea[]): QuestionDefinition[] =>
  list.map(({ id, ask, label, hint, query, test }) =>
    cardQuestion({
      id,
      category,
      query,
      prompt: `Name ${ask}.`,
      shortLabel: label,
      hint,
      accept: (card) => getFaces(card).find((f) => test(f, card)) ?? false,
      failTitle: 'Not quite',
      failReason: (card) => `${typeSummary(card)}. It isn’t ${ask}.`,
    }),
  );

/* ------------------------------------------------------------------------ */
/* What it does                                                              */
/* ------------------------------------------------------------------------ */

const EFFECTS = ideas('effect', [
  {
    id: 'does-three-damage', ask: 'a card that deals exactly 3 damage', label: 'Deals 3 damage',
    hint: 'Lightning Bolt’s number. The rules text has to say “3 damage”.',
    query: 'o:"3 damage"', test: (f) => /\bdeals? 3 damage\b/i.test(text(f)),
  },
  {
    id: 'does-damage-sweep', ask: 'a card that damages every creature', label: 'Damage sweeper',
    hint: 'Damage “to each creature”, or to each creature of some kind.',
    query: 'o:damage o:"each" o:creature',
    test: (f) => /\bdamage\b[^.]*\b(?:to|and) each (?:[\w-]+ ){0,4}creature\b/i.test(text(f)),
  },
  {
    id: 'does-destroy-creature', ask: 'a card that says “destroy target creature”', label: 'Destroy target creature',
    hint: 'Those three words in a row. “Destroy target nonblack creature” doesn’t count.',
    query: 'o:"destroy target creature"', test: (f) => /\bdestroy target creature\b/i.test(text(f)),
  },
  {
    id: 'does-exile-creature', ask: 'a card that says “exile target creature”', label: 'Exile target creature',
    hint: 'Swords to Plowshares and friends. Those three words in a row.',
    query: 'o:"exile target creature"', test: (f) => /\bexile target creature\b/i.test(text(f)),
  },
  {
    id: 'does-destroy-artifact', ask: 'a card that can destroy an artifact', label: 'Artifact removal',
    hint: '“Destroy” has to be in the text. Cards that destroy any permanent count too.',
    query: 'o:destroy (o:artifact or o:permanent)',
    test: (f) => /\bdestroys? [^.]*\b(?:artifacts?|permanents?)\b/i.test(text(f)),
  },
  {
    id: 'does-destroy-land', ask: 'a card that can destroy a land', label: 'Land destruction',
    hint: '“Destroy” has to be in the text. Any permanent, or a kind of land like Islands, counts. “Nonland” doesn’t.',
    query: 'o:destroy (o:land or o:permanent or o:plains or o:island or o:swamp or o:mountain or o:forest)',
    test: (f) => new RegExp(`\\bdestroys? [^.]*${LAND}`, 'i').test(landText(f)),
  },
  {
    id: 'does-bounce-creature', ask: 'a card that can return a creature to its owner’s hand', label: 'Bounce spell',
    hint: 'Cards that return any permanent count too.',
    query: 'o:return o:hand (o:creature or o:permanent)',
    test: (f) => /\breturns? (?:(?!graveyard)[^.])*\b(?:creatures?|permanents?)\b(?:(?!graveyard)[^.])*\bowners?[’'](?:s)? hands?\b/i.test(text(f)),
  },
  {
    id: 'does-tutor', ask: 'a card that searches your library for any card', label: 'Tutor for anything',
    hint: 'No limits on what you find: “search your library for a card”.',
    query: 'o:search o:"library for"',
    test: (f) => /\bsearch(?:es)? (?:your|their) library for (?:a|any|two|three|up to \w+) cards?(?:,| and| then|\.)/i.test(text(f)),
  },
  {
    id: 'does-draw-two', ask: 'a card that says “draw two cards”', label: 'Draw two cards',
    hint: 'Exactly two, written in the rules text.',
    query: 'o:"two cards"', test: (f) => /\bdraws? two cards\b/i.test(text(f)),
  },
  {
    id: 'does-draw-three', ask: 'a card that says “draw three cards”', label: 'Draw three cards',
    hint: 'Ancestral Recall’s number, written in the rules text.',
    query: 'o:"three cards"', test: (f) => /\bdraws? three cards\b/i.test(text(f)),
  },
  {
    id: 'does-draw-seven', ask: 'a card that says “draw seven cards”', label: 'Draw seven cards',
    hint: 'A whole new hand. “Draws seven cards” counts too.',
    query: 'o:"seven cards"', test: (f) => /\bdraws? seven cards\b/i.test(text(f)),
  },
  {
    id: 'does-group-draw', ask: 'a card that lets every player draw', label: 'Everyone draws',
    hint: '“Each player draws…”, or an extra card in each player’s draw step.',
    query: 'o:"each player" o:draw',
    test: (f) => /\beach player\b(?![^.]*\bcan[’']t draw)[^.]*\bdraws?\b(?! step)/i.test(text(f)),
  },
  {
    id: 'does-extra-land', ask: 'a card that lets you play extra lands', label: 'Extra land drops',
    hint: '“You may play an additional land”. Putting a land onto the battlefield doesn’t count.',
    query: 'o:play o:land',
    test: (f) => /\b(?:additional|any number of) lands?\b/i.test(text(f)) && /\bplay\b/i.test(text(f)),
  },
  {
    id: 'does-extra-combat', ask: 'a card that gives you an extra combat phase', label: 'Extra combat',
    hint: '“There is an additional combat phase”.',
    query: 'o:"combat phase"', test: (f) => /\badditional combat phases?\b/i.test(text(f)),
  },
  {
    id: 'does-copy-spell', ask: 'a card that copies a spell', label: 'Copies a spell',
    hint: '“Copy target instant or sorcery spell”, “copy that spell” and similar. Storm counts too.',
    query: '(o:storm or ((o:copy or o:copies) o:spell))',
    test: (f) => /^storm\b/im.test(text(f)) || (/\bcop(?:y|ies) (?:target (?:[\w,]+ ){0,6}spell|that spell|it|this spell)\b/i.test(text(f)) && /\bspell\b/i.test(text(f))),
  },
  {
    id: 'does-clone', ask: 'a card that can become a copy of a creature', label: 'Clone',
    hint: '“Enter as a copy of any creature” or “becomes a copy of target creature”. Making a token copy doesn’t count.',
    query: 'o:"copy of"',
    test: (f) => /\b(?:enters? (?:the battlefield )?as|becomes?) a copy of (?:that card|it\b|[^.]*\b(?:creature|permanent)\b)/i.test(text(f)),
  },
  {
    id: 'does-sac-outlet', ask: 'a card that says “sacrifice a creature”', label: 'Sacrifice a creature',
    hint: 'Those words in a row. “Sacrifice another creature” counts too.',
    query: '(o:"sacrifice a creature" or o:"sacrifice another creature" or o:"sacrifices a creature")',
    test: (f) => /\b(?:sacrifices? a|sacrifice another) creature\b/i.test(text(f)),
  },
  {
    id: 'does-edict', ask: 'a card that makes a player sacrifice a creature', label: 'Makes them sacrifice',
    hint: 'They choose, you don’t: “target player sacrifices a creature”. Any permanent of their choice counts too.',
    query: 'o:sacrifice (o:player or o:opponent)',
    test: (f) => /\b(?:player|opponent)s?\b[^.]*\bsacrifices? [^.]*\b(?:creatures?|permanents?)\b/i.test(effects(f)),
  },
  {
    id: 'does-anthem', ask: 'a card that says “creatures you control get +”', label: 'Pumps your team',
    hint: 'Anthems and overruns. “Other creatures you control get +1/+1” counts too.',
    query: 'o:"creatures you control get"', test: (f) => /\bcreatures you control get \+/i.test(text(f)),
  },
  {
    id: 'does-fog', ask: 'a card that says “prevent all combat damage”', label: 'Fog',
    hint: 'Those four words in a row, for a turn or longer.',
    query: 'o:"prevent all combat damage"',
    test: (f) => /\bprevent all combat damage\b/i.test(text(f)),
  },
  {
    id: 'does-make-discard', ask: 'a card that makes another player discard', label: 'Makes them discard',
    hint: '“Target player discards”, “each opponent discards” and the rest.',
    query: 'o:discard (o:player or o:opponent)',
    test: (f) => /\b(?:player|opponent|controller)s? (?:[^.:]* )?discards?\b/i.test(effects(f)),
  },
  {
    id: 'does-cost-less', ask: 'a card that makes your other spells cheaper', label: 'Cost reducer',
    hint: 'Spells you cast “cost {1} less to cast”. A card that only makes itself cheaper doesn’t count.',
    query: 'o:"less to cast"', test: (f) => /\bcosts? (?:\{\w+\})+ less to cast\b/i.test(text(f).replace(/\bthis spell costs? [^.]*\./gi, '')),
  },
  {
    id: 'does-tax', ask: 'a card that makes spells cost more', label: 'Tax effect',
    hint: '“Cost {1} more to cast”, for opponents or for everyone.',
    query: 'o:"to cast" o:cost',
    test: (f) => /\bcosts? (?:(?:\{\w+\})+ more|three mana) to cast\b/i.test(text(f)),
  },
  {
    id: 'does-stop-casting', ask: 'a card that says “can’t cast” or “can’t be cast”', label: '“Can’t cast”',
    hint: 'In the rules text, whoever it stops.',
    query: '(o:"can\'t cast" or o:"can\'t be cast")',
    test: (f) => /\bcan[’']t (?:be )?cast\b/i.test(text(f)),
  },
  {
    id: 'does-unblockable', ask: 'a creature that can’t be blocked', label: 'Unblockable creature',
    hint: 'A creature with “can’t be blocked” in its text, even if only sometimes.',
    query: 't:creature o:"can\'t be blocked"', test: (f) => is(f, 'Creature') && /\bcan[’']t be blocked\b/i.test(text(f)),
  },
  {
    id: 'does-cast-from-graveyard', ask: 'a card that lets you play cards from a graveyard', label: 'Graveyard casting',
    hint: 'Flashback, escape and the like count, and so do cards that give them out.',
    query: '((o:graveyard (o:cast or o:play)) or o:flashback or o:escape or o:jump-start or o:retrace or o:aftermath or o:disturb)',
    test: (f) =>
      /\b(?:cast|play) [^.]*\bfrom (?:your|a|their|any|that player[’']s) graveyards?\b|\bgraveyards?\b[^\n]*\bcast (?:it|that|this|those|the)\b/i.test(text(f)) ||
      /\b(?:flashback|escape|jump-start|retrace|aftermath|disturb)\b/i.test(text(f)),
  },
  {
    id: 'does-lifegain-trigger', ask: 'a card that rewards you for gaining life', label: 'Lifegain payoff',
    hint: '“Whenever you gain life…” or “if you gained life this turn…”.',
    query: 'o:gain o:life',
    test: (f) => /\bwhenever you gain(?: or lose)? life\b|\bif you(?:[’']ve)? gained\b[^.]*\blife\b|\blife you gained\b/i.test(text(f)),
  },
  {
    id: 'does-draw-trigger', ask: 'a card that triggers when someone draws a card', label: 'Draw trigger',
    hint: '“Whenever you draw a card”, “whenever an opponent draws a card” and similar.',
    query: 'o:whenever o:draw', test: (f) => /\bwhenever (?:you|an opponent|a player|each opponent) draws? (?:a|your|their) [^.,]*card\b/i.test(text(f)),
  },
  {
    id: 'does-punish-casting', ask: 'a card that triggers when an opponent casts a spell', label: 'Punishes casting',
    hint: '“Whenever an opponent casts…” or “whenever a player casts…”.',
    query: 'o:whenever o:casts', test: (f) => /\bwhenever (?:an opponent|a player|another player) casts\b/i.test(text(f)),
  },
  {
    id: 'does-pay-life', ask: 'a card that makes you pay life', label: 'Pay life',
    hint: '“Pay 2 life”, “pay X life”, “pay half your life”. Phyrexian mana alone doesn’t count.',
    query: 'o:pay o:life',
    test: (f) => /\bpays? [^.{]{0,30}\blife\b/i.test(text(f)) || /\bpays? life\b/i.test(text(f)),
  },
  {
    id: 'does-gain-indestructible', ask: 'a card that gives something else indestructible', label: 'Grants indestructible',
    hint: '“Gains indestructible” or “have indestructible”.',
    query: 'o:indestructible', test: (f) => /\b(?:gains?|have|has) (?:[\w ,]+ )?indestructible\b/i.test(text(f)),
  },
  {
    id: 'does-ritual', ask: 'an instant or sorcery that adds mana', label: 'Ritual',
    hint: 'Dark Ritual and every other one-shot burst of mana.',
    query: 'o:add (t:instant or t:sorcery)',
    test: (f) => is(f, 'Instant', 'Sorcery') && /\badds?\b[^.]*(?:\bmana\b|\{[WUBRGC]\})/i.test(text(f)),
  },
  {
    id: 'does-untap-lands', ask: 'a card that can untap lands', label: 'Untaps lands',
    hint: 'Any permanent, or a kind of land like Forests, counts too.',
    query: 'o:untap (o:land or o:permanent or o:plains or o:island or o:swamp or o:mountain or o:forest)',
    test: (f) => new RegExp(`(?<!n[’']t )\\buntaps?\\b(?! step)[^.]*${LAND}`, 'i').test(landText(f)),
  },
]);

/* ------------------------------------------------------------------------ */
/* Lands, mana makers and other jobs                                         */
/* ------------------------------------------------------------------------ */

const JOBS = ideas('job', [
  {
    id: 'job-mana-creature', ask: 'a creature that taps for mana', label: 'Mana creature',
    hint: 'Llanowar Elves and the rest: a creature whose {T} ability adds mana.',
    query: 't:creature (o:add or t:land)',
    test: (f) => is(f, 'Creature') && (is(f, 'Land') || TAPS_FOR_MANA.test(text(f))),
  },
  {
    id: 'job-mana-rock', ask: 'a noncreature artifact that taps for mana', label: 'Mana rock',
    hint: 'Sol Ring and the rest: an artifact whose {T} ability adds mana. Artifact lands don’t count.',
    query: 't:artifact o:add',
    test: (f) => is(f, 'Artifact') && !is(f, 'Creature', 'Land') && TAPS_FOR_MANA.test(text(f)),
  },
  {
    id: 'job-rainbow-land', ask: 'a land that can make any color of mana', label: 'Any-color land',
    hint: '“Add one mana of any color”, or of a color you choose, even with a catch.',
    query: 't:land o:color',
    test: (f) => is(f, 'Land') && /\badd [^.]*\bof any (?:one )?(?:color|type)\b|\bany combination of colors\b|\bof (?:that|the chosen) color\b/i.test(text(f)),
  },
  {
    id: 'job-tapped-land', ask: 'a land that always enters tapped', label: 'Tapped land',
    hint: '“This land enters tapped.” with no way around it.',
    query: 't:land o:tapped', test: (f) => is(f, 'Land') && /^[^.,\n]+ enters (?:the battlefield )?tapped(?:\.| with| and)/im.test(text(f)),
  },
  {
    id: 'job-creature-land', ask: 'a land that turns into a creature', label: 'Creature land',
    hint: 'Mutavault, Mishra’s Factory and every other land that can fight.',
    query: 't:land o:creature', test: (f) => is(f, 'Land') && !is(f, 'Creature') && /\b(?:land|\w+) becomes? an? [^.]*\bcreature\b/i.test(text(f)),
  },
  {
    id: 'job-search-land', ask: 'a land you sacrifice to search your library', label: 'Fetch-style land',
    hint: 'Fetch lands, Evolving Wilds and the like.',
    query: 't:land o:sacrifice o:search', test: (f) => is(f, 'Land') && /\bsacrifice [^.:]*:[^.]*\bsearch your library\b/i.test(text(f)),
  },
  {
    id: 'job-draw-land', ask: 'a land that can draw you a card', label: 'Card-drawing land',
    hint: '“Draw a card” on the land itself. Cycling doesn’t count.',
    query: 't:land o:draw',
    test: (f) => is(f, 'Land') && DRAWS.test(text(f)),
  },
  {
    id: 'job-colorless-land', ask: 'a nonbasic land that taps for colorless mana', label: 'Colorless land',
    hint: 'A “{T}: Add {C}” ability. It can do other things too.',
    query: 't:land o:"add {C}"', test: (f) => is(f, 'Land') && !is(f, 'Basic') && /\{T\}: Add \{C\}/.test(text(f)),
  },
  {
    id: 'job-land-ramp', ask: 'a card that searches your library for a land and puts it onto the battlefield', label: 'Land ramp',
    hint: 'Rampant Growth and friends. Lands that do it count too.',
    query: 'o:search o:library o:battlefield',
    test: (f) => /\bsearch your library for [^.]*\b(?:land|plains|island|swamp|mountain|forest)\b[^.]*\bonto the battlefield\b/i.test(text(f)),
  },
  {
    id: 'job-team-creature', ask: 'a creature that gives your other creatures +1/+1 or better', label: 'Lord',
    hint: 'Like “Other Goblins you control get +1/+1”. +1/+0 is fine, and so is a one-turn boost. Counters don’t count.',
    query: 't:creature (o:"get +" or o:"gets +")',
    test: (f) => is(f, 'Creature') && /\bget \+|\beach other [^.]*\bgets \+/i.test(text(f)),
  },
  {
    id: 'job-draw-artifact', ask: 'an artifact that draws you cards', label: 'Card-drawing artifact',
    hint: 'Its own text says “draw a card” or more.',
    query: 't:artifact o:draw',
    test: (f) => is(f, 'Artifact') && DRAWS.test(text(f)),
  },
  {
    id: 'job-draw-enchantment', ask: 'an enchantment that draws you cards', label: 'Card-drawing enchantment',
    hint: 'Its own text says “draw a card” or more.',
    query: 't:enchantment o:draw',
    test: (f) => is(f, 'Enchantment') && DRAWS.test(text(f)),
  },
  {
    id: 'job-aura-buff', ask: 'an Aura that makes a creature stronger', label: 'Buffing Aura',
    hint: '“Enchanted creature gets +…”.',
    query: 't:aura o:"enchanted creature gets"', test: (f) => faceHasSubtype(f, 'Aura') && /\benchanted creature gets \+/i.test(text(f)),
  },
  {
    id: 'job-vanilla', ask: 'a creature with no abilities at all', label: 'Vanilla creature',
    hint: 'An empty text box, apart from flavor text.',
    query: 't:creature is:vanilla', test: (f) => is(f, 'Creature') && f.oracleText.trim() === '',
  },
]);

/* ------------------------------------------------------------------------ */
/* Tokens                                                                    */
/* ------------------------------------------------------------------------ */

const TOKENS = ['Zombie', 'Goblin', 'Soldier', 'Dragon', 'Angel', 'Spirit', 'Elf', 'Saproling', 'Squirrel', 'Cat', 'Beast', 'Thopter', 'Human', 'Vampire', 'Dinosaur', 'Knight', 'Demon', 'Eldrazi', 'Rat', 'Wolf', 'Elemental', 'Servo', 'Bird'];

const TOKEN_PROMPTS = ideas(
  'token',
  TOKENS.map((kind) => ({
    id: `token-${slug(kind)}`,
    ask: `a card that makes ${kind} tokens`,
    label: `${kind} tokens`,
    hint: `Its rules text creates at least one ${kind} creature token.`,
    query: `o:create o:${kind.toLowerCase()} o:token`,
    test: (f: CardFace) => new RegExp(`\\bcreates? [^.]*\\b${kind}\\b[^.]*\\btokens?\\b`).test(text(f).replace(/\bCreate/g, 'create')),
  })),
);

/* ------------------------------------------------------------------------ */
/* Legendary creatures                                                       */
/* ------------------------------------------------------------------------ */

const legend = (f: CardFace) => is(f, 'Legendary') && is(f, 'Creature');
const PAIRS: Array<[string, string, string]> = [
  ['Azorius', 'WU', 'white-blue'], ['Dimir', 'UB', 'blue-black'], ['Rakdos', 'BR', 'black-red'], ['Gruul', 'RG', 'red-green'],
  ['Selesnya', 'WG', 'green-white'], ['Orzhov', 'WB', 'white-black'], ['Izzet', 'UR', 'blue-red'], ['Golgari', 'BG', 'black-green'],
  ['Boros', 'WR', 'red-white'], ['Simic', 'UG', 'green-blue'],
];
const MONO: Array<[string, string]> = [['W', 'white'], ['U', 'blue'], ['B', 'black'], ['R', 'red'], ['G', 'green']];
const exactly = (card: ScryfallCard, colors: string) => cardColors(card).join('') === colors;

const LEGENDS = ideas('legend', [
  ...MONO.map(([letter, name]) => ({
    id: `legend-mono-${name}`, ask: `a mono-${name} legendary creature`, label: `Mono-${name} legend`,
    hint: `Its only color is ${name}.`,
    query: `t:legendary t:creature c=${letter.toLowerCase()}`, test: (f: CardFace, card: ScryfallCard) => legend(f) && exactly(card, letter),
  })),
  ...PAIRS.map(([guild, colors, words]) => ({
    id: `legend-${slug(guild)}`, ask: `${/^[AIO]/.test(guild) ? 'an' : 'a'} ${guild} (${words}) legendary creature`, label: `${guild} legend`,
    hint: `Its colors are exactly ${words.replace('-', ' and ')}.`,
    query: `t:legendary t:creature (c=${colors.toLowerCase()} or (is:dfc c<${colors.toLowerCase()} id>=${colors.toLowerCase()}))`, test: (f: CardFace, card: ScryfallCard) => legend(f) && exactly(card, colors),
  })),
  {
    id: 'legend-five-color', ask: 'a five-color legendary creature', label: 'Five-color legend',
    hint: 'All five colors in its cost or on its faces.',
    query: 't:legendary t:creature c=wubrg', test: (f, card) => legend(f) && cardColors(card).length === 5,
  },
  {
    id: 'legend-colorless', ask: 'a colorless legendary creature', label: 'Colorless legend',
    hint: 'No colors at all, like the Eldrazi titans or a legendary Construct.',
    query: 't:legendary t:creature c=c', test: (f, card) => legend(f) && cardColors(card).length === 0,
  },
  ...['Dragon', 'Elf', 'Goblin', 'Zombie', 'Vampire', 'Angel', 'Human', 'Wizard', 'Knight', 'Merfolk', 'Spirit', 'Dinosaur', 'Demon', 'God', 'Cat', 'Pirate'].map((kind) => ({
    id: `legend-${slug(kind)}`, ask: `a legendary ${kind}`, label: `Legendary ${kind}`,
    hint: `A legendary creature with ${kind} on its type line.`,
    query: `t:legendary t:creature t:${kind.toLowerCase()}`, test: (f: CardFace) => legend(f) && faceHasSubtype(f, kind),
  })),
  ...[2, 3, 4, 5, 6].map((mv) => ({
    id: `legend-mv-${mv}`, ask: `a legendary creature with mana value ${mv}`, label: `Legend, MV ${mv}`,
    hint: `Its mana value is exactly ${mv}.`,
    query: `t:legendary t:creature mv=${mv}`, test: (f: CardFace, card: ScryfallCard) => legend(f) && (card.cmc ?? 0) === mv,
  })),
]);

/* ------------------------------------------------------------------------ */
/* Costs and stats                                                           */
/* ------------------------------------------------------------------------ */

const num = (value?: string) => (value !== undefined && /^\d+$/.test(value.trim()) ? Number(value) : NaN);

const NUMBERS = ideas('stats', [
  {
    id: 'stat-undercosted', ask: 'a creature with more power than its mana value', label: 'Power beats cost',
    hint: 'Like a 2/1 for one mana. Stars (*) don’t count.',
    query: 't:creature pow>mv', test: (f, card) => is(f, 'Creature') && num(f.power) > (card.cmc ?? 0),
  },
  {
    id: 'stat-one-drop-two-power', ask: 'a one-mana creature with 2 or more power', label: 'Aggressive one-drop',
    hint: 'Mana value exactly 1, printed power 2 or more.',
    query: 't:creature mv=1 pow>=2', test: (f, card) => is(f, 'Creature') && (card.cmc ?? 0) === 1 && num(f.power) >= 2,
  },
  {
    id: 'stat-star-power', ask: 'a creature with * for its power', label: '*/* creature',
    hint: 'Tarmogoyf and friends: the power is a star, or a number plus a star.',
    query: 't:creature pow=*', test: (f) => is(f, 'Creature') && /\*/.test(f.power ?? ''),
  },
  ...[[5, 5], [6, 6]].map(([p, t]) => ({
    id: `stat-${p}-${t}`, ask: `a ${p}/${t} creature`, label: `${p}/${t} creature`,
    hint: `Printed power ${p} and toughness ${t}.`,
    query: `t:creature pow=${p} tou=${t}`, test: (f: CardFace) => is(f, 'Creature') && num(f.power) === p && num(f.toughness) === t,
  })),
  {
    id: 'stat-cheap-artifact-creature', ask: 'an artifact creature that costs 2 or less', label: 'Cheap artifact creature',
    hint: 'Mana value 0, 1 or 2.',
    query: 't:artifact t:creature mv<=2', test: (f, card) => is(f, 'Artifact') && is(f, 'Creature') && (card.cmc ?? 0) <= 2,
  },
]);

const COSTS = ideas('mana', [
  {
    id: 'cost-triple-pip', ask: 'a card that needs three or more mana of one color', label: 'Triple pip',
    hint: 'The same colored mana symbol three times or more in its cost.',
    query: '(m:{W}{W}{W} or m:{U}{U}{U} or m:{B}{B}{B} or m:{R}{R}{R} or m:{G}{G}{G})', test: (f) => /(\{[WUBRG]\})\1\1/.test(f.manaCost),
  },
  ...MONO.map(([letter, name]) => ({
    id: `cost-single-${name}`, ask: `a card that costs one ${name} mana and nothing else`, label: `Costs {${letter}}`,
    hint: `Its mana cost is exactly {${letter}}.`,
    query: `m={${letter}}`, test: (f: CardFace) => f.manaCost === `{${letter}}`,
  })),
]);

/* ------------------------------------------------------------------------ */
/* Names                                                                     */
/* ------------------------------------------------------------------------ */

const NAME_WORDS = [
  'Dragon', 'Sword', 'Blood', 'Fire', 'Time', 'Mind', 'Dark', 'Light', 'Storm', 'King', 'Queen', 'God', 'Soul', 'Night', 'Star', 'Moon',
  'Sun', 'Stone', 'Heart', 'World', 'Wild', 'Ancient', 'Death', 'Ring', 'Blade', 'Shadow', 'Life', 'War', 'Tower', 'Temple', 'Path', 'Lord',
  'Master', 'Mother', 'Eye', 'Hand', 'Skull', 'Bone', 'Ghost', 'Tree', 'Forest', 'Sea', 'Island', 'Mountain', 'Dream', 'Chaos', 'Power',
  'Spell', 'Curse', 'Charm', 'Command', 'Bolt', 'Titan', 'Hunter', 'Crown', 'Library', 'Grave', 'City', 'Gate', 'Rise', 'Demon', 'Angel',
  'Goblin', 'Zombie', 'Elf', 'Vampire', 'Wizard', 'Warrior', 'Knight', 'Mage', 'Urza', 'Mishra', 'Jace', 'Chandra', 'Liliana', 'Teferi',
];

const ALONE = new Set(['War', 'Sea', 'Elf', 'King', 'Ring', 'Sun', 'Eye', 'God', 'Star', 'Path', 'Tree', 'Mage', 'Gate', 'Rise', 'Lord', 'Time', 'Hand']);

interface NameIdea {
  id: string;
  ask: string;
  label: string;
  hint: string;
  query: string;
  test: (name: string) => boolean;
}

/** Scryfall silently ignores a pattern with too many choices in it, so long lists are split up. */
const anyWordQuery = (words: string, inside: boolean) => {
  const edge = inside ? '' : '\\b';
  const all = words.split('|');
  const parts = Array.from({ length: Math.ceil(all.length / 12) }, (_, i) => `name:/${edge}(${all.slice(i * 12, i * 12 + 12).join('|')})${edge}/`);
  return parts.length > 1 ? `(${parts.join(' or ')})` : (parts[0] ?? '');
};

/** A set of words, any of which may be in the name: by itself, or `inside` a longer word too. */
const wordList = (id: string, ask: string, label: string, hint: string, words: string, inside = false): NameIdea => ({
  id, ask, label, hint,
  query: anyWordQuery(words, inside),
  test: (name) => new RegExp(inside ? words : `\\b(?:${words})\\b`, 'i').test(name),
});
const letters = (name: string) => name.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');

const NAMES: NameIdea[] = [
  ...NAME_WORDS.map((word) => {
    const w = word.toLowerCase();
    // Three- and four-letter words that hide in too many others (Search, Warrior, Spring) have to stand alone.
    if (ALONE.has(word)) {
      const plural = word === 'Elf' ? 'elves' : `${w}s`;
      return wordList(`name-has-${slug(word)}`, `a card with the word “${word}” in its name`, `“${word}” in name`, `“${word}” has to be a word by itself. “${word}’s” and the plural count.`, `${w}|${plural}`);
    }
    const plural = { Life: '|lives', City: '|cities', Library: '|libraries' }[word] ?? '';
    return wordList(`name-has-${slug(word)}`, `a card with “${word}” in its name`, `“${word}” in name`, 'It can be part of a longer word.', w + plural, true);
  }),
  wordList('name-has-color', 'a card with white, blue, black, red or green in its name', 'Color in name', 'The color has to be a word by itself.', 'white|blue|black|red|green'),
  wordList('name-has-number', 'a card with a number in its name', 'Number in name', 'Zero, one, two and up, written as a word. “First” and “second” don’t count.', 'zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|twenty|forty|fifty|hundred|thousand|million'),
  wordList('name-has-body-part', 'a card with head, hand, eye, heart or skull in its name', 'Body part in name', 'It can be part of a longer word, like Skullclamp.', 'head|hand|eye|heart|skull', true),
  wordList('name-has-metal', 'a card with gold, silver, iron, steel or bronze in its name', 'Metal in name', 'It can be part of a longer word, like Darksteel.', 'gold|silver|iron|steel|bronze', true),
  wordList('name-has-weather', 'a card with storm, rain, thunder, lightning, wind or snow in its name', 'Weather in name', 'It can be part of a longer word, like Brainstorm.', 'storm|rain|thunder|lightning|wind|snow', true),
  wordList('name-has-family', 'a card with mother, father, sister, brother, son or daughter in its name', 'Family in name', 'It has to be a word by itself. Plurals count.', 'mother|father|sister|brother|son|daughter|mothers|fathers|sisters|brothers|sons|daughters'),
  wordList('name-has-royalty', 'a card with king, queen, prince, princess, emperor or throne in its name', 'Royalty in name', 'It has to be a word by itself. Plurals count.', 'king|kings|queen|queens|prince|princes|princess|emperor|empress|throne'),
  wordList('name-has-hour', 'a card with day, night, dawn, dusk or midnight in its name', 'Time of day in name', 'It has to be a word by itself. Plurals count.', 'day|days|night|nights|dawn|dusk|midnight'),
  wordList('name-has-weapon', 'a card with sword, axe, spear, hammer or blade in its name', 'Weapon in name', 'It can be part of a longer word, like Shadowspear.', 'sword|axe|spear|hammer|blade', true),
  wordList('name-has-guild', 'a card with a Ravnica guild in its name', 'Guild in name', 'Azorius, Dimir, Rakdos, Gruul, Selesnya, Orzhov, Izzet, Golgari, Boros or Simic.', 'azorius|dimir|rakdos|gruul|selesnya|orzhov|izzet|golgari|boros|simic'),
  wordList('name-has-walker', 'a card with Jace, Chandra, Liliana, Nissa, Ajani, Teferi or Urza in its name', 'Planeswalker in name', 'Spells and relics named after them count, not just their own cards.', 'jace|chandra|liliana|nissa|ajani|teferi|urza'),
  {
    id: 'name-short', ask: 'a card with a name of five letters or fewer', label: 'Five letters or fewer',
    hint: 'Opt, Shock, Fog. Spaces and punctuation aren’t letters.',
    query: String.raw`name:/(^|\/ )([^a-z\/]*[a-z]){1,5}[^a-z\/]*( \/|$)/`, test: (name) => letters(name).length <= 5,
  },
  {
    id: 'name-starts-with-the', ask: 'a card whose name starts with “The”', label: 'Starts with “The”',
    hint: 'The One Ring, The Gitrog Monster and the rest.',
    query: String.raw`name:/(^|\/ )the /`, test: (name) => /^the /i.test(name),
  },
];

const NAME_PROMPTS = NAMES.map(({ id, ask, label, hint, query, test }) =>
  cardQuestion({
    id,
    category: 'name',
    query,
    prompt: `Name ${ask}.`,
    shortLabel: label,
    hint,
    accept: (card) => cardNames(card).some(test),
    failTitle: 'Wrong name',
    failReason: (card) => `${card.name} isn’t ${ask}.`,
  }),
);

export const IDEA_PROMPTS: readonly QuestionDefinition[] = [
  ...EFFECTS,
  ...JOBS,
  ...TOKEN_PROMPTS,
  ...LEGENDS,
  ...NUMBERS,
  ...COSTS,
  ...NAME_PROMPTS,
];
