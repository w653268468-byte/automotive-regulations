$ErrorActionPreference='Stop'
$page='https://www.araiindia.com/downloads/ais-downloads'
$html=(Invoke-WebRequest -Uri $page -TimeoutSec 30).Content
$match=[regex]::Match($html,"bearerToken:\s*'([^']+)'")
if(-not $match.Success){throw 'ARAI page did not publish its AIS API access token'}
$response=Invoke-RestMethod -Uri 'https://hmr.araiindia.com/api/ais/published' -Headers @{Authorization=('Bearer '+$match.Groups[1].Value)} -TimeoutSec 30
$candidates=@($response.data|Where-Object {
  $_.status -eq 'published' -and $_.document_url -match '^https://hmr\.araiindia\.com/.+\.pdf(?:\?.*)?$' -and
  $_.code -match '^\s*AIS\s*-?\s*\d+' -and $_.code -notmatch '\bTable\b'
})
function Get-Key($code){
  $m=[regex]::Match($code,'AIS\s*-?\s*(\d+)(?:\s*\(Part\s*(\d+)\))?','IgnoreCase')
  if(-not $m.Success){return $null}
  $key='AIS-'+([int]$m.Groups[1].Value).ToString('000')
  if($m.Groups[2].Success){$key+='-P'+$m.Groups[2].Value}
  return $key
}
function Get-Revision($code){
  $m=[regex]::Match($code,'Rev\.?\s*(\d+)','IgnoreCase')
  if($m.Success){return [int]$m.Groups[1].Value}
  return 0
}
$selected=@($candidates|Group-Object {Get-Key $_.code}|ForEach-Object {
  $_.Group|Sort-Object @{Expression={Get-Revision $_.code};Descending=$true},@{Expression={$_.code.Length};Descending=$true}|Select-Object -First 1
})
$verified=@($selected|ForEach-Object -Parallel {
  try{
    $r=Invoke-WebRequest -Uri $_.document_url -Method Head -TimeoutSec 30
    if($r.StatusCode -eq 200 -and $r.Headers['Content-Type'] -match 'pdf'){$_}
  }catch{}
} -ThrottleLimit 6)
$records=@($verified|ForEach-Object {
  $key=Get-Key $_.code
  $title=[System.Net.WebUtility]::HtmlDecode([string]$_.title).Trim()
  $vehicles=@()
  if($title -match '(?i)passenger|\bM1\b|\bcar\b'){$vehicles+= '乘用车'}
  if($title -match '(?i)commercial|heavy|\btruck\b|\bbus\b|\bN[123]\b'){$vehicles+= '商用车'}
  if($title -match '(?i)two.wheel|three.wheel|motorcycle|moped|\bL[1-7]\b'){$vehicles+= '摩托车'}
  [pscustomobject]@{
    id=('in-arai-'+$key.ToLowerInvariant());country='印度';topic='汽车行业标准';code=$_.code;title=$title
    url=$_.document_url;source='印度 ARAI · 已发布 AIS 标准';kind='pdf';vehicles=$vehicles
    note='ARAI 官方发布 PDF；修订、生效及车型适用性请按正文核对。';catalogSource=$page
  }
}|Sort-Object code)
$path=Join-Path $PSScriptRoot 'catalog-india-ais.json'
[IO.File]::WriteAllText($path,($records|ConvertTo-Json -Depth 8)+"`n",[Text.UTF8Encoding]::new($false))
Write-Output ("ARAI published="+$response.data.Count+" candidate="+$candidates.Count+" deduplicated="+$selected.Count+" verified="+$records.Count)

