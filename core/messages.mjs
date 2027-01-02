#!/usr/bin/env node
// The launcher's own messages, shown before Alchemy opens: in the last known language of A-Translator (English by default).
//   node messages.mjs <key> [value]     prints the text; {x} is replaced by the value
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dataDir } from "./paths.mjs";

const TEXTS = {
  en: {
    newVersion: "A-Toolbox {x} is available. Download it, then replace the app in your Applications folder.",
    download: "Download",
    later: "Later",
    already: "The launcher is already running, and so is Alchemy.",
    justClosed: "Alchemy has just closed. Try again in a few seconds.",
    updated: "Updated: {x}",
    openedWithout: "Alchemy is already open without your apps. To add them, this launcher has to close it and open it again.",
    cancel: "Cancel",
    closeReopen: "Close and reopen",
    restarted: "Alchemy restarted without your apps, probably after an update. Close it and open it again with them?",
    notNow: "Not now",
    reopen: "Reopen with my apps",
    notClosed: "Alchemy did not close. Quit it (Cmd+Q), then open the launcher again.",
    cannotOpen: "Alchemy could not be opened.",
    notFound: "Alchemy was not found in the Applications folder.",
    keepsRestarting: "Alchemy keeps restarting without your apps. Quit it, then open the launcher again.",
    newVersionWindows: "A-Toolbox {x} is available. Open the download page? Then unzip it and run Install again.",
    notClosedWindows: "Alchemy did not close. Close it yourself, then open the launcher again.",
    notFoundWindows: "Alchemy was not found on this computer. Show where Alchemy.exe is?"
  },
  fr: {
    newVersion: "A-Toolbox {x} est disponible. Téléchargez-le, puis remplacez l’app dans votre dossier Applications.",
    download: "Télécharger",
    later: "Plus tard",
    already: "Le lanceur est déjà actif, et Alchemy aussi.",
    justClosed: "Alchemy vient de se fermer. Réessayez dans quelques secondes.",
    updated: "Mise à jour : {x}",
    openedWithout: "Alchemy est déjà ouvert sans vos apps. Pour les ajouter, le lanceur doit le fermer puis le rouvrir.",
    cancel: "Annuler",
    closeReopen: "Fermer et rouvrir",
    restarted: "Alchemy a redémarré sans vos apps, sans doute après une mise à jour. Le fermer et le rouvrir avec elles ?",
    notNow: "Pas maintenant",
    reopen: "Rouvrir avec mes apps",
    notClosed: "Alchemy ne s’est pas fermé. Quittez-le (Cmd+Q), puis rouvrez le lanceur.",
    cannotOpen: "Impossible d’ouvrir Alchemy.",
    notFound: "Alchemy est introuvable dans le dossier Applications.",
    keepsRestarting: "Alchemy redémarre sans cesse sans vos apps. Quittez-le, puis rouvrez le lanceur.",
    newVersionWindows: "A-Toolbox {x} est disponible. Ouvrir la page de téléchargement ? Décompressez ensuite le fichier et relancez Install.",
    notClosedWindows: "Alchemy ne s’est pas fermé. Fermez-le vous-même, puis rouvrez le lanceur.",
    notFoundWindows: "Alchemy est introuvable sur cet ordinateur. Indiquer où se trouve Alchemy.exe ?"
  },
  es: {
    newVersion: "A-Toolbox {x} está disponible. Descárgalo y reemplaza la app en tu carpeta Aplicaciones.",
    download: "Descargar",
    later: "Más tarde",
    already: "El lanzador ya está activo, y Alchemy también.",
    justClosed: "Alchemy acaba de cerrarse. Inténtalo de nuevo en unos segundos.",
    updated: "Actualización: {x}",
    openedWithout: "Alchemy ya está abierto sin tus apps. Para añadirlas, el lanzador tiene que cerrarlo y volver a abrirlo.",
    cancel: "Cancelar",
    closeReopen: "Cerrar y reabrir",
    restarted: "Alchemy se ha reiniciado sin tus apps, seguramente tras una actualización. ¿Cerrarlo y volver a abrirlo con ellas?",
    notNow: "Ahora no",
    reopen: "Reabrir con mis apps",
    notClosed: "Alchemy no se ha cerrado. Ciérralo (Cmd+Q) y vuelve a abrir el lanzador.",
    cannotOpen: "No se ha podido abrir Alchemy.",
    notFound: "No se encuentra Alchemy en la carpeta Aplicaciones.",
    keepsRestarting: "Alchemy se reinicia una y otra vez sin tus apps. Ciérralo y vuelve a abrir el lanzador.",
    newVersionWindows: "A-Toolbox {x} está disponible. ¿Abrir la página de descarga? Después descomprímelo y ejecuta Install de nuevo.",
    notClosedWindows: "Alchemy no se ha cerrado. Ciérralo tú mismo y vuelve a abrir el lanzador.",
    notFoundWindows: "No se encuentra Alchemy en este ordenador. ¿Indicar dónde está Alchemy.exe?"
  },
  nl: {
    newVersion: "A-Toolbox {x} is beschikbaar. Download het en vervang de app in je map Apps.",
    download: "Downloaden",
    later: "Later",
    already: "De launcher is al actief, en Alchemy ook.",
    justClosed: "Alchemy is net gesloten. Probeer het over een paar seconden opnieuw.",
    updated: "Bijgewerkt: {x}",
    openedWithout: "Alchemy is al open zonder je apps. Om ze toe te voegen, moet de launcher het sluiten en opnieuw openen.",
    cancel: "Annuleren",
    closeReopen: "Sluiten en heropenen",
    restarted: "Alchemy is opnieuw gestart zonder je apps, waarschijnlijk na een update. Sluiten en met je apps heropenen?",
    notNow: "Niet nu",
    reopen: "Heropenen met mijn apps",
    notClosed: "Alchemy is niet gesloten. Sluit het af (Cmd+Q) en open de launcher opnieuw.",
    cannotOpen: "Alchemy kon niet worden geopend.",
    notFound: "Alchemy is niet gevonden in de map Apps.",
    keepsRestarting: "Alchemy start steeds opnieuw zonder je apps. Sluit het af en open de launcher opnieuw.",
    newVersionWindows: "A-Toolbox {x} is beschikbaar. De downloadpagina openen? Pak het daarna uit en voer Install opnieuw uit.",
    notClosedWindows: "Alchemy is niet gesloten. Sluit het zelf en open de launcher opnieuw.",
    notFoundWindows: "Alchemy is niet gevonden op deze computer. Aangeven waar Alchemy.exe staat?"
  },
  pl: {
    newVersion: "A-Toolbox {x} jest dostępny. Pobierz go i zastąp aplikację w folderze Aplikacje.",
    download: "Pobierz",
    later: "Później",
    already: "Launcher już działa, Alchemy również.",
    justClosed: "Alchemy właśnie się zamknęło. Spróbuj ponownie za kilka sekund.",
    updated: "Zaktualizowano: {x}",
    openedWithout: "Alchemy jest już otwarte bez Twoich aplikacji. Aby je dodać, launcher musi je zamknąć i otworzyć ponownie.",
    cancel: "Anuluj",
    closeReopen: "Zamknij i otwórz ponownie",
    restarted: "Alchemy uruchomiło się ponownie bez Twoich aplikacji, prawdopodobnie po aktualizacji. Zamknąć je i otworzyć z nimi?",
    notNow: "Nie teraz",
    reopen: "Otwórz z aplikacjami",
    notClosed: "Alchemy się nie zamknęło. Zamknij je (Cmd+Q) i otwórz launcher ponownie.",
    cannotOpen: "Nie udało się otworzyć Alchemy.",
    notFound: "Nie znaleziono Alchemy w folderze Aplikacje.",
    keepsRestarting: "Alchemy ciągle uruchamia się bez Twoich aplikacji. Zamknij je i otwórz launcher ponownie.",
    newVersionWindows: "A-Toolbox {x} jest dostępny. Otworzyć stronę pobierania? Potem rozpakuj plik i ponownie uruchom Install.",
    notClosedWindows: "Alchemy się nie zamknęło. Zamknij je samodzielnie i otwórz launcher ponownie.",
    notFoundWindows: "Nie znaleziono Alchemy na tym komputerze. Wskazać, gdzie jest Alchemy.exe?"
  },
  pt_br: {
    newVersion: "O A-Toolbox {x} está disponível. Baixe-o e substitua o app na pasta Aplicativos.",
    download: "Baixar",
    later: "Mais tarde",
    already: "O launcher já está ativo, e o Alchemy também.",
    justClosed: "O Alchemy acabou de fechar. Tente de novo em alguns segundos.",
    updated: "Atualizado: {x}",
    openedWithout: "O Alchemy já está aberto sem seus apps. Para adicioná-los, o launcher precisa fechá-lo e abri-lo de novo.",
    cancel: "Cancelar",
    closeReopen: "Fechar e reabrir",
    restarted: "O Alchemy reiniciou sem seus apps, provavelmente após uma atualização. Fechar e reabrir com eles?",
    notNow: "Agora não",
    reopen: "Reabrir com meus apps",
    notClosed: "O Alchemy não fechou. Encerre-o (Cmd+Q) e abra o launcher de novo.",
    cannotOpen: "Não foi possível abrir o Alchemy.",
    notFound: "O Alchemy não foi encontrado na pasta Aplicativos.",
    keepsRestarting: "O Alchemy continua reiniciando sem seus apps. Encerre-o e abra o launcher de novo.",
    newVersionWindows: "O A-Toolbox {x} está disponível. Abrir a página de download? Depois descompacte-o e execute Install de novo.",
    notClosedWindows: "O Alchemy não fechou. Feche-o você mesmo e abra o launcher de novo.",
    notFoundWindows: "O Alchemy não foi encontrado neste computador. Indicar onde está o Alchemy.exe?"
  }
};
export { TEXTS };

export function normalizeLanguage(lang) {
  const l = String(lang || "").trim().toLowerCase().replace("-", "_");
  if (TEXTS[l]) return l;
  if (l.startsWith("pt")) return "pt_br";
  return TEXTS[l.split("_")[0]] ? l.split("_")[0] : "en";
}
const languageFile = (dir) => path.join(dir, "language");
export function readLanguage(dir = dataDir()) {
  try { return normalizeLanguage(fs.readFileSync(languageFile(dir), "utf8")); } catch (_) { return "en"; }
}
export function saveLanguage(lang, dir = dataDir()) {
  const l = normalizeLanguage(lang);
  if (l === readLanguage(dir)) return false;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(languageFile(dir), l);
  return true;
}
// Some texts have their own version for Windows.
export const message = (key, x = "", lang = readLanguage(), platform = process.platform) => ((platform === "win32" && TEXTS[lang][key + "Windows"]) || (TEXTS[lang][key] ?? TEXTS.en[key] ?? key)).replace("{x}", () => x);

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) process.stdout.write(message(process.argv[2], process.argv[3]));
