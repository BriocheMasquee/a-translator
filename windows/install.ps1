# Installs A-Toolbox for the current Windows user (no administrator rights): copies it to %LOCALAPPDATA%\Programs\A-Toolbox and
# creates its shortcuts. Started by Install.cmd.   -Remove: uninstalls   -Quiet: no question (tests)
param([switch]$Remove, [switch]$Quiet)
$ErrorActionPreference = 'Stop'
$fr = (Get-UICulture).TwoLetterISOLanguageName -eq 'fr'
function Say($en, $french) { if ($fr) { Write-Host $french } else { Write-Host $en } }
function Finish($code) { if (-not $Quiet) { Write-Host ''; if ($fr) { Read-Host 'Appuyez sur Entrée pour fermer' | Out-Null } else { Read-Host 'Press Enter to close' | Out-Null } }; exit $code }

$target = Join-Path $env:LOCALAPPDATA 'Programs\A-Toolbox'
$links = 'Desktop', 'Programs' | ForEach-Object { Join-Path ([Environment]::GetFolderPath($_)) 'A-Toolbox.lnk' }
try {
  if ($Remove) {
    $links + $target | Where-Object { Test-Path -LiteralPath $_ } | Remove-Item -Recurse -Force
    Say 'A-Toolbox was removed. Its settings and your own scripts remain in %APPDATA%\A-Toolbox: delete that folder too if you no longer need them.' "A-Toolbox a été supprimé. Ses réglages et vos propres scripts restent dans %APPDATA%\A-Toolbox : supprimez aussi ce dossier si vous n’en avez plus besoin."
    Finish 0
  }
  $source = Split-Path -Parent $MyInvocation.MyCommand.Path
  if (-not (Test-Path -LiteralPath (Join-Path $source 'engine\VERSION'))) {
    Say 'Extract the whole zip first, then open Install again.' "Extrayez d’abord tout le zip, puis relancez Install."
    Finish 1
  }
  $node = $null
  if (Get-Command node -ErrorAction SilentlyContinue) { $node = & node -p "typeof WebSocket === 'function' ? process.execPath : ''" }
  if (-not $node) {
    Say 'A-Toolbox needs Node.js 22 or newer. Install it from https://nodejs.org, then open Install again.' 'A-Toolbox a besoin de Node.js 22 ou plus récent. Installez-le depuis https://nodejs.org, puis relancez Install.'
    if (-not $Quiet) { Start-Process 'https://nodejs.org' }
    Finish 1
  }
  if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Recurse -Force }
  Copy-Item -LiteralPath $source -Destination $target -Recurse
  Get-ChildItem -LiteralPath $target -Recurse -File | Unblock-File
  $shell = New-Object -ComObject WScript.Shell
  foreach ($file in $links) {
    $link = $shell.CreateShortcut($file)
    $link.TargetPath = $node
    $link.Arguments = '"' + (Join-Path $target 'launcher.mjs') + '"'
    $link.WorkingDirectory = $env:USERPROFILE
    $link.IconLocation = Join-Path $target 'a-toolbox.ico'
    $link.WindowStyle = 7
    $link.Description = 'Alchemy VTT with unofficial tools'
    $link.Save()
  }
  Say 'A-Toolbox is installed. Always open Alchemy with the A-Toolbox shortcut, on the desktop or in the Start menu.' 'A-Toolbox est installé. Ouvrez toujours Alchemy avec le raccourci A-Toolbox, sur le bureau ou dans le menu Démarrer.'
  Say 'You can delete the downloaded folder.' 'Vous pouvez supprimer le dossier téléchargé.'
  Finish 0
} catch {
  Write-Host $_ -ForegroundColor Red
  Finish 1
}
