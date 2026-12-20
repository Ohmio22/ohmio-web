# Al terminar tilt_a: para la cola (decodificaba por tramos de 32 imágenes), relanza el resto con el decodificado
# entero en el tiempo, rehace al final los clips con saltos (blink, look_visitor, tilt_a) y después genera el nido.
$log = 'D:\Ohmio\art\logs\relaunch2.log'
"start $(Get-Date -Format HH:mm:ss)" | Out-File $log
while (-not (Select-String -Path D:\Ohmio\art\logs\queue4.out -Pattern '^(OK|ERROR|TIMEOUT) tilt_a' -Quiet)) { Start-Sleep 3 }
Stop-Process -Id 48908 -ErrorAction SilentlyContinue
Stop-Process -Id 49424 -ErrorAction SilentlyContinue
Get-CimInstance Win32_Process -Filter "Name='python.exe'" | Where-Object { $_.CommandLine -like '*gen3.py*jobs3_queue.json*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }
Start-Sleep 1
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8199/queue -ContentType 'application/json' -Body '{"clear":true}' | Out-Null
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8199/interrupt | Out-Null
"stopped old runner $(Get-Date -Format HH:mm:ss)" | Out-File $log -Append
do { Start-Sleep 3; $q = Invoke-RestMethod -Uri http://127.0.0.1:8199/queue } while ($q.queue_running.Count -gt 0)
$names = 'caw,feathers,look_around,abbey,throat,tilt_b,wing_adjust,shake,tail,flap,blink,look_visitor,tilt_a'
$p = Start-Process -FilePath D:\AI3D\venv\Scripts\python.exe -ArgumentList 'D:\Ohmio\art\gen3.py','D:\Ohmio\art\jobs3_queue5.json',$names -WorkingDirectory D:\Ohmio\art -WindowStyle Hidden -RedirectStandardOutput D:\Ohmio\art\logs\queue5.out -RedirectStandardError D:\Ohmio\art\logs\queue5.err -PassThru
"new runner $($p.Id) $(Get-Date -Format HH:mm:ss)" | Out-File $log -Append
$p.WaitForExit()
"queue done $(Get-Date -Format HH:mm:ss)" | Out-File $log -Append
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8199/free -ContentType 'application/json' -Body '{"unload_models":true,"free_memory":true}' | Out-Null
Start-Sleep 15
$n = Start-Process -FilePath D:\AI3D\venv\Scripts\python.exe -ArgumentList 'D:\Ohmio\art\gen3.py','D:\Ohmio\art\jobs3_nest.json' -WorkingDirectory D:\Ohmio\art -WindowStyle Hidden -RedirectStandardOutput D:\Ohmio\art\logs\nest.out -RedirectStandardError D:\Ohmio\art\logs\nest.err -PassThru -Wait
"nest done $(Get-Date -Format HH:mm:ss) exit $($n.ExitCode)" | Out-File $log -Append
