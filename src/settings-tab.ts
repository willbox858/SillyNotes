import { App, PluginSettingTab, Setting, TextComponent } from 'obsidian';
import LoreBookConverterPlugin from './main';
import { DEFAULT_SETTINGS } from './models';

export class LoreBookConverterSettingTab extends PluginSettingTab {
  plugin: LoreBookConverterPlugin;

  constructor(app: App, plugin: LoreBookConverterPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass('lorebook-converter-settings');

    // Saves a numeric text field, marking the input while its value is not usable
    const numberInput = (text: TextComponent, value: number, min: number, save: (value: number) => void) => text
      .setValue(value.toString())
      .onChange(async (raw) => {
        const numValue = Number(raw);
        const valid = raw.trim() !== '' && !isNaN(numValue) && numValue >= min;
        text.inputEl.toggleClass('lorebook-invalid-input', !valid);
        if (valid) {
          save(numValue);
          await this.plugin.saveData(this.plugin.settings);
        }
      });

    new Setting(containerEl)
      .setName('Source Folder')
      .setDesc('Only notes in this folder (and its subfolders) are exported. Leave empty to export the whole vault.')
      .addText(text => text
        .setPlaceholder('Whole vault')
        .setValue(this.plugin.settings.sourceFolder)
        .onChange(async (value) => {
          this.plugin.settings.sourceFolder = value;
          await this.plugin.saveData(this.plugin.settings);
        }));

    new Setting(containerEl)
      .setName('Output Path')
      .setDesc('Where the Lorebook JSON file is saved, relative to the vault or absolute. An existing file is overwritten.')
      .addText(text => text
        .setPlaceholder(`${this.app.vault.getName()}.json`)
        .setValue(this.plugin.settings.outputPath)
        .onChange(async (value) => {
          this.plugin.settings.outputPath = value;
          await this.plugin.saveData(this.plugin.settings);
        }));

    // Default LoreBook Settings section
    new Setting(containerEl).setName('Default LoreBook Settings').setHeading();
    
    new Setting(containerEl)
      .setName('Order By Title')
      .setDesc('Entries will be ordered by their titles instead of priority score')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.defaultLoreBook.orderByTitle)
        .onChange(async (value) => {
          this.plugin.settings.defaultLoreBook.orderByTitle = value;
          await this.plugin.saveData(this.plugin.settings);
        }));
    
    new Setting(containerEl)
      .setName('Use Droste Effect')
      .setDesc('Allow lorebook entries to trigger other lorebook entries')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.defaultLoreBook.useDroste)
        .onChange(async (value) => {
          this.plugin.settings.defaultLoreBook.useDroste = value;
          await this.plugin.saveData(this.plugin.settings);
        }));
    
    new Setting(containerEl)
      .setName('Use Recursion')
      .setDesc('Allow entries to call themselves recursively')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.defaultLoreBook.useRecursion)
        .onChange(async (value) => {
          this.plugin.settings.defaultLoreBook.useRecursion = value;
          await this.plugin.saveData(this.plugin.settings);
        }));
    
    new Setting(containerEl)
      .setName('Token Budget')
      .setDesc('Maximum tokens to spend on the lorebook')
      .addText(text => numberInput(text, this.plugin.settings.defaultLoreBook.tokenBudget, 1,
        value => this.plugin.settings.defaultLoreBook.tokenBudget = value));
    
    new Setting(containerEl)
      .setName('Recursion Budget')
      .setDesc('Maximum recursion depth for entries')
      .addText(text => numberInput(text, this.plugin.settings.defaultLoreBook.recursionBudget, 1,
        value => this.plugin.settings.defaultLoreBook.recursionBudget = value));

    // Default Entry Settings section
    new Setting(containerEl).setName('Default Entry Settings').setHeading();
    
    const defaultEntry = this.plugin.settings.defaultEntry;
    
    new Setting(containerEl)
      .setName('Default Trigger Method')
      .setDesc('How entries are triggered when a note does not say')
      .addDropdown(dropdown => dropdown
        .addOptions({
          'selective': 'Selective (triggered by keywords)',
          'constant': 'Constant (always included)',
          'vectorized': 'Vectorized (matched by similarity)'
        })
        .setValue(defaultEntry.constant ? 'constant' : defaultEntry.vectorized ? 'vectorized' : 'selective')
        .onChange(async (value) => {
          defaultEntry.constant = value === 'constant';
          defaultEntry.vectorized = value === 'vectorized';
          defaultEntry.selective = value === 'selective';
          await this.plugin.saveData(this.plugin.settings);
        }));
    
    // Values are SillyTavern's world_info_logic enum
    new Setting(containerEl)
      .setName('Selective Logic')
      .setDesc('How secondary keys (the optional filter) combine with the primary keywords')
      .addDropdown(dropdown => dropdown
        .addOptions({
          '0': 'AND ANY',
          '3': 'AND ALL',
          '2': 'NOT ANY',
          '1': 'NOT ALL'
        })
        .setValue(defaultEntry.selectiveLogic.toString())
        .onChange(async (value) => {
          defaultEntry.selectiveLogic = parseInt(value);
          await this.plugin.saveData(this.plugin.settings);
        }));
    
    // Probability setting
    new Setting(containerEl)
      .setName('Default Probability')
      .setDesc('Chance of entry being included (0-100%)')
      .addSlider(slider => slider
        .setLimits(0, 100, 1)
        .setValue(this.plugin.settings.defaultEntry.probability)
        .setDynamicTooltip()
        .onChange(async (value) => {
          this.plugin.settings.defaultEntry.probability = value;
          await this.plugin.saveData(this.plugin.settings);
        }));
    
    // Depth setting
    new Setting(containerEl)
      .setName('Default Depth')
      .setDesc('Insertion depth, used when an entry position is "at depth" (1-10)')
      .addSlider(slider => slider
        .setLimits(1, 10, 1)
        .setValue(this.plugin.settings.defaultEntry.depth)
        .setDynamicTooltip()
        .onChange(async (value) => {
          this.plugin.settings.defaultEntry.depth = value;
          await this.plugin.saveData(this.plugin.settings);
        }));
    
    // Group weight setting
    new Setting(containerEl)
      .setName('Default Group Weight')
      .setDesc('Weight of entries in their group (0-100)')
      .addSlider(slider => slider
        .setLimits(0, 100, 1)
        .setValue(this.plugin.settings.defaultEntry.groupWeight)
        .setDynamicTooltip()
        .onChange(async (value) => {
          this.plugin.settings.defaultEntry.groupWeight = value;
          await this.plugin.saveData(this.plugin.settings);
        }));

    // Priority Weights section
    new Setting(containerEl)
      .setName('Priority Weights')
      .setDesc('Each note gets an importance score from the weighted sum of these factors. Only the size of the weights relative to each other matters. The most important note gets the largest order: SillyTavern gives it the token budget first and inserts it closest to the end of the context.')
      .setHeading()
      .addButton(button => button
        .setButtonText('Reset weights')
        .onClick(async () => {
          this.plugin.settings.weights = { ...DEFAULT_SETTINGS.weights };
          await this.plugin.saveData(this.plugin.settings);
          this.display();
        }));

    const createWeightSetting = (key: keyof typeof this.plugin.settings.weights, name: string, desc: string) => {
      new Setting(containerEl)
        .setName(name)
        .setDesc(desc)
        .addText(text => numberInput(text, this.plugin.settings.weights[key], 0,
          value => this.plugin.settings.weights[key] = value));
    };

    createWeightSetting('hierarchy', 'Hierarchy', 
      'Link distance from the root note (closer to the root = more important)');
    createWeightSetting('in_degree', 'In-Degree', 
      'Number of links pointing to this document');
    createWeightSetting('pagerank', 'PageRank', 
      'Overall importance based on network centrality');
    createWeightSetting('betweenness', 'Betweenness', 
      'How important this node is as a connector');
    createWeightSetting('out_degree', 'Out-Degree', 
      'Number of outgoing links');
    createWeightSetting('total_degree', 'Total Degree', 
      'Total number of links, in + out');
    createWeightSetting('file_depth', 'File Depth', 
      'Position in folder hierarchy (deeper folders = more important)');
  }
}