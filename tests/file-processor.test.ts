import { describe, expect, it } from 'vitest';
import { FileProcessor } from '../src/file-processor';
import { DEFAULT_SETTINGS } from '../src/models';

// Just enough of Obsidian's App for FileProcessor: a vault of path -> text
function process(vault: {[path: string]: string | Error}, resolvedLinks: {[path: string]: {[dest: string]: number}} = {}) {
  const app = {
    vault: {
      read: async (file: {path: string}) => {
        const text = vault[file.path];
        if (text instanceof Error) throw text;
        return text;
      }
    },
    metadataCache: { resolvedLinks }
  };
  const files = Object.keys(vault).map(path => ({ path, basename: path }));
  const progress = { setStatus: () => {}, update: () => {} };

  return new FileProcessor(app as never, DEFAULT_SETTINGS.defaultEntry)
    .processFiles(files as never, progress as never);
}

describe('FileProcessor', () => {
  it('assigns uids in path order and takes links from the resolved link cache', async () => {
    const result = await process(
      { 'b.md': 'B', 'a.md': 'A [[b#Heading|alias]]' },
      { 'a.md': { 'b.md': 1 } }
    );
    expect(result.notes.map(n => [n.path, n.entry.uid])).toEqual([['a.md', 0], ['b.md', 1]]);
    expect(result.notes[0].links).toEqual(['b.md']);
  });

  it('prefers the "# Root" marker over a root file name', async () => {
    const result = await process({ 'Root.md': 'x', 'lore/World.md': '# Root\nx' });
    expect(result.rootPath).toBe('lore/World.md');
  });

  it('falls back to a root file name at the vault root only', async () => {
    expect((await process({ 'index.md': 'x', 'a.md': 'x' })).rootPath).toBe('index.md');
    expect((await process({ 'lore/Root.md': 'x' })).rootPath).toBeNull();
  });

  it('keeps notes that share the root note name', async () => {
    const result = await process({ 'Root.md': 'x', 'places/Root.md': 'y' });
    expect(result.notes).toHaveLength(2);
  });

  it('leaves out empty notes, and reports unreadable notes and ignored fields', async () => {
    const result = await process({
      'bad.md': new Error('nope'),
      'empty.md': '  \n',
      'ok.md': '# Probability: high\ntext'
    });
    expect(result.notes.map(n => n.path)).toEqual(['ok.md']);
    expect(result.skipped).toEqual(['bad.md']);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain('ok.md');
  });
});
