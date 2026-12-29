import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/models';
import { buildNote, parseNote } from '../src/note-parser';

const defaults = DEFAULT_SETTINGS.defaultEntry;
const entryOf = (text: string, path = 'Note.md') =>
  buildNote(0, path, parseNote(text), [], defaults).entry;

describe('parseNote content', () => {
  it('keeps every line of a multi-line content section', () => {
    const parsed = parseNote('# Title: A\n# Content:\nLine one\nLine two\n\n## Sub\nMore\n');
    expect(parsed.content).toBe('Line one\nLine two\n\n## Sub\nMore');
  });

  it('ends the content section at the next field line', () => {
    const parsed = parseNote('# Content:\nBody\n# Probability: 50\nIgnored');
    expect(parsed.content).toBe('Body');
    expect(parsed.fields.probability).toBe(50);
  });

  it('accepts content on the same line as the tag', () => {
    expect(parseNote('# Content: inline\nmore').content).toBe('inline\nmore');
  });

  it('uses the body minus field lines when there is no content section', () => {
    const parsed = parseNote('# Title: A\n# Real Heading\nBody text\n');
    expect(parsed.content).toBe('# Real Heading\nBody text');
  });

  it('handles Windows line endings', () => {
    const parsed = parseNote('# Title: A\r\n# Content:\r\nOne\r\nTwo\r\n');
    expect(parsed.fields.title).toBe('A');
    expect(parsed.content).toBe('One\nTwo');
  });
});

describe('parseNote fields', () => {
  it('does not read a field name across lines', () => {
    const parsed = parseNote('# Root\nNote: see below');
    expect(parsed.isRoot).toBe(true);
    expect(parsed.fields).toEqual({});
    expect(parsed.content).toBe('Note: see below');
  });

  it('keeps text fields as text even when they look numeric', () => {
    expect(entryOf('# Title: 1984').comment).toBe('1984');
  });

  it('warns about and ignores a bad number', () => {
    const parsed = parseNote('# Probability: lots');
    expect(parsed.fields.probability).toBeUndefined();
    expect(parsed.warnings).toHaveLength(1);
  });

  it('reads yes/no booleans and warns on anything else', () => {
    expect(parseNote('# Disable: yes').fields.disable).toBe(true);
    expect(parseNote('# Disable: maybe').warnings).toHaveLength(1);
  });
});

describe('buildNote', () => {
  it('reads the trigger method case-insensitively', () => {
    const entry = entryOf('# Trigger Method: Constant');
    expect([entry.constant, entry.vectorized, entry.selective]).toEqual([true, false, false]);
  });

  it('falls back to the default trigger method', () => {
    const entry = entryOf('just text');
    expect([entry.constant, entry.vectorized, entry.selective]).toEqual([false, false, true]);
  });

  it('falls back to the file name when keywords are missing or empty', () => {
    expect(entryOf('# Keywords: ', 'lore/Dragon.md').key).toEqual(['Dragon']);
    expect(entryOf('# Keywords: a, b').key).toEqual(['a', 'b']);
  });

  it('leaves the inclusion group empty unless the note sets one', () => {
    expect(entryOf('text', 'places/Town.md').group).toBe('');
    expect(entryOf('# Group: towns').group).toBe('towns');
  });

  it('derives folder and depth from the path', () => {
    const root = buildNote(0, 'Root.md', parseNote('x'), [], defaults);
    const deep = buildNote(1, 'a/b/Note.md', parseNote('x'), [], defaults);
    expect([root.folder, root.depth]).toEqual(['', 0]);
    expect([deep.folder, deep.depth, deep.basename]).toEqual(['a/b', 2, 'Note']);
  });

  it('remembers an explicit order', () => {
    const note = buildNote(0, 'N.md', parseNote('# Order: 42'), [], defaults);
    expect(note.hasExplicitOrder).toBe(true);
    expect(note.entry.order).toBe(42);
  });
});
