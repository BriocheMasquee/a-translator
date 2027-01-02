# Le lanceur A-Toolbox en détail

[Retour à l'accueil](../README.fr.md) · 🇬🇧 [English](launcher.md)

## Mises à jour

À chaque démarrage, A-Toolbox cherche une version plus récente de chaque app dans ce dépôt. S'il y en a une, elle est contrôlée, utilisée et conservée. Hors connexion, ou en cas de problème, la dernière copie qui fonctionne est utilisée.

A-Toolbox se met aussi à jour tout seul : une nouvelle version est téléchargée pendant que vous jouez, contrôlée, puis utilisée au démarrage suivant. Si elle ne fonctionne pas, la précédente reprend sa place. Il peut arriver, rarement, qu'une version demande un nouveau téléchargement : un message propose alors d'ouvrir la page.

Pour arrêter toutes ces vérifications, placez un fichier vide nommé `no-auto-update` dans le dossier de données d'A-Toolbox :

- macOS : `~/Library/Application Support/A-Toolbox/`
- Windows : `%APPDATA%\A-Toolbox\`

## Vos propres scripts

Placez vos fichiers `*.user.js` dans un dossier `personal-scripts`, à l'intérieur de ce même dossier de données. Ils sont ajoutés à Alchemy à côté des apps, et ne sont jamais mis à jour. Ils s'exécutent dans votre session Alchemy : n'utilisez que des scripts de confiance.

Si vous écrivez vous-même des apps, un fichier `workshop.txt` dans le dossier de données peut donner vos dossiers de travail, un par ligne. À chaque démarrage, A-Toolbox prend alors les scripts et les dictionnaires d'A-Translator qui s'y trouvent, s'ils sont au moins aussi récents que les autres.

## Comment ça marche

A-Toolbox démarre Alchemy avec un port de débogage accessible uniquement depuis votre ordinateur, tant qu'Alchemy est ouvert, et s'en sert pour ajouter les scripts aux pages d'Alchemy. Les autres programmes de votre ordinateur pourraient aussi atteindre ce port. Sur Mac, pour ne pas ouvrir de port, placez un fichier vide nommé `pipe-mode` dans le dossier de données ; Alchemy se ferme alors si A-Toolbox s'arrête.

En cas de problème, le journal est `~/Library/Logs/A-Toolbox.log` sur Mac, `%APPDATA%\A-Toolbox\A-Toolbox.log` sur Windows.

## Le construire vous-même

```sh
bash macos/build-launcher.sh   # sur Mac : crée dist/A-Toolbox.app
node windows/build.mjs         # sur tout système : crée le zip pour Windows, dans dist/
node tests/run.mjs             # essais, demande Chrome ou Chromium (CHROME=/chemin/vers/chrome)
```

- `apps.json` : la liste des apps
- `engine.json` : empreintes des fichiers qui se mettent à jour (`node tools/make-manifest.mjs`)
- `core/` : mises à jour, messages et injection, communs à tous les systèmes
- `macos/` : l'app Mac
- `windows/` : la version Windows
