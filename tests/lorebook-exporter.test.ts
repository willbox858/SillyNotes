import { describe, expect, it } from 'vitest';
import { buildLoreBook } from '../src/lorebook-exporter';
import { DEFAULT_SETTINGS, mergeSettings } from '../src/models';
import { buildNote, parseNote } from '../src/note-parser';

describe('buildLoreBook', () => {
  it('keys entries by uid and exports only SillyTavern fields', () => {
    const notes = [
      buildNote(0, 'a.md', parseNote('# Constant: true\nA'), ['b.md'], DEFAULT_SETTINGS.defaultEntry),
      buildNote(1, 'b.md', parseNote('B'), [], DEFAULT_SETTINGS.defaultEntry)
    ];
    const book = buildLoreBook(notes, DEFAULT_SETTINGS);

    expect(Object.keys(book.entries)).toEqual(['0', '1']);
    expect(book.entries['0'].constant).toBe(true);
    expect(book.entries['0'].selective).toBe(false);
    expect(book.entries['0']).not.toHaveProperty('links');
    expect(book.entries['0']).not.toHaveProperty('wikilinks');
    expect(book.settings).toEqual(DEFAULT_SETTINGS.defaultLoreBook);
  });
});

describe('mergeSettings', () => {
  it('fills keys missing from older saved settings', () => {
    const merged = mergeSettings({ weights: { hierarchy: 1 } as never, outputPath: 'x.json' });
    expect(merged.weights.hierarchy).toBe(1);
    expect(merged.weights.file_depth).toBe(DEFAULT_SETTINGS.weights.file_depth);
    expect(merged.outputPath).toBe('x.json');
  });

  it('never hands out the default objects themselves', () => {
    const merged = mergeSettings(null);
    expect(merged).toEqual(DEFAULT_SETTINGS);
    expect(merged.weights).not.toBe(DEFAULT_SETTINGS.weights);
    expect(merged.defaultEntry).not.toBe(DEFAULT_SETTINGS.defaultEntry);
  });
});
