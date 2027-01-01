# 시청 기록 적재를 Windows 작업 스케줄러에 올린다. 지우려면 -Remove를 붙인다.
# 로그인해 있을 때만, 창 없이 돈다. 꺼져 있어 놓친 실행은 다음에 켰을 때 한 번 돈다.
param([int]$Hours = 6, [string]$Name = 'SecondBrain YouTube', [switch]$Remove)
$ErrorActionPreference = 'Stop'
if ($Remove) { Unregister-ScheduledTask -TaskName $Name -Confirm:$false; "'$Name' 예약을 지웠습니다."; return }
$root = Split-Path $PSScriptRoot -Parent
$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -Argument "--headless `"$node`" --disable-warning=ExperimentalWarning scripts\youtube.mjs" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Hours $Hours)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName $Name -Action $action -Trigger $trigger -Settings $settings -Description '세컨 브레인: YouTube 시청 기록 적재' -Force | Out-Null
"'$Name' 예약을 만들었습니다. 1분 뒤 처음 돌고 ${Hours}시간마다 반복합니다."
