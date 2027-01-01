# Une copie de secours chaque nuit, lancée par le Planificateur de tâches de Windows. « npm run copie:planifier » crée la tâche.
# Avec « -Heure », ce script la crée. Sans elle, il fait la copie : c'est ainsi que Windows l'appelle.
param([Parameter(Mandatory=$true)][string]$Dossier,[string]$Heure)
$projet=Split-Path -Parent $PSScriptRoot

if($Heure){
  $ErrorActionPreference='Stop'
  # « D:\ » : une barre seule avant le guillemet le ferait disparaître.
  $suite='-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "'+$PSCommandPath+'" -Dossier "'+($Dossier -replace '\\$','\\')+'"'
  $geste=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $suite -WorkingDirectory $projet
  $moment=New-ScheduledTaskTrigger -Daily -At $Heure
  # Ordinateur éteint à cette heure-là : la copie part quand il se rallume.
  $regles=New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2)
  Register-ScheduledTask -TaskName 'Arwetowa - copie de secours' -Description "Copie toute la base dans $Dossier, fermée avec la clé publique du projet." -Action $geste -Trigger $moment -Settings $regles -Force | Out-Null
  exit 0
}

[Console]::OutputEncoding=[Text.Encoding]::UTF8
Set-Location -LiteralPath $projet
try{$dit=@(& npm.cmd run -s copie $Dossier 2>&1 | ForEach-Object {"$_"});$code=$LASTEXITCODE}catch{$dit=@("$_");$code=1}
$date=Get-Date -Format 'dd/MM/yyyy HH:mm'
$journal=Join-Path $Dossier 'journal.txt'
if(Test-Path -LiteralPath $Dossier){
  $avant=if(Test-Path -LiteralPath $journal){@(Get-Content -LiteralPath $journal -Tail 400 -Encoding UTF8)}else{@()}
  $avant+@("--- $date")+$dit | Set-Content -LiteralPath $journal -Encoding UTF8
}
# Une copie ratée ne passe pas inaperçue : ce fichier reste sur le bureau jusqu'à la prochaine réussite.
$alerte=Join-Path ([Environment]::GetFolderPath('Desktop')) 'Copie de secours Arwetowa à refaire.txt'
if($code -eq 0){
  if(Test-Path -LiteralPath $alerte){Remove-Item -LiteralPath $alerte}
}else{
  @("La copie de secours du $date a échoué.","Dossier : $Dossier","Dans le dossier du projet, relance : npm run copie `"$Dossier`"",'')+$dit | Set-Content -LiteralPath $alerte -Encoding UTF8
  $code=1
}
exit $code
