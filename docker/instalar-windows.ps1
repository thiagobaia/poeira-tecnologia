# Chamado pelo instalar.cmd. Confere o Node (instala ou atualiza com o winget) e abre o assistente.
$ErrorActionPreference = "Stop"
$Precisa = 22
Set-Location (Split-Path -Parent $PSScriptRoot)

function Versao { try { [int]((node -v).TrimStart("v").Split(".")[0]) } catch { 0 } }
function Recarregar { $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User") }

Write-Host ""
Write-Host "  Conferindo o seu computador"
$v = Versao
if ($v -ge $Precisa) {
  Write-Host "  OK  Node $(node -v) (precisa do $Precisa ou mais novo)" -ForegroundColor Green
} else {
  if ($v -eq 0) { Write-Host "  !   Falta o Node." -ForegroundColor Yellow } else { Write-Host "  !   Seu Node e o $(node -v); o sistema precisa do $Precisa ou mais novo." -ForegroundColor Yellow }
  $r = Read-Host "  Posso instalar o Node $Precisa agora? [S/n]"
  if ($r -and $r -notmatch "^[sSyY]") { Write-Host "  Instale em https://nodejs.org (versao LTS) e rode de novo."; exit 1 }
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
  } else {
    $msi = "$env:TEMP\node.msi"
    $lista = Invoke-WebRequest "https://nodejs.org/dist/latest-v$Precisa.x/" -UseBasicParsing
    $nome = ([regex]"node-v$Precisa\.[0-9.]+-x64\.msi").Match($lista.Content).Value
    Invoke-WebRequest "https://nodejs.org/dist/latest-v$Precisa.x/$nome" -OutFile $msi -UseBasicParsing
    Start-Process msiexec.exe -Wait -ArgumentList "/i `"$msi`" /qb"
  }
  Recarregar
  if ((Versao) -lt $Precisa) { Write-Host "  O Node nao ficou pronto. Feche esta janela e de dois cliques no instalar.cmd de novo."; exit 1 }
  Write-Host "  OK  Node $(node -v) instalado" -ForegroundColor Green
}
node assistente.mjs @args
exit $LASTEXITCODE
