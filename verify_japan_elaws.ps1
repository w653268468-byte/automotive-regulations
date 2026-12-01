$ErrorActionPreference='Stop'
$records=Get-Content (Join-Path $PSScriptRoot 'catalog-japan-elaws.json') -Raw -Encoding UTF8|ConvertFrom-Json
$results=@($records|ForEach-Object -Parallel {
  try{
    $r=Invoke-WebRequest -Method Head -Uri $_.apiTextUrl -TimeoutSec 20
    [pscustomobject]@{id=$_.id;status=[int]$r.StatusCode;type=[string]$r.Headers['Content-Type']}
  }catch{
    [pscustomobject]@{id=$_.id;status=0;type=$_.Exception.Message}
  }
} -ThrottleLimit 3)
$good=@($results|Where-Object {$_.status -eq 200 -and $_.type -match 'xml'})
$bad=@($results|Where-Object {$_.status -ne 200 -or $_.type -notmatch 'xml'})
[pscustomobject]@{total=$records.Count;verified=$good.Count;failed=$bad.Count}|ConvertTo-Json -Compress|Write-Output
if($bad.Count){$bad|ConvertTo-Json -Depth 3|Set-Content (Join-Path $PSScriptRoot 'verify-japan-failures.json') -Encoding UTF8}
