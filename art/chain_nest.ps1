# Cuando termine la cola de Wan, libera la memoria y genera la obra del nido con FLUX.
$log = 'D:\Ohmio\art\logs\chain_nest.log'
"start $(Get-Date -Format HH:mm:ss)" | Out-File $log
while (Get-Process -Id 49424 -ErrorAction SilentlyContinue) { Start-Sleep 15 }
"queue done $(Get-Date -Format HH:mm:ss)" | Out-File $log -Append
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8199/free -ContentType 'application/json' -Body '{"unload_models":true,"free_memory":true}' | Out-Null
Start-Sleep 15
$p = Start-Process -FilePath D:\AI3D\venv\Scripts\python.exe -ArgumentList 'D:\Ohmio\art\gen3.py','D:\Ohmio\art\jobs3_nest.json' -WorkingDirectory D:\Ohmio\art -WindowStyle Hidden -RedirectStandardOutput D:\Ohmio\art\logs\nest.out -RedirectStandardError D:\Ohmio\art\logs\nest.err -PassThru -Wait
"nest done $(Get-Date -Format HH:mm:ss) exit $($p.ExitCode)" | Out-File $log -Append
