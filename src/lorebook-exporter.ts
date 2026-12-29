import type { App } from 'obsidian';
import * as fs from 'fs';
import * as path from 'path';
import { LoreBook, ConverterSettings, Note } from './models';

export function buildLoreBook(notes: Note[], settings: ConverterSettings): LoreBook {
  const lorebook: LoreBook = {
    entries: {},
    settings: { ...settings.defaultLoreBook }
  };
  
  for (const note of notes) {
    lorebook.entries[note.entry.uid.toString()] = note.entry;
  }
  
  return lorebook;
}

export class LoreBookExporter {
  private app: App;
  
  constructor(app: App) {
    this.app = app;
  }
  
  async exportLoreBookJson(
    notes: Note[],
    outputPath: string,
    settings: ConverterSettings
  ): Promise<void> {
    const lorebook = buildLoreBook(notes, settings);
    
    // Save to file using Electron's fs module (available in Obsidian desktop)
    try {
      // Check if path is absolute or relative
      const isAbsolutePath = path.isAbsolute(outputPath);
      
      if (!isAbsolutePath) {
        // Path is relative to vault - use Obsidian's API
        const folder = outputPath.split('/').slice(0, -1).join('/');
        if (folder && !(await this.app.vault.adapter.exists(folder))) {
          await this.app.vault.adapter.mkdir(folder);
        }
        await this.app.vault.adapter.write(
          outputPath,
          JSON.stringify(lorebook, null, 2)
        );
      } else {
        // Path is outside the vault - use Node's fs
        const dirPath = path.dirname(outputPath);
        if (!fs.existsSync(dirPath)) {
          fs.mkdirSync(dirPath, { recursive: true });
        }
        fs.writeFileSync(outputPath, JSON.stringify(lorebook, null, 2), 'utf8');
      }
      
      console.log(`Successfully exported ${notes.length} entries to ${outputPath}`);
    } catch (e) {
      console.error(`Error writing JSON to ${outputPath}:`, e);
      throw e;
    }
  }
}