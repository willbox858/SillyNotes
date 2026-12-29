# Lorebook Converter Plugin Documentation

## Table of Contents
- [Introduction](#introduction)
- [Installation](#installation)
- [Setting Up Your Notes](#setting-up-your-notes)
- [Converting to Lorebook](#converting-to-lorebook)
- [Plugin Settings](#plugin-settings)
- [How It Works](#how-it-works)
- [Troubleshooting](#troubleshooting)
- [Development](#development)

## Introduction

The Lorebook Converter Plugin converts your Obsidian notes into a Lorebook JSON format that can be used with AI text generators. It preserves the relationships between your notes and calculates appropriate priorities to ensure the most relevant information is made available to the AI.

## Installation

The plugin is not in the Community Plugins list yet. Follow the [installation guide](installation-guide.md) to install it by hand.

## Setting Up Your Notes

Every non-empty note in the source folder becomes a Lorebook entry. A note with no special formatting still works: its file name becomes the keyword and title, and its whole text becomes the content.

To control an entry, add field lines. A field line starts with a single `#`, then the field name, a colon, and the value:

```markdown
# Title: Your Entry Title
# Keywords: keyword1, keyword2, keyword3
# Trigger Method: selective
# Probability: 75
# Depth: 4

# Content:
The main content of your entry goes here...

## Additional Information
- Subheadings and lists are part of the content
- Link to related entries using [[Wiki Links]]
```

Field names ignore case and spaces, so `# Trigger Method:` and `# triggermethod:` are the same field.

### Content

- With a `# Content:` line, the content is everything after it, up to the next field line or the end of the note.
- Without one, the content is the whole note minus its field lines.

### Fields

| Field | Value | Default |
|---|---|---|
| Title (or Comment) | Entry title shown in SillyTavern | File name |
| Keywords (or Key) | Comma-separated trigger words | File name |
| Keysecondary | Comma-separated optional filter words | None |
| Trigger Method | `selective`, `constant` or `vectorized` | From settings |
| Selective Logic | `0` AND ANY, `1` NOT ALL, `2` NOT ANY, `3` AND ALL | From settings |
| Probability | 0-100 | From settings |
| Depth | Insertion depth, used with position 4 (at depth) | From settings |
| Order | A fixed insertion order; skips the calculated one | Calculated |
| Position | SillyTavern insertion position number | 0 |
| Group | Inclusion group: only one triggered entry per group is inserted | None |
| Group Weight | 0-100 | From settings |
| Disable | `true` or `false` | false |

Other SillyTavern entry fields (`Exclude Recursion`, `Prevent Recursion`, `Sticky`, `Cooldown`, `Delay`, `Scan Depth`, `Case Sensitive`, and so on) can be set the same way.

A field with a value the plugin cannot use, such as `# Probability: high`, is ignored and the default applies. The result notice counts ignored fields and the developer console (`Ctrl+Shift+I`) lists them.

### Creating Entry Templates

1. Use the Command Palette (`Ctrl+P` or `Cmd+P`) to run "Create Lorebook Entry Template"
2. Fill in the details in the popup form
3. Click "Create Template"

This creates a new note named after the title, in the source folder, and opens it. Existing notes are never overwritten.

## Converting to Lorebook

There are two ways to convert your vault to a Lorebook:

1. Click the book icon in the left sidebar ribbon
2. Use the Command Palette to run "Convert Vault to Lorebook"

The conversion process:
1. Reads every non-empty note in the source folder
2. Builds a relationship graph based on wiki links
3. Calculates priorities using graph metrics
4. Exports everything to a JSON file

Progress is shown in a notification with a progress bar. When it finishes, a notice names the output file and reports any notes that could not be read or fields that were ignored. Running the conversion again overwrites the previous file.

## Plugin Settings

Settings can be accessed from Obsidian's Settings panel under "Lorebook Converter".

### Source Folder
Only notes in this folder and its subfolders are exported. Leave it empty to export the whole vault.

### Output Path
Where the Lorebook JSON file is saved, either relative to the vault or as an absolute path. By default it is saved in your vault root with the name of your vault (e.g., `MyVault.json`). Missing folders are created and `.json` is added if you leave it off.

### Default LoreBook Settings
Order By Title, Use Droste Effect, Use Recursion, Token Budget and Recursion Budget are written to the `settings` block of the exported file as they are. The plugin itself does not act on them.

### Default Entry Settings
Used for any note that does not set the field itself: trigger method, selective logic, probability, depth and group weight.

### Priority Weights
Adjust how different factors affect entry priority in the Lorebook:

- **Hierarchy**: Distance from root document
- **In-Degree**: Number of incoming links to a document
- **PageRank**: Overall importance in the network
- **Betweenness**: Importance as a connector node
- **File Depth**: Position in the folder hierarchy
- **Out-Degree**: Number of outgoing links
- **Total Degree**: Total number of links (in + out)

Higher weights give that factor more influence on the final order. Only the size of the weights relative to each other matters. Negative weights are not accepted. "Reset weights" restores the defaults.

## How It Works

### Root Document
The root document is the starting point for the hierarchy metric. The plugin uses the first note (in path order) that has `# Root` on a line of its own. If no note has the marker, it looks in the vault root for Root.md, root.md, index.md, World.md or world.md. If there is no root at all, the hierarchy metric is zero for every note (as it is for notes the root does not reach) and the result notice says so.

### Graph Analysis
The plugin builds a directed graph where:
- Each node is a document
- Each edge represents a link from one document to another, resolved the same way Obsidian resolves it (aliases, headings and folder paths all work)

It then performs various graph analysis operations:
1. **Hierarchy**: Link distance from the root; closer notes score higher
2. **In-Degree**: Count of incoming links
3. **PageRank**: Google's algorithm for page importance
4. **Betweenness Centrality**: Frequency of appearing on shortest paths
5. **File Structure**: Depth in folder hierarchy; deeper notes score higher

### Priority Calculation
Each entry's importance is a weighted sum of normalized metrics. The most important entry gets Order 1 and less important entries get larger numbers. Ties are broken by note path, so every calculated Order is unique and the same vault always produces the same file. A note that sets `# Order:` keeps its own value.

SillyTavern inserts entries with a smaller Order earlier in the context, so important entries come first. Two side effects of that in SillyTavern: text nearer the end of the context usually has more effect on the output, and when the token budget runs out, entries with a larger Order are kept first.

## Troubleshooting

### Notes Not Converting
- Empty notes are left out
- Check the Source Folder setting: notes outside it are not exported
- If the result notice reports unreadable notes or ignored fields, open the developer console (`Ctrl+Shift+I`) for the list

### Missing Relationships
- Make sure you're using wiki links `[[Like This]]` to connect notes
- Links to notes outside the source folder, or to notes that do not exist, are not counted

### Export Errors
- Check if the output path is valid and accessible
- Ensure you have write permissions to the destination folder

## Development

This plugin is written in TypeScript and uses:
- Obsidian API
- Graphology for graph operations
- The Electron framework (via Obsidian)

To build from source:
1. Clone the repository
2. Run `npm install` to install dependencies
3. Run `npm run dev` for development (watches for changes)
4. Run `npm run build` for production build
5. Run `npm test` for the unit tests
