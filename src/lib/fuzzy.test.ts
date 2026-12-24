import { describe, expect, it } from 'vitest';
import { NameIndex, editDistance, nameCost, wordCost } from './fuzzy';

const NAMES = [
  'The Whizzer, Classic Speedster',
  'Wizard Replica',
  'Jace, the Mind Sculptor',
  'Jace, Vryn’s Prodigy // Jace, Telepath Unbound',
  'Boompile',
  'Lightning Bolt',
  'Lightning Greaves',
  'Urza, Lord High Artificer',
  'Serra Angel',
];

describe('editDistance', () => {
  it('counts substitutions, insertions and swaps', () => {
    expect(editDistance('wizzer', 'whizzer')).toBe(1);
    expect(editDistance('sculpter', 'sculptor')).toBe(1);
    expect(editDistance('angle', 'angel')).toBe(1);
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });

  it('gives up early past the limit', () => {
    expect(editDistance('abcdef', 'uvwxyz', 2)).toBe(3);
  });
});

describe('wordCost', () => {
  it('treats a typed prefix as free and refuses wild guesses', () => {
    expect(wordCost('sculpt', 'sculptor')).toBe(0);
    expect(wordCost('wizzer', 'whizzer')).toBe(1);
    expect(wordCost('zzz', 'whizzer')).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('nameCost', () => {
  const names = (typed: string, name: string) => Number.isFinite(nameCost(typed, name));

  it('takes shortened names that can only mean that card', () => {
    expect(names('urza', 'Urza, Lord High Artificer')).toBe(true);
    expect(names('sol rin', 'Sol Ring')).toBe(true);
    expect(names('swords to plow', 'Swords to Plowshares')).toBe(true);
    expect(names('mind sculptor', 'Jace, the Mind Sculptor')).toBe(true);
    expect(names('sword fire ice', 'Sword of Fire and Ice')).toBe(true);
    expect(names('petty theft', 'Brazen Borrower // Petty Theft')).toBe(true);
    expect(names('sol kanar', "Sol'kanar the Swamp King")).toBe(false);
  });

  it('turns down words that only appear in the name', () => {
    expect(names('lightning', 'Lightning Bolt')).toBe(false);
    expect(names('dragon', 'Dragonstorm')).toBe(false);
    expect(names('dragon', 'Goldspan Dragon')).toBe(false);
    expect(names('the', 'The One Ring')).toBe(false);
    expect(names('ring', 'Sol Ring')).toBe(false);
    expect(names('lord high', 'Urza, Lord High Artificer')).toBe(false);
  });

  it('forgives a slip but not a guess', () => {
    expect(names('counterspel', 'Counterspell')).toBe(true);
    expect(names('lightning bolr', 'Lightning Bolt')).toBe(true);
    expect(names('lightening bolt', 'Lightning Bolt')).toBe(true);
    expect(names('thunder bolt', 'Lightning Bolt')).toBe(false);
  });
});

describe('NameIndex', () => {
  const index = new NameIndex(NAMES);
  const top = (input: string) => index.search(input)[0]?.name;

  it('corrects typos and ignores filler words', () => {
    expect(top('the wizzer')).toBe('The Whizzer, Classic Speedster');
    expect(top('jace mind sculpter')).toBe('Jace, the Mind Sculptor');
    expect(top('lightnig bolt')).toBe('Lightning Bolt');
    expect(top('serra angle')).toBe('Serra Angel');
  });

  it('forgives spacing', () => {
    expect(top('boom pile')).toBe('Boompile');
  });

  it('returns nothing for gibberish', () => {
    expect(index.search('qqqqxxxx')).toHaveLength(0);
  });
});
