import { Plugin, Notice, addIcon, normalizePath } from 'obsidian';
import { ConverterSettings, mergeSettings } from './models';
import { ProgressBar } from './progress-bar';
import { createTemplate } from './template-creator';
import { FileProcessor } from './file-processor';
import { GraphAnalyzer } from './graph-analyzer';
import { LoreBookExporter } from './lorebook-exporter'; 
import { LoreBookConverterSettingTab } from './settings-tab';

export default class LoreBookConverterPlugin extends Plugin {
  settings!: ConverterSettings;
  private isConverting = false;

  async onload() {
    // Load the settings
    this.settings = mergeSettings(await this.loadData());

    // Add custom icon
    addIcon('lorebook', `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <path fill="currentColor" d="M25,10 L80,10 C85,10 90,15 90,20 L90,80 C90,85 85,90 80,90 L25,90 C20,90 15,85 15,80 L15,20 C15,15 20,10 25,10 Z M25,20 L25,80 L80,80 L80,20 Z M35,30 L70,30 L70,35 L35,35 Z M35,45 L70,45 L70,50 L35,50 Z M35,60 L70,60 L70,65 L35,65 Z"/>
    </svg>`);

    // Add settings tab
    this.addSettingTab(new LoreBookConverterSettingTab(this.app, this));

    // Add ribbon icon
    this.addRibbonIcon('lorebook', 'Convert to Lorebook', () => {
      this.convertToLorebook();
    });

    // Add command
    this.addCommand({
      id: 'convert-to-lorebook',
      name: 'Convert Vault to Lorebook',
      callback: () => {
        this.convertToLorebook();
      }
    });
    
    // Add template creation command
    this.addCommand({
      id: 'create-lorebook-template',
      name: 'Create Lorebook Entry Template',
      callback: () => this.createTemplateNote()
    });
  }

  // Always writes a new note: an existing note is never overwritten
  async createTemplateNote() {
    const template = await createTemplate(this.app, this.settings);
    if (!template) return;
    
    const fileName = template.title.replace(/[\\/:*?"<>|#^[\]]/g, '').trim() || 'Lorebook Entry';
    const folder = this.sourceFolder();
    const filePath = normalizePath(`${folder ? folder + '/' : ''}${fileName}.md`);
    
    if (this.app.vault.getAbstractFileByPath(filePath)) {
      new Notice(`${filePath} already exists. Pick a different title.`);
      return;
    }
    
    try {
      const file = await this.app.vault.create(filePath, template.content);
      await this.app.workspace.getLeaf().openFile(file);
      new Notice(`Created ${filePath}`);
    } catch (error) {
      console.error('Template creation failed:', error);
      new Notice(`Could not create ${filePath}: ${error instanceof Error ? error.message : error}`);
    }
  }

  // The source folder setting without leading or trailing slashes
  private sourceFolder(): string {
    return this.settings.sourceFolder.trim().replace(/^\/+|\/+$/g, '');
  }
  
  // This is the main conversion function
  async convertToLorebook() {
    if (this.isConverting) {
      new Notice('A lorebook conversion is already running.');
      return;
    }
    
    const folder = this.sourceFolder();
    const files = this.app.vault.getMarkdownFiles()
      .filter(file => !folder || file.path.startsWith(folder + '/'));
    
    if (files.length === 0) {
      new Notice(folder ? `No notes found in "${folder}".` : 'No notes found in this vault.');
      return;
    }
    
    this.isConverting = true;
    const progress = new ProgressBar(
      files.length + 2, // Files + graph building + exporting
      'Analyzing vault structure...'
    );
    
    try {
      // Stage 1: Read and parse all files
      const fileProcessor = new FileProcessor(this.app, this.settings.defaultEntry);
      const { notes, rootPath, skipped, warnings } = await fileProcessor.processFiles(files, progress);
      
      // Stage 2: Build graph
      progress.setStatus('Building relationship graph...');
      const graphAnalyzer = new GraphAnalyzer(notes, this.settings.weights, rootPath);
      graphAnalyzer.buildGraph();
      progress.update();
      
      // Stage 3: Calculate priorities
      progress.setStatus('Calculating entry priorities...');
      graphAnalyzer.calculateEntryPriorities();
      
      // Stage 4: Export JSON
      progress.setStatus('Exporting to JSON...');
      let outputPath = this.settings.outputPath.trim() || `${this.app.vault.getName()}.json`;
      if (!outputPath.toLowerCase().endsWith('.json')) {
        outputPath += '.json';
      }
      
      const exporter = new LoreBookExporter(this.app);
      await exporter.exportLoreBookJson(notes, outputPath, this.settings);
      progress.update();
      
      // Complete: say where the file went and what needs attention
      progress.success('Conversion complete!');
      
      const summary = [`Exported ${notes.length} entries to ${outputPath}`];
      if (rootPath === null) {
        summary.push('No root note found, so the hierarchy weight had no effect.');
      }
      if (skipped.length > 0) {
        summary.push(`${skipped.length} notes could not be read.`);
      }
      if (warnings.length > 0) {
        summary.push(`${warnings.length} fields were ignored.`);
        console.warn('Lorebook Converter ignored these fields:\n' + warnings.join('\n'));
      }
      if (skipped.length > 0 || warnings.length > 0) {
        summary.push('See the developer console for details.');
      }
      new Notice(summary.join('\n'), 10000);
    } catch (error) {
      console.error('Conversion failed:', error);
      progress.error(`Conversion failed: ${error instanceof Error ? error.message : error}`);
    } finally {
      this.isConverting = false;
    }
  }
}
