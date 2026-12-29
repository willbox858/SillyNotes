import { App, Modal, Setting, Notice } from 'obsidian';
import { ConverterSettings } from './models';

export interface EntryTemplate {
  title: string;
  content: string;
}

export class TemplateModal extends Modal {
  result: string = '';
  title: string = '';
  keywords: string = '';
  triggerMethod: string = 'selective';
  probability: number = 75;
  depth: number = 4;
  isSubmitted: boolean = false;
  settings: ConverterSettings;

  constructor(app: App, settings: ConverterSettings) {
    super(app);
    this.settings = settings;
    
    // Initialize with default values from settings
    if (settings.defaultEntry.constant) {
      this.triggerMethod = 'constant';
    } else if (settings.defaultEntry.vectorized) {
      this.triggerMethod = 'vectorized';
    } else {
      this.triggerMethod = 'selective';
    }
    
    this.probability = settings.defaultEntry.probability;
    this.depth = settings.defaultEntry.depth;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.addClass('lorebook-template-modal');
    
    contentEl.createEl('h2', { text: 'Create Lorebook Entry Template' });
    
    // Title field
    new Setting(contentEl)
      .setName('Title')
      .setDesc('The title of your lorebook entry')
      .addText(text => text
        .setPlaceholder('Entry Title')
        .setValue(this.title)
        .onChange(value => this.title = value));
    
    // Keywords field
    new Setting(contentEl)
      .setName('Keywords')
      .setDesc('Comma-separated keywords that trigger this entry')
      .addText(text => text
        .setPlaceholder('keyword1, keyword2, keyword3')
        .setValue(this.keywords)
        .onChange(value => this.keywords = value));
    
    // Trigger method dropdown
    new Setting(contentEl)
      .setName('Trigger Method')
      .setDesc('How this entry is triggered in the AI')
      .addDropdown(dropdown => dropdown
        .addOptions({
          'selective': 'Selective',
          'constant': 'Constant',
          'vectorized': 'Vectorized'
        })
        .setValue(this.triggerMethod)
        .onChange(value => this.triggerMethod = value));
    
    // Probability slider
    new Setting(contentEl)
      .setName('Probability')
      .setDesc('Chance of entry being included (0-100)')
      .addSlider(slider => slider
        .setLimits(0, 100, 1)
        .setValue(this.probability)
        .setDynamicTooltip()
        .onChange(value => this.probability = value));
    
    // Depth slider
    new Setting(contentEl)
      .setName('Depth')
      .setDesc('Insertion depth, used when the entry position is "at depth" (1-10)')
      .addSlider(slider => slider
        .setLimits(1, 10, 1)
        .setValue(this.depth)
        .setDynamicTooltip()
        .onChange(value => this.depth = value));
    
    // Buttons
    const buttonContainer = contentEl.createDiv({ cls: 'lorebook-template-buttons' });
    
    // Cancel button
    buttonContainer.createEl('button', {
      text: 'Cancel',
      cls: 'lorebook-template-button-cancel'
    }).addEventListener('click', () => {
      this.close();
    });
    
    // Create button
    buttonContainer.createEl('button', {
      text: 'Create Template',
      cls: 'lorebook-template-button-create'
    }).addEventListener('click', () => {
      if (!this.title) {
        new Notice('Title is required!');
        return;
      }
      
      this.isSubmitted = true;
      this.generateTemplate();
      this.close();
    });
  }

  generateTemplate() {
    const lines = [`# Title: ${this.title}`];
    
    // Without keywords the converter falls back to the file name
    if (this.keywords.trim()) {
      lines.push(`# Keywords: ${this.keywords}`);
    }
    
    lines.push(
      `# Trigger Method: ${this.triggerMethod}`,
      `# Probability: ${this.probability}`,
      `# Depth: ${this.depth}`,
      '',
      '# Content:',
      'Enter your content here...',
      '',
      '## Additional Notes',
      '- Add relevant information',
      '- Link to related entries using [[Wiki Links]]',
      ''
    );
    
    this.result = lines.join('\n');
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}

// Resolves to null when the modal is cancelled
export async function createTemplate(app: App, settings: ConverterSettings): Promise<EntryTemplate | null> {
  return new Promise((resolve) => {
    const modal = new TemplateModal(app, settings);
    
    modal.onClose = () => {
      if (modal.isSubmitted && modal.result) {
        resolve({ title: modal.title, content: modal.result });
      } else {
        resolve(null);
      }
      const { contentEl } = modal;
      contentEl.empty();
    };
    
    modal.open();
  });
}
