// Define interfaces for our data structures
export interface LoreBookEntry {
  uid: number;
  key: string[];
  keysecondary: string[];
  comment: string;
  content: string;
  constant: boolean;
  vectorized: boolean;
  selective: boolean;
  selectiveLogic: number;
  addMemo: boolean;
  order: number;
  position: number;
  disable: boolean;
  excludeRecursion: boolean;
  preventRecursion: boolean;
  delayUntilRecursion: boolean;
  probability: number;
  useProbability: boolean;
  depth: number;
  group: string;
  groupOverride: boolean;
  groupWeight: number;
  scanDepth: number | null;
  caseSensitive: boolean | null;
  matchWholeWords: boolean | null;
  useGroupScoring: boolean | null;
  automationId: string;
  role: number | null;
  sticky: number;
  cooldown: number;
  delay: number;
  displayIndex: number;
}

// A vault note on its way to becoming a lorebook entry. The entry is the
// SillyTavern output record; everything else is what the pipeline needs to
// know about the note itself.
export interface Note {
  path: string;      // vault path, the note's identity
  basename: string;  // file name without extension
  folder: string;    // parent folder path, '' at the vault root
  depth: number;     // folder depth, 0 at the vault root
  links: string[];   // vault paths of the notes this note links to
  hasExplicitOrder: boolean; // the note set "# Order:" itself
  entry: LoreBookEntry;
}

export interface LoreBookSettings {
  orderByTitle: boolean;
  useDroste: boolean;
  useRecursion: boolean;
  tokenBudget: number;
  recursionBudget: number;
}

export interface LoreBook {
  entries: {[key: string]: LoreBookEntry};
  settings: LoreBookSettings;
}

export interface ConverterSettings {
  weights: {
    hierarchy: number;
    in_degree: number;
    pagerank: number;
    betweenness: number;
    out_degree: number;
    total_degree: number;
    file_depth: number;
  };
  outputPath: string;
  sourceFolder: string; // only notes under this folder are exported; '' means the whole vault
  defaultLoreBook: LoreBookSettings;
  defaultEntry: {
    constant: boolean;
    vectorized: boolean;
    selective: boolean;
    selectiveLogic: number;
    probability: number;
    depth: number;
    groupWeight: number;
  };
}

export const DEFAULT_SETTINGS: ConverterSettings = {
  weights: {
    hierarchy: 8000,
    in_degree: 4000,
    pagerank: 2000,
    betweenness: 1000,
    out_degree: 500,
    total_degree: 100,
    file_depth: 2000
  },
  outputPath: '',
  sourceFolder: '',
  defaultLoreBook: {
    orderByTitle: false,
    useDroste: true,
    useRecursion: true,
    tokenBudget: 2048,
    recursionBudget: 100
  },
  defaultEntry: {
    constant: false,
    vectorized: false,
    selective: true,
    selectiveLogic: 0,
    probability: 100,
    depth: 4,
    groupWeight: 100
  }
};

// Saved settings may predate newer keys, so fill every nested object from the
// defaults. Always returns fresh objects: DEFAULT_SETTINGS is never aliased.
export function mergeSettings(saved: Partial<ConverterSettings> | null | undefined): ConverterSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    weights: { ...DEFAULT_SETTINGS.weights, ...saved?.weights },
    defaultLoreBook: { ...DEFAULT_SETTINGS.defaultLoreBook, ...saved?.defaultLoreBook },
    defaultEntry: { ...DEFAULT_SETTINGS.defaultEntry, ...saved?.defaultEntry }
  };
}
