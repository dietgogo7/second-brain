# 앱을 Windows 작업 스케줄러에 올린다. 로그인하면 창 없이 켜지고, 꺼지면 5분 안에 다시 켜진다. 다시 켜려면 -Restart, 지우려면 -Remove를 붙인다.
# Codex와 git의 로그인을 쓰므로 Windows에 로그인해 있을 때만 돈다.
param([string]$Name = 'SecondBrain App', [switch]$Restart, [switch]$Remove)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$port = (Get-Content (Join-Path $root 'config.json') -Raw -Encoding UTF8 | ConvertFrom-Json).port
function Get-Listener { Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique }
# Stop-ScheduledTask는 conhost만 끄고 앱을 남긴다. 그래서 앱을 직접 끈다. 앱이 꺼지면 작업도 따라 끝난다
function Stop-App {
  foreach ($id in Get-Listener) {
    $line = (Get-CimInstance Win32_Process -Filter "ProcessId=$id").CommandLine
    if ($line -notmatch '\sserver\.mjs\s*$') { throw "$port 포트를 다른 프로그램이 쓰고 있어 끄지 않았습니다: $line" }
    Stop-Process -Id $id -Confirm:$false
    Wait-Process -Id $id -Timeout 20 -ErrorAction SilentlyContinue
  }
  # 앱이 꺼진 뒤에도 포트가 잠깐 남아 보일 수 있다
  for ($i = 0; $i -lt 40 -and (Get-Listener); $i++) { Start-Sleep -Milliseconds 250 }
  if (Get-Listener) { throw '앱이 꺼지지 않았습니다.' }
}
if ($Remove) { Unregister-ScheduledTask -TaskName $Name -Confirm:$false; Stop-App; "'$Name' 자동 실행을 지우고 앱을 껐습니다."; return }
if ($Restart) {
  $null = Get-ScheduledTask -TaskName $Name
  Stop-App
  # 앞 작업이 끝나기 전에 시작하면 IgnoreNew라서 무시된다
  for ($i = 0; $i -lt 40 -and (Get-ScheduledTask -TaskName $Name).State -eq 'Running'; $i++) { Start-Sleep -Milliseconds 250 }
  Start-ScheduledTask -TaskName $Name
  for ($i = 0; $i -lt 120 -and -not (Get-Listener); $i++) { Start-Sleep -Milliseconds 250 }
  if (-not (Get-Listener)) { throw '앱이 30초 안에 켜지지 않았습니다.' }
  "앱을 다시 켰습니다: http://localhost:$port"; return
}
$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -Argument "--headless `"$node`" --disable-warning=ExperimentalWarning server.mjs" -WorkingDirectory $root
# 이미 켜져 있으면 IgnoreNew라서 아무 일도 하지 않는다. Priority 기본값(7)은 디스크 읽기를 뒤로 미뤄, 다른 작업이 디스크를 쓰면 앱이 몇 분씩 멈춘다
$triggers = (New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"), (New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 5))
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -Priority 5 -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName $Name -Action $action -Trigger $triggers -Settings $settings -Description '세컨 브레인: 앱 서버' -Force | Out-Null
"'$Name' 자동 실행을 만들었습니다."
