$ErrorActionPreference='Stop'
$root=Split-Path -Parent $MyInvocation.MyCommand.Path
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if(-not (Test-Path -LiteralPath $compiler)){$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'}
if(-not (Test-Path -LiteralPath $compiler)){throw '未找到 .NET Framework C# 编译器。'}
$output=Join-Path $root '汽车法规检索.exe'
$source=Join-Path $root 'DesktopLauncher.cs'
& $compiler /nologo /target:winexe /platform:anycpu /r:System.Windows.Forms.dll /out:$output $source
if($LASTEXITCODE -ne 0){throw 'EXE 构建失败。'}
Write-Output $output

