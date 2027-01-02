<div align="center">

  <img src="assets/icon.png" width="128" alt="">

  # A-Toolbox

  Unofficial tools for [Alchemy VTT](https://alchemyrpg.com), in your browser or in the desktop app

  ![License: MIT](https://img.shields.io/badge/license-MIT-blue)

  **🇬🇧 English** · 🇫🇷 [Français](docs/README.fr.md) · 🇪🇸 [Español](docs/README.es.md) · 🇳🇱 [Nederlands](docs/README.nl.md) · 🇵🇱 [Polski](docs/README.pl.md) · 🇧🇷 [Português (Brasil)](docs/README.pt-br.md)
</div>

> [!NOTE]
> A-Toolbox is an unofficial, fan-made project. It is not affiliated with Arboreal, LLC.

## The tools

| Tool | What it does | In your browser |
|---|---|---|
| [<img src="docs/a-translator/assets/icon.svg" width="28" align="absmiddle" alt="">](docs/a-translator/README.md)&nbsp; [A-Translator](docs/a-translator/README.md) | Interface translation | [Install](https://raw.githubusercontent.com/BriocheMasquee/a-toolbox/main/userscript/a-translator.user.js) |
| [<img src="docs/a-organizer/assets/icon.svg" width="28" align="absmiddle" alt="">](docs/a-organizer/README.md)&nbsp; [A-Organizer](docs/a-organizer/README.md) | Library organization | [Install](https://raw.githubusercontent.com/BriocheMasquee/a-toolbox/main/userscript/a-organizer.user.js) |
| [<img src="docs/a-smith/assets/icon.svg" width="28" align="absmiddle" alt="">](docs/a-smith/README.md)&nbsp; [A-Smith](docs/a-smith/README.md) | System creation | [Install](https://raw.githubusercontent.com/BriocheMasquee/a-toolbox/main/userscript/a-smith.user.js) |

Click a tool's name to see what it can do.

## Install

### You use the Alchemy desktop app (macOS or Windows)

The **A-Toolbox** launcher opens Alchemy for you, with the tools inside.

1. Install [Node.js](https://nodejs.org) 22 or newer (the "LTS" version).
2. Download A-Toolbox for your computer from the [latest release](https://github.com/BriocheMasquee/a-toolbox/releases/latest), and unzip it.
3. **On a Mac**, move A-Toolbox to your Applications folder and open it. macOS blocks it the first time, because it is not notarized by Apple: open **System Settings > Privacy & Security**, scroll down and click **Open Anyway**.<br>**On Windows**, open **Install**. If a warning appears, choose **More info**, then **Run anyway**.
4. From now on, open Alchemy with A-Toolbox. With its usual icon, Alchemy opens without the tools.

### You play in your browser

1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. In Chrome or Edge, allow Tampermonkey to run scripts: right-click its icon, **Manage extension**, then turn on **Allow User Scripts**.
3. In the table above, click **Install** next to each tool you want, and confirm in the page that opens.
4. Open or reload [Alchemy](https://app.alchemyrpg.com) in your browser (to reload: **Cmd + R** on Mac, **Ctrl + R** on Windows).

## Find your tools in Alchemy

Click the Alchemy logo, then **A-Toolbox**. The list shows your tools. Click a tool to open its window, or use its switch to turn it off.

<img src="assets/menu-en.png" width="603" alt="The A-Toolbox menu in Alchemy">

## Updates

You have nothing to do. The launcher updates itself and its tools, and Tampermonkey updates the tools of your browser.

## A problem, an idea?

[Fill in the short form](https://github.com/BriocheMasquee/a-toolbox/issues/new/choose): it asks which tool it is about and where you use it. You need a GitHub account, which is free.

## Good to know

- Alchemy's own files are never modified. Open Alchemy without the tools and you find it as usual.
- The tools run inside your Alchemy session. Their whole code can be read here.
- The launcher's settings, its log and how it works are [explained here](docs/launcher.md).

## License

*Alchemy* is © Arboreal, LLC. All rights reserved.

A-Toolbox is released under the [MIT License](LICENSE). Made by [Brioche Masquée](https://github.com/BriocheMasquee).
