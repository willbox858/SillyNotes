import type { App, TFile } from 'obsidian';
import { ConverterSettings, Note } from './models';
import { buildNote, parseNote } from './note-parser';
import type { ProgressBar } from './progress-bar';

// Used when no note carries the "# Root" marker. Vault root only.
const ROOT_FILE_CANDIDATES = ['Root.md', 'root.md', 'index.md', 'World.md', 'world.md'];

export interface ProcessResult {
  notes: Note[];
  rootPath: string | null;
  skipped: string[];   // paths that could not be read
  warnings: string[];  // "path: message" for fields that were ignored
}

// The Obsidian side of parsing: reads the vault and asks Obsidian how links
// resolve. Everything else lives in note-parser.
export class FileProcessor {
  private app: App;
  private defaultEntry: ConverterSettings['defaultEntry'];

  constructor(app: App, defaultEntry: ConverterSettings['defaultEntry']) {
    this.app = app;
    this.defaultEntry = defaultEntry;
  }

  async processFiles(files: TFile[], progress: ProgressBar): Promise<ProcessResult> {
    const result: ProcessResult = { notes: [], rootPath: null, skipped: [], warnings: [] };

    // Path order keeps uids, and so the export, stable between runs
    const sorted = [...files].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

    for (const file of sorted) {
      progress.setStatus(`Processing file ${result.notes.length + 1}/${sorted.length}: ${file.basename}`);

      try {
        const text = await this.app.vault.read(file);

        if (text.trim().length > 0) {
          const parsed = parseNote(text);
          const links = Object.keys(this.app.metadataCache.resolvedLinks[file.path] ?? {});

          result.notes.push(buildNote(result.notes.length, file.path, parsed, links, this.defaultEntry));
          result.warnings.push(...parsed.warnings.map(w => `${file.path}: ${w}`));

          if (parsed.isRoot && result.rootPath === null) {
            result.rootPath = file.path;
          }
        }
      } catch (e) {
        console.error(`Error processing ${file.path}:`, e);
        result.skipped.push(file.path);
      }

      progress.update();
    }

    if (result.rootPath === null) {
      const paths = new Set(result.notes.map(note => note.path));
      result.rootPath = ROOT_FILE_CANDIDATES.find(candidate => paths.has(candidate)) ?? null;
    }

    return result;
  }
}
