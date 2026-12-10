param([string]$Name = 'chrome.exe', [string]$Mark = 'page_rig_')
# reads only: how many processes of this name carry the mark in their command line
$all = @(Get-CimInstance Win32_Process -ErrorAction Stop | Where-Object { $_.Name -eq $Name -and $_.CommandLine -and $_.CommandLine.Contains($Mark) })
[Console]::Out.Write($all.Count)
