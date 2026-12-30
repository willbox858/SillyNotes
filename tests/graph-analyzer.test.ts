import { describe, expect, it } from 'vitest';
import { GraphAnalyzer } from '../src/graph-analyzer';
import { DEFAULT_SETTINGS, Note } from '../src/models';
import { buildNote, parseNote } from '../src/note-parser';

const note = (path: string, links: string[] = [], text = 'x'): Note =>
  buildNote(0, path, parseNote(text), links, DEFAULT_SETTINGS.defaultEntry);

const zero = { hierarchy: 0, in_degree: 0, pagerank: 0, betweenness: 0, out_degree: 0, total_degree: 0, file_depth: 0 };

function orders(notes: Note[], weights = DEFAULT_SETTINGS.weights, root: string | null = null) {
  const analyzer = new GraphAnalyzer(notes, weights, root);
  analyzer.buildGraph();
  analyzer.calculateEntryPriorities();
  return Object.fromEntries(notes.map(n => [n.path, n.entry.order]));
}

describe('GraphAnalyzer', () => {
  it('handles an empty vault', () => {
    expect(orders([])).toEqual({});
  });

  it('gives tied notes unique, repeatable orders', () => {
    const make = () => [note('c.md'), note('a.md'), note('b.md')];
    const first = orders(make(), zero);
    expect(first).toEqual({ 'a.md': 1, 'b.md': 2, 'c.md': 3 });
    expect(orders(make(), zero)).toEqual(first);
  });

  it('does not let a tie-break collide with a neighbour', () => {
    // a, b, c tie at 100 and d sits at 101: all four must end up distinct
    const notes = [note('a.md'), note('b.md'), note('c.md'), note('x/d.md')];
    const result = orders(notes, { ...zero, total_degree: 0, file_depth: 101 });
    expect(new Set(Object.values(result)).size).toBe(4);
  });

  it('keeps an explicit order', () => {
    const notes = [note('a.md', [], '# Order: 500'), note('b.md')];
    expect(orders(notes)['a.md']).toBe(500);
  });

  it('scores in-degree from resolved links and ignores self and unknown links', () => {
    const notes = [
      note('hub.md', ['hub.md']),
      note('a.md', ['hub.md', 'missing.md']),
      note('b.md', ['hub.md'])
    ];
    const result = orders(notes, { ...zero, in_degree: 100 });
    expect(result['hub.md']).toBe(100);
    expect(result['a.md']).toBeLessThan(100);
  });

  it('gives notes closest to the root the largest order', () => {
    const notes = [note('Root.md', ['a.md']), note('a.md', ['b.md']), note('b.md')];
    const result = orders(notes, { ...zero, hierarchy: 100 }, 'Root.md');
    expect(result).toEqual({ 'Root.md': 100, 'a.md': 50, 'b.md': 1 });
  });

  it('gives notes in deeper folders a larger order', () => {
    const notes = [note('top.md'), note('a/mid.md'), note('a/b/deep.md')];
    const result = orders(notes, { ...zero, file_depth: 100 });
    expect(result).toEqual({ 'top.md': 1, 'a/mid.md': 50, 'a/b/deep.md': 100 });
  });
});
