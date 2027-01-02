# Changelog

## 3.0.0 — not released yet

First version released together with A-Toolbox. It also brings everything listed below under 2.6.1 to 2.9.2.

### Added
- A note under the Alchemy logo, shown once to people who already used it, tells where A-Translator is now that the round button is gone.

### Changed
- The cross that deletes a dictionary appears when the pointer is on its line, a little further from the version number.
- The names of the dictionaries all use the same dash.
- In a game or universe, the dictionaries of the other systems are always set aside: the option to switch this off is gone. A homebrew system, or a system without dictionary, gets no system dictionary at all. The language dictionary, custom packs and personal edits always apply.
- The script and the dictionaries now come from the `a-toolbox` repository. The old addresses keep answering.

### Fixed
- Opening a large universe no longer freezes Alchemy for a few seconds (2.9.1).
- "Up to date" is only shown for a dictionary that was really compared with the published one.

## Dictionaries 4.6 — not released yet

Published together with A-Translator 3.0.0.

### Added
- More than 380 entries in each core dictionary (FR, ES, NL, PL, PT-BR) and in the `XX-core` template: dynamic lighting, doors and token lights, sheet builder, text editor, campaign map and VTT import, map tools, marketplace and purchases, the "More" line of each universe page.
- Texts of the A-Toolbox menu and of A-Organizer.

### Changed
- French: "Entry" is now "Entrée". Dutch: clearer words for pin and unpin.

### Removed
- Texts that Alchemy or the script no longer show.

## 2.9.2 — not released yet

### Changed
- A-Toolbox menu: the list can be pinned as a small floating bar of icons, tooltips on the switches, one-line descriptions, new credits.

## 2.9.0 — not released yet

### Changed
- The window follows Alchemy's own ones more closely: same frame, same close button. It is a little wider.

## 2.8.1 — not released yet

### Changed
- A-Toolbox menu: the apps that have a window are only marked by the golden arrow (no more border or background).

## 2.8.0 — not released yet

### Added
- An "A-Toolbox" line in the menu of the Alchemy logo, shared by the tools of Brioche Masquée: it lists the installed apps, opens A-Translator, and turns each app on or off (after a reload). A red dot next to A-Translator tells that a dictionary update exists.

### Changed
- The round floating button is gone: the "A-Toolbox" line replaces it. Alt+Shift+T still opens the window.
- New look for the window, closer to Alchemy: compact sheet, same fonts, colors and switches.
- "Add a dictionary" opens one menu with the GitHub dictionaries and the local import. Export and "Delete all modules" are in the "•••" menu.
- The dictionary editor takes the whole window, which gets wider, and shows the number of entries.
- "Custom packs" and "User overrides" are listed once there are some.
- The GitHub link and the credits left the window; the credits are in the A-Toolbox menu.

## 2.6.1 — not released yet

### Added
- In a game or universe whose system has an active dictionary, the dictionaries of the other systems are set aside (a word like "Hit Points" no longer takes the translation of another game). Unknown or homebrew system, home page, library: all active dictionaries, as before. Can be switched off in "Game systems".
- A red dot (the one Alchemy uses for news) on the A-Translator button when a newer version of an active dictionary exists on GitHub, including for a dictionary imported by hand (at most 4 checks a day; nothing is installed on its own).
- A line of a dictionary deleted in the editor stays deleted (kept in the user overrides). Above 20 lines at once, the script asks first.

### Changed
- Alt+Shift+T does nothing while the A-Translator window is open.
- Turning a language back on restores the systems, packs and user overrides that were active with it.

### Fixed
- A local import that fails says so, with the reason.
- Escape in a confirmation dialog closes that dialog only.
- Editing the left part of a line while a filter is on no longer keeps every unfinished word.
- The window fits browser windows narrower than 790 px, and low ones: the editor and the buttons stay visible.
- Turning translations off and on again no longer brings back a text Alchemy had changed in between.

## 2.4.1 — 2026-12-30

### Added
- Each dictionary can be deleted on its own (red cross at the end of its line). Nothing is final before "Save".
- The GitHub import menu separates languages, game systems and custom packs.
- Several dictionaries can be imported, updated or deleted before a single "Save".
- Every installed language is listed in the dictionary stack.
- Chat: the message step of an Alchemy action is translated when its whole text is a (long) dictionary entry.

### Changed
- Passwords and sign-in names are left out of the typed texts the script remembers; the remembered texts are cleared once, and on uninstall.
- After an import, the editor shows all the active dictionaries.
- In the editor, a line break inside a text is shown as `\n`.

### Fixed
- Importing or updating two dictionaries before saving kept only the last one.
- Editing a line could merge the active dictionaries, overwrite a disabled one, or lose existing user overrides.
- Editing any line damaged entries whose key contains `=` and texts of several lines. The wrong user overrides this created are removed at the next save.
- Enter on "Cancel" in a confirmation dialog confirmed it.
- HTML in a dictionary is shown as plain text in the A-Translator window.

