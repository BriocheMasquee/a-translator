# How to write a dictionary

Back to [A-Translator](README.md).

You can help by correcting the Spanish, Dutch, Polish and Brazilian Portuguese dictionaries, by adding a language, or by writing the dictionary of a game system.

## Start

- **A new language**: copy [`models/XX-core.json`](../../models/XX-core.json), which holds all the keys, and fill in the values.
- **A game system**: start from [`models/XX-dd5.json`](../../models/XX-dd5.json).
- **A correction**: edit the file in [`dictionaries/`](../../dictionaries/).

Never change the keys, spaces included.

## Format

A dictionary is a JSON file. The keys are the English texts as displayed by Alchemy, in lowercase:

```json
{
  "meta": {
    "id": "fr-core",
    "name": "French - Core UI",
    "lang": "fr",
    "type": "core",
    "dictVersion": "4.6"
  },
  "entries": {
    "game": "Partie",
    "character": "Personnage"
  }
}
```

| Type | Purpose |
|---|---|
| core | Alchemy's interface |
| system | Terms of a game system |
| custom | Optional additions |
| user | Personal corrections, always applied first |

Entries can also contain `{variables}` (`"{n} dice rolled"`), plural variants (`"{n} comments|one"`, `|few`, `|many`, `|other`) and variants that depend on the page. The [changelog](CHANGELOG.md) gives the details of each feature.

When the same word needs two translations, its context tells them apart: press <kbd>⌥</kbd> <kbd>⇧</kbd> <kbd>C</kbd> (<kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>C</kbd> on Windows), then click the text in Alchemy. Its context is copied.

## Before you send it

1. Increase `dictVersion` in the file **and** in [`dictionaries/manifest.json`](../../dictionaries/manifest.json), otherwise users will not get the update.
2. Open a pull request. [`tools/valider-dictionnaires.mjs`](../../tools/valider-dictionnaires.mjs) checks the dictionaries each time.
