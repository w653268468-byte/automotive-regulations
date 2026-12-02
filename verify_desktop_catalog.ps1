$ErrorActionPreference='Stop'
$scriptPath=Join-Path $PSScriptRoot '法规检索桌面版.ps1'
$source=[IO.File]::ReadAllText($scriptPath)
$env:AUTOREG_VERIFY_ROOT=$PSScriptRoot
$source=$source.Replace('$root = Split-Path -Parent $MyInvocation.MyCommand.Path','$root = $env:AUTOREG_VERIFY_ROOT')
$needle='[void]$form.ShowDialog()'
if(-not $source.Contains($needle)){throw 'Desktop entry point not found'}
$source=$source.Replace($needle,'Write-Output ("desktop_rows={0};cloud_records={1};shard_errors={2}" -f $grid.Rows.Count,$items.Count,$script:catalogErrors.Count);$form.Dispose()')
& ([ScriptBlock]::Create($source))