## Dictionaries 4.5 — 2026-12-30

### Added
- More than 100 texts of Alchemy still in English, in each core dictionary (FR, ES, NL, PL, PT-BR) and in the `XX-core` template: new "Reveal", "Export" and import texts, terrain and lighting, standee, map variants and backgrounds, free core system module, list of available systems, item drop zones, empty descriptions, upload and folder messages.
- Texts of A-Organizer.

## Dictionaries 4.4 — 2026-12-28

The script is unchanged (2.3.0).

### Added
- More than 560 new entries in each core dictionary (FR, ES, NL, PL, PT-BR) and in the `XX-core` template, after a full review of Alchemy's interface texts: token menu, Spotlight, drawing and fog tools, initiative, dice, trackers, sheet builder, library, game connection, account and purchases, error messages.

### Fixed
- PT-BR: "Send to Back" was mistranslated.

## Dictionaries 4.3 — 2026-12-28

The script is unchanged (2.3.0).

### Added
- About 50 new entries in each core dictionary (FR, ES, NL, PL, PT-BR) and in the `XX-core` template: tactical panel (atmosphere, weather effects, grid display, snapping, fit map to grid), profile card, image gallery, modules and purchases, custom dice journal art.

## Alchemy Launcher for Windows (beta) — 2026-12-26

### Added
- Alchemy Launcher for Windows, first public version: starts the Alchemy desktop app with A-Translator, like the macOS launcher. Sources in `launcher/windows/`.

## Dictionaries 4.2 — 2026-12-26

The script is unchanged (2.3.0).

### Added
- About 250 new entries in each core dictionary (FR, ES, NL, PL, PT-BR) and in the `XX-core` template, for the texts added by Alchemy up to 1.50.0: mini map, fog and grid settings, map effects and particles, table tilt and layers, Spotlight, custom emojis and reactions, votes, notifications, trackers, default actions, character generator, currencies, System Builder options.
- Texts that were still in English: delete dialogs, copy of an object to a Homebrew module.

## 2.3.0 — 2026-11-15

### Added
- Context picker (Alt+Shift+C): click any text to copy its context (text, page, ancestors) to the clipboard, to write context-dependent entries.
- The A-Translator interface is in English by default and follows the language of the active language dictionary: its texts are ordinary dictionary entries (keys = the English texts; keys with a variable are prefixed `a-translator: `). The `XX-core` template contains them (dictionaries 4.1).
- The floating button can be dragged anywhere (position remembered; `AlchemyTranslate.resetButtonPosition()` restores the default). It now sits next to the Alchemy menu button by default instead of hiding the first entry of that menu.
- Keyboard shortcut Alt+Shift+T opens the editor, even when the button is out of reach.
- Plural forms: a pattern entry such as `"{n} comments"` can have optional variants `"{n} comments|one"`, `|few`, `|many`, `|other` (language of the active core dictionary, `Intl.PluralRules`); the plain pattern stays the fallback, so older script versions simply ignore the variants.
- Whole-sentence entries: a sentence split into several pieces by the page (adjacent text nodes written by React, a bold word, a link) is looked up as one sentence; inline elements become `<0>…</0>`, `<1>…</1>` in order. Fixes sentences like "We're working on this Game now!".
- Selector variants `"<pattern>|type=game"` (chosen from the value captured by `{type}`) and context-dependent entries `"<text>||path=…,dialog=…,within=…,tag=…"`; `AlchemyTranslate.context(el)` shows what a translator needs to write one.
- Dates written in English ("Apr 2026", "December 11, 2026", "11 Dec 2026") are shown in the language of the active core dictionary, as a whole text or inside a `{variable}`. Nothing else is converted. 12-hour times ("1:35 AM") are shown with the clock style of that language too.

## 2.2.0 — 2026-11-14

### Fixed
- Text nodes inserted on their own by the page (typical of React) were never translated.
- `placeholder`, `title` and `aria-label` rewritten by the page after load were not translated again.
- Translations containing `$&`, `$1`… were altered by the string replacement.
- Texts ending with `.`, `!`, `?` or `…` (e.g. "Sign in.") did not match their dictionary entry.
- A heading equal to the default value of a field (e.g. "New Game") was left untranslated.
- Chat: players' messages were translated on the current Alchemy markup (1.45); the detection was updated.
- Titles animated letter by letter (e.g. "Welcome to Alchemy!") are now translated.
- Performance: no more full-page scan for every text node.
- Memory: nodes removed from the page are released.
- Non-breaking / repeated spaces no longer prevent a match.

### Added
- Dictionary entries can contain `{variables}`, e.g. `"{n} dice rolled": "{n} dés lancés"`.
- "Find untranslated text" tool in the dictionary editor (introduced in 2.1.0, never released).

## 2.0.0
- Modular dictionaries (core, system, custom, user overrides), GitHub import and updates.
