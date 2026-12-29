import { ConverterSettings, LoreBookEntry, Note } from './models';

// Pure note parsing: no Obsidian imports, so it can be unit tested directly.

type FieldValue = string | number | boolean | string[];

export interface ParsedNote {
  fields: {[name: string]: FieldValue};
  content: string;
  isRoot: boolean;
  warnings: string[];
}

// "# Field Name: value". Field names are matched case-insensitively and
// without spaces, so "# Trigger Method:" becomes "triggermethod".
const FIELD_LINE = /^# ([A-Za-z0-9_ \t]+):[ \t]*(.*)$/;
const ROOT_LINE = /^# Root\s*$/;

const ARRAY_FIELDS = ['key', 'keysecondary', 'keywords'];

const BOOLEAN_FIELDS = [
  'constant', 'vectorized', 'selective', 'addmemo', 'useprobability',
  'disable', 'excluderecursion', 'preventrecursion', 'delayuntilrecursion',
  'groupoverride', 'casesensitive', 'matchwholewords', 'usegroupscoring'
];

const NUMERIC_FIELDS = [
  'selectivelogic', 'order', 'position', 'probability', 'depth',
  'groupweight', 'sticky', 'cooldown', 'delay', 'displayindex',
  'scandepth', 'role'
];

const TRIGGER_METHODS = ['constant', 'vectorized', 'selective'];

function coerceField(name: string, label: string, value: string, warnings: string[]): FieldValue | undefined {
  if (ARRAY_FIELDS.includes(name)) {
    return value.split(',').map(v => v.trim()).filter(v => v);
  }

  if (NUMERIC_FIELDS.includes(name)) {
    const num = Number(value);
    if (isNaN(num)) {
      warnings.push(`"${label}" expects a number, got "${value}"`);
      return undefined;
    }
    return num;
  }

  if (BOOLEAN_FIELDS.includes(name)) {
    if (/^(true|yes|1)$/i.test(value)) return true;
    if (/^(false|no|0)$/i.test(value)) return false;
    warnings.push(`"${label}" expects true or false, got "${value}"`);
    return undefined;
  }

  if (name === 'triggermethod') {
    const method = value.toLowerCase();
    if (!TRIGGER_METHODS.includes(method)) {
      warnings.push(`"${label}" expects constant, vectorized or selective, got "${value}"`);
      return undefined;
    }
    return method;
  }

  return value;
}

export function parseNote(text: string): ParsedNote {
  const fields: {[name: string]: FieldValue} = {};
  const warnings: string[] = [];
  const bodyLines: string[] = [];
  let contentLines: string[] | null = null;
  let inContent = false;
  let isRoot = false;

  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    const field = FIELD_LINE.exec(line);

    if (field) {
      const label = field[1].trim();
      const name = label.toLowerCase().replace(/\s+/g, '');
      const value = field[2].trim();

      // "# Content:" runs until the next field line or the end of the note
      inContent = name === 'content';
      if (inContent) {
        contentLines = value ? [value] : [];
      } else if (value) {
        const coerced = coerceField(name, label, value, warnings);
        if (coerced !== undefined) fields[name] = coerced;
      }
      continue;
    }

    if (ROOT_LINE.test(line)) {
      isRoot = true;
      continue;
    }

    if (inContent && contentLines) {
      contentLines.push(line);
    } else {
      bodyLines.push(line);
    }
  }

  // Without a "# Content:" section, the content is everything that is not a field line
  const content = (contentLines ?? bodyLines).join('\n').trim();

  return { fields, content, isRoot, warnings };
}

export function buildEntry(
  uid: number,
  parsed: ParsedNote,
  basename: string,
  defaults: ConverterSettings['defaultEntry']
): LoreBookEntry {
  const f = parsed.fields;
  const pick = <T extends FieldValue | null>(name: string, fallback: T): T =>
    (f[name] !== undefined ? f[name] : fallback) as T;
  const keys = (name: string): string[] => (f[name] as string[] | undefined) ?? [];

  // Exactly one trigger method: an explicit "# Constant: true" style flag wins,
  // then "# Trigger Method:", then the plugin default.
  const trigger =
    f.vectorized === true ? 'vectorized' :
    f.constant === true ? 'constant' :
    f.selective === true ? 'selective' :
    f.triggermethod !== undefined ? f.triggermethod :
    defaults.constant ? 'constant' :
    defaults.vectorized ? 'vectorized' :
    defaults.selective ? 'selective' : null;

  const key = keys('key').length ? keys('key') : keys('keywords');

  return {
    uid: uid,
    key: key.length ? key : [basename],
    keysecondary: keys('keysecondary'),
    comment: (f.comment as string) || (f.title as string) || basename,
    content: parsed.content,
    constant: trigger === 'constant',
    vectorized: trigger === 'vectorized',
    selective: trigger === 'selective',
    selectiveLogic: pick('selectivelogic', defaults.selectiveLogic),
    addMemo: pick('addmemo', true),
    order: pick('order', 0),
    position: pick('position', 0),
    disable: pick('disable', false),
    excludeRecursion: pick('excluderecursion', false),
    preventRecursion: pick('preventrecursion', false),
    delayUntilRecursion: pick('delayuntilrecursion', false),
    probability: pick('probability', defaults.probability),
    useProbability: pick('useprobability', true),
    depth: pick('depth', defaults.depth),
    // SillyTavern's inclusion group: only one triggered entry per group is
    // inserted, so it must stay empty unless the note asks for one.
    group: pick('group', ''),
    groupOverride: pick('groupoverride', false),
    groupWeight: pick('groupweight', defaults.groupWeight),
    scanDepth: pick<number | null>('scandepth', null),
    caseSensitive: pick<boolean | null>('casesensitive', null),
    matchWholeWords: pick<boolean | null>('matchwholewords', null),
    useGroupScoring: pick<boolean | null>('usegroupscoring', null),
    automationId: pick('automationid', ''),
    role: pick<number | null>('role', null),
    sticky: pick('sticky', 0),
    cooldown: pick('cooldown', 0),
    delay: pick('delay', 0),
    displayIndex: pick('displayindex', 0)
  };
}

export function buildNote(
  uid: number,
  path: string,
  parsed: ParsedNote,
  links: string[],
  defaults: ConverterSettings['defaultEntry']
): Note {
  const segments = path.split('/');
  const basename = segments[segments.length - 1].replace(/\.md$/i, '');

  return {
    path: path,
    basename: basename,
    folder: segments.slice(0, -1).join('/'),
    depth: segments.length - 1,
    links: links,
    hasExplicitOrder: parsed.fields.order !== undefined,
    entry: buildEntry(uid, parsed, basename, defaults)
  };
}
