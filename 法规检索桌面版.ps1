Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$configPath = Join-Path $root 'cloud-config.json'
$config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
function Convert-JsonEntries($json) {
  $parsed = ConvertFrom-Json -InputObject $json
  foreach($entry in $parsed) { Write-Output $entry }
}
function Get-CloudCatalog($url) {
  $separator = if ($url.Contains('?')) {'&'} else {'?'}
  $requestUrl = $url + $separator + 'v=' + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  $response = Invoke-RestMethod -Uri $requestUrl -TimeoutSec 20 -Headers @{'User-Agent'='AutomotiveRegulationsDesktop';'Cache-Control'='no-cache'}
  if ($response.content -and $response.encoding -eq 'base64') {
    $json = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String(($response.content -replace '\s','')))
    Convert-JsonEntries $json
    return
  }
  foreach($entry in $response) { Write-Output $entry }
}
function Get-AllCatalog {
  $urls=@($config.catalogUrls|Where-Object {$_})
  if($urls.Count -eq 0 -and $config.catalogUrl){$urls=@($config.catalogUrl)}
  $seen=New-Object 'System.Collections.Generic.HashSet[string]'
  $seenUrls=New-Object 'System.Collections.Generic.HashSet[string]'
  $script:catalogErrors=@()
  Add-Type -AssemblyName System.Net.Http
  $client=New-Object System.Net.Http.HttpClient
  $client.Timeout=[TimeSpan]::FromSeconds(60)
  $client.DefaultRequestHeaders.UserAgent.ParseAdd('AutomotiveRegulationsDesktop/1.0')
  $tasks=New-Object 'System.Collections.Generic.List[System.Threading.Tasks.Task[string]]'
  for($offset=0;$offset -lt $urls.Count;$offset+=5){
    $batch=@(for($j=$offset;$j -lt [Math]::Min($offset+5,$urls.Count);$j++){ $client.GetStringAsync([string]$urls[$j]) })
    foreach($task in $batch){$tasks.Add($task)}
    try{[void][System.Threading.Tasks.Task]::WaitAll([System.Threading.Tasks.Task[]]$batch,65000)}catch{}
  }
  for($attempt=1;$attempt -le 2;$attempt++){
    $failedIndexes=@(for($j=0;$j -lt $tasks.Count;$j++){if(-not $tasks[$j].IsCompleted -or $tasks[$j].IsFaulted -or $tasks[$j].IsCanceled){$j}})
    if($failedIndexes.Count -eq 0){break}
    Start-Sleep -Milliseconds (400*$attempt)
    foreach($j in $failedIndexes){
      $retryUrl=[string]$urls[$j]
      if($attempt -eq 1){$retryUrl=$retryUrl.Replace('https://raw.githubusercontent.com/w653268468-byte/automotive-regulations/main/','https://cdn.jsdelivr.net/gh/w653268468-byte/automotive-regulations@main/')}
      $tasks[$j]=$client.GetStringAsync($retryUrl)
    }
    $retryTasks=@($failedIndexes|ForEach-Object {$tasks[$_]})
    try{[void][System.Threading.Tasks.Task]::WaitAll([System.Threading.Tasks.Task[]]$retryTasks,65000)}catch{}
  }
  for($i=0;$i -lt $urls.Count;$i++){
    $url=$urls[$i]
    try {
      if(-not $tasks[$i].IsCompleted){throw '请求超时'}
      $response=ConvertFrom-Json -InputObject $tasks[$i].GetAwaiter().GetResult()
      if($response.content -and $response.encoding -eq 'base64'){
        $json=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String(($response.content -replace '\s','')))
        $entries=@(Convert-JsonEntries $json)
      }else{$entries=@($response)}
      foreach($entry in $entries){
        $key=if($entry.country -and $entry.code){([string]$entry.country+'|'+[string]$entry.code).ToLowerInvariant()}else{[string]$entry.id}
        $canonicalUrl=if($entry.url){(([string]$entry.url -replace '/@@display-file/file$','').TrimEnd('/')).ToLowerInvariant()}else{''}
        if($key -and $seen.Add($key) -and (-not $canonicalUrl -or $seenUrls.Add($canonicalUrl))){Write-Output $entry}
      }
    } catch {
      $script:catalogErrors+=([string]$url+'：'+$_.Exception.Message)
    }
  }
  $client.Dispose()
  if($seen.Count -eq 0){throw ('云端目录均无法读取：'+($script:catalogErrors -join '；'))}
}
$snapshotPath=Join-Path $root 'catalog-snapshot.json.gz'
if(-not (Test-Path -LiteralPath $snapshotPath)){
  [System.Windows.Forms.MessageBox]::Show('缺少法规目录快照。请完整解压软件压缩包后再打开 EXE。','文件不完整')|Out-Null
  exit 1
}
$snapshotStream=[IO.File]::OpenRead($snapshotPath)
try{
  $gzip=New-Object IO.Compression.GZipStream($snapshotStream,[IO.Compression.CompressionMode]::Decompress)
  $reader=New-Object IO.StreamReader($gzip,[Text.Encoding]::UTF8)
  try{$items=@(Convert-JsonEntries $reader.ReadToEnd())}finally{$reader.Dispose()}
}finally{$snapshotStream.Dispose()}
$sources=@(Convert-JsonEntries (Get-Content -LiteralPath (Join-Path $root 'sources.json') -Raw -Encoding UTF8))
$script:catalogErrors=@()

$form = New-Object System.Windows.Forms.Form
$form.Text = '汽车行业法规检索 · 桌面版'
$form.Size = New-Object System.Drawing.Size(1120,680)
$form.MinimumSize = New-Object System.Drawing.Size(1120,650)
$form.StartPosition = 'CenterScreen'
$form.Font = New-Object System.Drawing.Font('Microsoft YaHei UI',10)
$form.BackColor = [System.Drawing.Color]::FromArgb(245,248,250)
$form.AutoScaleMode = [System.Windows.Forms.AutoScaleMode]::Dpi
$euMembers = @('奥地利','比利时','保加利亚','克罗地亚','塞浦路斯','捷克','丹麦','爱沙尼亚','芬兰','法国','德国','希腊','匈牙利','爱尔兰','意大利','拉脱维亚','立陶宛','卢森堡','马耳他','荷兰','波兰','葡萄牙','罗马尼亚','斯洛伐克','斯洛文尼亚','西班牙','瑞典')

$hero=New-Object System.Windows.Forms.Panel
$hero.SetBounds(0,0,1280,88);$hero.Anchor='Top,Left,Right'
$hero.BackColor=[System.Drawing.Color]::FromArgb(18,57,64)
$form.Controls.Add($hero)
$heading=New-Object System.Windows.Forms.Label
$heading.Text='汽车行业法规库';$heading.ForeColor=[System.Drawing.Color]::White
$heading.Font=New-Object System.Drawing.Font('Microsoft YaHei UI',19,[System.Drawing.FontStyle]::Bold)
$heading.SetBounds(24,13,500,37);$hero.Controls.Add($heading)
$subheading=New-Object System.Windows.Forms.Label
$subheading.Text='官方原文 · 桌面阅读 · 按需下载'
$subheading.ForeColor=[System.Drawing.Color]::FromArgb(198,226,224)
$subheading.SetBounds(26,55,540,22);$hero.Controls.Add($subheading)
$countBadge=New-Object System.Windows.Forms.Label
$countBadge.Text='云端目录正在就绪';$countBadge.TextAlign='MiddleRight'
$countBadge.ForeColor=[System.Drawing.Color]::FromArgb(198,226,224)
$countBadge.SetBounds(900,30,345,28);$countBadge.Anchor='Top,Right';$hero.Controls.Add($countBadge)
$filterPanel=New-Object System.Windows.Forms.Panel
$filterPanel.SetBounds(0,88,1280,88);$filterPanel.Anchor='Top,Left,Right'
$filterPanel.BackColor=[System.Drawing.Color]::White;$form.Controls.Add($filterPanel)
function Add-FilterLabel($text,$left,$width) {
  $label=New-Object System.Windows.Forms.Label
  $label.Text=$text;$label.ForeColor=[System.Drawing.Color]::FromArgb(73,92,99)
  $label.SetBounds($left,7,$width,21);$filterPanel.Controls.Add($label)
  return $label
}
$searchLabel=Add-FilterLabel '法规编号或名称' 24 330
$countryLabel=Add-FilterLabel '国家 / 地区' 450 180
$vehicleLabel=Add-FilterLabel '车型' 650 140
$topicLabel=Add-FilterLabel '主题' 810 180
$search = New-Object System.Windows.Forms.TextBox
$search.SetBounds(24,36,410,33);$search.BorderStyle='FixedSingle'
$filterPanel.Controls.Add($search)
$tip = New-Object System.Windows.Forms.ToolTip
$tip.SetToolTip($search,'输入法规编号或名称；支持精确编号匹配')
function Is-ReadableEntry($item) {
  if($item.kind -eq 'preview'){return $true}
  if($item.kind -eq 'catalog' -or $item.url -match '/search/|[?&]q='){return $false}
  $indexOnly='unece\.org/transport/vehicle-regulations-wp29/standards/addenda-1958-agreement-regulations-|gov\.br/inmetro/.*/tabelas-de-eficiencia-|openstd\.samr\.gov\.cn/bzgk/std/(newGbInfo|std_list|nd\?)|mlit\.go\.jp/jidosha/jidosha_(fr10|fr7|tk10)_'
  return ([string]$item.url -notmatch $indexOnly)
}
function Matches-Topic($item,$selectedTopic) {
  if(-not $selectedTopic -or $selectedTopic -eq '全部主题'){return $true}
  if($selectedTopic -eq '排放与能耗'){
    return ([string]$item.topic -match '排放|能耗|燃料经济性|经济性|燃油|电耗|能源消耗|碳排放|CO2')
  }
  return ([string]$item.topic -eq $selectedTopic)
}
$country = New-Object System.Windows.Forms.ComboBox
$country.SetBounds(450,36,180,33);$country.DropDownStyle='DropDownList'
[void]$country.Items.Add('全部国家/地区')
@($items | Where-Object {Is-ReadableEntry $_} | ForEach-Object country | Sort-Object -Unique) | ForEach-Object {[void]$country.Items.Add($_)}
$country.SelectedIndex=0;$filterPanel.Controls.Add($country)
$vehicle = New-Object System.Windows.Forms.ComboBox
$vehicle.SetBounds(650,36,140,33);$vehicle.DropDownStyle='DropDownList'
@('全部车型','乘用车','商用车','摩托车')|ForEach-Object{[void]$vehicle.Items.Add($_)}
$vehicle.SelectedIndex=0;$filterPanel.Controls.Add($vehicle)
$topic = New-Object System.Windows.Forms.ComboBox
$topic.SetBounds(810,36,180,33);$topic.DropDownStyle='DropDownList'
[void]$topic.Items.Add('全部主题')
@($items | ForEach-Object topic | Sort-Object -Unique)|ForEach-Object{[void]$topic.Items.Add($_)}
$topic.SelectedIndex=0;$filterPanel.Controls.Add($topic)
$online = New-Object System.Windows.Forms.Button
$online.Text='搜索官方来源';$online.SetBounds(1010,34,240,37);$filterPanel.Controls.Add($online)

$grid = New-Object System.Windows.Forms.DataGridView
$grid.SetBounds(24,194,1232,466)
$grid.Anchor='Top,Bottom,Left,Right'
$grid.ReadOnly=$true;$grid.AllowUserToAddRows=$false;$grid.AllowUserToDeleteRows=$false
$grid.SelectionMode='FullRowSelect';$grid.MultiSelect=$false;$grid.AutoSizeColumnsMode='Fill'
$grid.BackgroundColor=[System.Drawing.Color]::White
$grid.BorderStyle='None';$grid.RowHeadersVisible=$false
$grid.RowTemplate.Height=34;$grid.ColumnHeadersHeight=42
$grid.ColumnHeadersHeightSizeMode='DisableResizing'
$grid.AutoSizeRowsMode='None'
$grid.ColumnHeadersBorderStyle='None';$grid.CellBorderStyle='SingleHorizontal'
$grid.EnableHeadersVisualStyles=$false
$grid.ColumnHeadersDefaultCellStyle.BackColor=[System.Drawing.Color]::FromArgb(19,77,82)
$grid.ColumnHeadersDefaultCellStyle.ForeColor=[System.Drawing.Color]::White
$grid.AlternatingRowsDefaultCellStyle.BackColor=[System.Drawing.Color]::FromArgb(241,247,247)
$grid.DefaultCellStyle.SelectionBackColor=[System.Drawing.Color]::FromArgb(26,105,111)
$grid.DefaultCellStyle.SelectionForeColor=[System.Drawing.Color]::White
$grid.DefaultCellStyle.Padding=New-Object System.Windows.Forms.Padding(6,0,6,0)
@('国家/地区','车型','主题','编号','法规名称','来源','文件方式')|ForEach-Object{[void]$grid.Columns.Add($_,$_)}
$grid.Columns[4].FillWeight=220
$grid.Columns[0].FillWeight=85;$grid.Columns[1].FillWeight=110
$grid.Columns[2].FillWeight=120;$grid.Columns[3].FillWeight=115
$grid.Columns[5].FillWeight=135;$grid.Columns[6].FillWeight=85
$grid.Add_CellFormatting({
  param($sender,$eventArgs)
  if($eventArgs.RowIndex -lt 0 -or $eventArgs.ColumnIndex -ne 6){return}
  $value=[string]$eventArgs.Value
  if($value -eq '在线 PDF'){$eventArgs.CellStyle.ForeColor=[System.Drawing.Color]::FromArgb(18,112,94)}
  elseif($value -eq '官方在线预览'){$eventArgs.CellStyle.ForeColor=[System.Drawing.Color]::FromArgb(151,98,24)}
  elseif($value -eq '历史规则 PDF'){$eventArgs.CellStyle.ForeColor=[System.Drawing.Color]::FromArgb(101,109,121)}
})
$form.Controls.Add($grid)
$emptyState=New-Object System.Windows.Forms.Label
$emptyState.Text='没有找到匹配的法规。试试清空关键词，或选择“全部主题”。'
$emptyState.TextAlign='MiddleCenter'
$emptyState.ForeColor=[System.Drawing.Color]::FromArgb(97,112,119)
$emptyState.BackColor=[System.Drawing.Color]::White
$emptyState.Font=New-Object System.Drawing.Font('Microsoft YaHei UI',11)
$emptyState.Visible=$false
$form.Controls.Add($emptyState)

$status = New-Object System.Windows.Forms.Label
$status.SetBounds(24,671,1232,28);$status.Anchor='Bottom,Left,Right'
$status.ForeColor=[System.Drawing.Color]::FromArgb(73,92,99);$form.Controls.Add($status)
$actionPanel=New-Object System.Windows.Forms.Panel
$actionPanel.SetBounds(0,710,1280,66);$actionPanel.Anchor='Bottom,Left,Right'
$actionPanel.BackColor=[System.Drawing.Color]::White;$form.Controls.Add($actionPanel)
$read = New-Object System.Windows.Forms.Button
$read.Text='阅读原文';$read.SetBounds(24,14,138,38);$actionPanel.Controls.Add($read)
$download = New-Object System.Windows.Forms.Button
$download.Text='下载 / 导出';$download.SetBounds(176,14,140,38);$actionPanel.Controls.Add($download)
$openDir = New-Object System.Windows.Forms.Button
$openDir.Text='刷新云端目录';$openDir.SetBounds(330,14,150,38);$actionPanel.Controls.Add($openDir)
$source = New-Object System.Windows.Forms.Button
$source.Text='官方链接';$source.SetBounds(494,14,125,38);$actionPanel.Controls.Add($source)
foreach($button in @($read,$download,$openDir,$source,$online)){
  $button.FlatStyle='Flat'
  $button.FlatAppearance.BorderSize=1
  $button.BackColor=[System.Drawing.Color]::White
  $button.ForeColor=[System.Drawing.Color]::FromArgb(19,77,82)
}
$read.BackColor=[System.Drawing.Color]::FromArgb(19,77,82)
$read.ForeColor=[System.Drawing.Color]::White
function Update-WindowLayout {
  $w=$form.ClientSize.Width;$h=$form.ClientSize.Height
  $hero.Width=$w;$filterPanel.Width=$w
  $online.Left=$w-264;$online.Width=240
  $topic.Left=$online.Left-200;$topicLabel.Left=$topic.Left
  $vehicle.Left=$topic.Left-160;$vehicleLabel.Left=$vehicle.Left
  $country.Left=$vehicle.Left-200;$countryLabel.Left=$country.Left
  $search.Width=[Math]::Max(240,$country.Left-40);$searchLabel.Width=$search.Width
  $grid.SetBounds(24,194,[Math]::Max(600,$w-48),[Math]::Max(250,$h-322))
  $emptyState.SetBounds($grid.Left+20,$grid.Top+58,$grid.Width-40,60)
  $status.SetBounds(24,$h-119,[Math]::Max(600,$w-48),28)
  $actionPanel.SetBounds(0,$h-68,$w,68)
}
$form.Add_Resize({Update-WindowLayout})
Update-WindowLayout
$searchTimer=New-Object System.Windows.Forms.Timer
$searchTimer.Interval=250
$searchTimer.Add_Tick({$searchTimer.Stop();Refresh-Grid})

function Refresh-Grid {
  $grid.Rows.Clear()
  $query=$search.Text.Trim().ToLowerInvariant()
  $queryVariants=@($query)
  if($query){
    $aliases=@{'混动'='混合动力';'插混'='插电式混合动力';'油耗'='燃料消耗';'电耗'='电能消耗';'新能源车'='新能源汽车'}
    foreach($alias in $aliases.Keys){if($query.Contains($alias)){$queryVariants+= $query.Replace($alias,$aliases[$alias])}}
  }
  $exactCodeMatch=$false
  if($query){foreach($candidate in $items){if([string]$candidate.code -and $candidate.code.ToLowerInvariant() -eq $query){$exactCodeMatch=$true;break}}}
  foreach($item in $items){
    if(-not (Is-ReadableEntry $item)){continue}
    if($country.SelectedIndex -gt 0 -and $item.country -ne $country.SelectedItem -and -not ($country.SelectedItem -in $euMembers -and $item.country -eq '欧盟')){continue}
    if($vehicle.SelectedIndex -gt 0 -and $vehicle.SelectedItem -notin @($item.vehicles)){continue}
    if($topic.SelectedIndex -gt 0 -and -not (Matches-Topic $item ([string]$topic.SelectedItem))){continue}
    $text=($item.code+' '+$item.title+' '+$item.country+' '+$item.topic+' '+$item.source).ToLowerInvariant()
    if($exactCodeMatch){if($item.code.ToLowerInvariant() -ne $query){continue}}
    elseif($query -and -not @($queryVariants|Where-Object {$text.Contains($_)}).Count){continue}
    $flag=if($item.recordType -eq '历史最终规则'){'历史规则 PDF'}elseif($item.kind -eq 'pdf'){'在线 PDF'}elseif($item.kind -eq 'preview'){'官方在线预览'}elseif($item.kind -eq 'catalog'){'目录题录'}else{'官方页面'}
    $index=$grid.Rows.Add($item.country,($item.vehicles -join '、'),$item.topic,$item.code,$item.title,$item.source,$flag)
    $grid.Rows[$index].Tag=$item
  }
  $available=@($items|Where-Object {$_.kind -ne 'preview' -and (Is-ReadableEntry $_)}).Count
  $previewCount=@($items|Where-Object {$_.kind -eq 'preview'}).Count
  $countBadge.Text="$available 条全文 · $previewCount 条预览"
  $warning=if($script:catalogErrors.Count){' · 部分云端分片加载失败，请刷新'}else{''}
  $status.Text="匹配 $($grid.Rows.Count) / 全文 $available 条 / 官方预览 $previewCount 条 · 双击阅读$warning"
  $emptyState.Visible=($grid.Rows.Count -eq 0)
  if($emptyState.Visible){$emptyState.BringToFront()}
}
function Selected-Item {if($grid.SelectedRows.Count -eq 0){return $null};return $grid.SelectedRows[0].Tag}
function Open-Url($url){[System.Diagnostics.Process]::Start([System.Diagnostics.ProcessStartInfo]@{FileName=$url;UseShellExecute=$true})|Out-Null}
function Get-EcfrText($url) {
  $response=Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 45 -Headers @{'User-Agent'='AutomotiveRegulationsDesktop';'Accept-Encoding'='gzip'}
  $response.RawContentStream.Position=0
  $buffer=New-Object IO.MemoryStream
  try{$response.RawContentStream.CopyTo($buffer);$xml=[Text.Encoding]::UTF8.GetString($buffer.ToArray())}
  finally{$buffer.Dispose()}
  $blocks='HEAD|P|ROW|TR|NOTE|SOURCE|AUTH|LawTitle|LawName|ArticleTitle|ArticleCaption|ParagraphNum|ParagraphSentence|ItemTitle|ItemSentence|ChapterTitle|SectionTitle|SupplementaryProvisionLabel'
  $xml=[Text.RegularExpressions.Regex]::Replace($xml,'<\s*('+ $blocks +')\b[^>]*>',"`r`n",[Text.RegularExpressions.RegexOptions]::IgnoreCase)
  $xml=[Text.RegularExpressions.Regex]::Replace($xml,'</\s*('+ $blocks +')\s*>',"`r`n",[Text.RegularExpressions.RegexOptions]::IgnoreCase)
  $xml=[Text.RegularExpressions.Regex]::Replace($xml,'<\s*(ENT|TD|TH)\b[^>]*>','  ',[Text.RegularExpressions.RegexOptions]::IgnoreCase)
  $xml=[Text.RegularExpressions.Regex]::Replace($xml,'<[^>]+>','')
  $xml=[System.Net.WebUtility]::HtmlDecode($xml)
  return [Text.RegularExpressions.Regex]::Replace($xml,'(\r?\n\s*){3,}',"`r`n`r`n").Trim()
}
function Ensure-ReaderSdk {
  if($script:readerSdkLoaded){return}
  $sdk=Join-Path $env:LOCALAPPDATA 'AutomotiveRegulations\reader-sdk-1.0.4370.26'
  $required=@('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll')
  if(@($required|Where-Object {-not (Test-Path -LiteralPath (Join-Path $sdk $_))}).Count -gt 0){
    [void](New-Item -ItemType Directory -Path $sdk -Force)
    $package=Join-Path $env:TEMP 'automotive-webview2-1.0.4370.26.nupkg'
    try {
      & curl.exe -L --fail --silent --show-error --max-time 120 -o $package 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4370.26/microsoft.web.webview2.1.0.4370.26.nupkg'
      if($LASTEXITCODE -ne 0){throw 'WebView2 组件下载失败。'}
      $expected='1C0DACAC84B70109B3FD42F90C53A0BA942ABC3A87590D7A4E0CCD86E4A06CF4'
      if((Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash -ne $expected){throw 'WebView2 组件校验失败。'}
      Add-Type -AssemblyName System.IO.Compression.FileSystem
      $zip=[IO.Compression.ZipFile]::OpenRead($package)
      try {
        $paths=@{
          'lib/net462/Microsoft.Web.WebView2.Core.dll'='Microsoft.Web.WebView2.Core.dll'
          'lib/net462/Microsoft.Web.WebView2.WinForms.dll'='Microsoft.Web.WebView2.WinForms.dll'
          'runtimes/win-x64/native/WebView2Loader.dll'='WebView2Loader.dll'
        }
        foreach($entry in $zip.Entries){
          if(-not $paths.ContainsKey($entry.FullName)){continue}
          $inputStream=$entry.Open();$outputStream=[IO.File]::Create((Join-Path $sdk $paths[$entry.FullName]))
          try{$inputStream.CopyTo($outputStream)}finally{$outputStream.Dispose();$inputStream.Dispose()}
        }
      } finally {$zip.Dispose()}
    } finally {Remove-Item -LiteralPath $package -ErrorAction SilentlyContinue}
  }
  foreach($name in $required){if(-not (Test-Path -LiteralPath (Join-Path $sdk $name))){throw "缺少阅读器组件：$name"}}
  Add-Type -Path (Join-Path $sdk 'Microsoft.Web.WebView2.Core.dll')
  Add-Type -Path (Join-Path $sdk 'Microsoft.Web.WebView2.WinForms.dll')
  [Microsoft.Web.WebView2.Core.CoreWebView2Environment]::SetLoaderDllFolderPath($sdk)
  $script:readerSdkLoaded=$true
}
function Show-Reader($item) {
  $reader=New-Object System.Windows.Forms.Form
  $reader.Text="$($item.code) · $($item.title)"
  $reader.Size=New-Object System.Drawing.Size(1100,780)
  $reader.MinimumSize=New-Object System.Drawing.Size(700,500)
  $reader.StartPosition='CenterParent'
  $reader.Font=New-Object System.Drawing.Font('Microsoft YaHei UI',10)
  $header=New-Object System.Windows.Forms.Label
  $label=if($item.kind -eq 'catalog'){'标准题录，非标准全文'}elseif($item.kind -eq 'preview'){'官方在线预览，全文开放情况以官方站点为准'}else{'在线原文'}
  $header.Text="$($item.code)  ·  $($item.source)  ·  $label"
  $header.Dock='Top';$header.Height=36;$header.Padding=New-Object System.Windows.Forms.Padding(12,7,0,0)
  $reader.Controls.Add($header)
  if($item.apiTextUrl){
    $viewer=New-Object System.Windows.Forms.RichTextBox
    $viewer.Dock='Fill';$viewer.ReadOnly=$true;$viewer.BorderStyle='None'
    $viewer.Font=New-Object System.Drawing.Font('Microsoft YaHei UI',11)
    $viewer.BackColor=[System.Drawing.Color]::White
    $viewer.Text='正在获取官方原文…'
    $reader.Controls.Add($viewer);$header.BringToFront()
    $reader.Add_Shown({
      try{$viewer.Text=Get-EcfrText $item.apiTextUrl}
      catch{$viewer.Text='官方原文暂时无法读取：'+$_.Exception.Message}
    })
  } else {
    try {Ensure-ReaderSdk}
    catch {[System.Windows.Forms.MessageBox]::Show('内嵌阅读器初始化失败：'+$_.Exception.Message,'阅读')|Out-Null;return}
    $readerTempPdf=$null
    $readerUrl=[string]$item.url
    if($item.source -match '澳大利亚联邦法规登记册.*PDF API'){
      $readerTempPdf=Join-Path $env:TEMP ('automotive-regulation-'+[Guid]::NewGuid().ToString('N')+'.pdf')
      try{
        $form.UseWaitCursor=$true
        Invoke-WebRequest -Uri $item.url -OutFile $readerTempPdf -TimeoutSec 90 -UseBasicParsing|Out-Null
        $file=[IO.File]::OpenRead($readerTempPdf)
        try{$signature=New-Object byte[] 5;[void]$file.Read($signature,0,5)}finally{$file.Dispose()}
        if([Text.Encoding]::ASCII.GetString($signature) -ne '%PDF-'){throw '官方接口未返回 PDF 文件'}
        $readerUrl=([Uri]$readerTempPdf).AbsoluteUri
      }catch{
        if(Test-Path -LiteralPath $readerTempPdf){Remove-Item -LiteralPath $readerTempPdf -Force}
        [System.Windows.Forms.MessageBox]::Show('官方 PDF 暂时无法读取：'+$_.Exception.Message,'阅读')|Out-Null
        return
      }finally{$form.UseWaitCursor=$false}
    }
    $viewer=New-Object Microsoft.Web.WebView2.WinForms.WebView2
    $viewer.Dock='Fill';$reader.Controls.Add($viewer);$header.BringToFront()
    if($item.attachments -and @($item.attachments).Count -gt 1){
      $attachmentPicker=New-Object System.Windows.Forms.ComboBox
      $attachmentPicker.Dock='Top';$attachmentPicker.Height=32
      $attachmentPicker.DropDownStyle='DropDownList'
      $attachmentPicker.Tag=@($item.attachments)
      foreach($attachmentUrl in @($item.attachments)){
        [void]$attachmentPicker.Items.Add(('附件 · '+([Uri]$attachmentUrl).Segments[-1]))
      }
      $attachmentPicker.Add_SelectedIndexChanged({
        if($attachmentPicker.SelectedIndex -ge 0){
          $script:readerTarget=[string]$attachmentPicker.Tag[$attachmentPicker.SelectedIndex]
          if($script:readerView -and $script:readerView.CoreWebView2){$script:readerView.Source=[Uri]$script:readerTarget}
        }
      })
      $reader.Controls.Add($attachmentPicker);$attachmentPicker.BringToFront();$header.BringToFront()
      $attachmentPicker.SelectedIndex=0
    }
    $script:readerHeaderText=$header.Text
    $script:readerAutoPreview=($item.kind -eq 'preview' -and $readerUrl -match 'openstd\.samr\.gov\.cn/bzgk/std/newGbInfo')
    $viewer.Add_NavigationCompleted({
      param($sender,$eventArgs)
      if(-not $eventArgs.IsSuccess){$header.Text='官方页面暂时无法加载；可稍后重试或使用“官方链接”。';return}
      if($sender.Source.AbsolutePath -match '/404\.jsp$'){$header.Text='官方预览当前不可用；请在标准详情页核对开放状态。';return}
      $header.Text=$script:readerHeaderText
      if($script:readerAutoPreview -and $sender.Source.AbsoluteUri -match '/newGbInfo\?'){
        $script:readerAutoPreview=$false
        [void]$sender.CoreWebView2.ExecuteScriptAsync("document.querySelector('.ck_btn')?.click();")
      }
    })
    $script:readerView=$viewer;$script:readerForm=$reader;$script:readerTarget=$readerUrl
    $script:readerEnvironmentTask=$null;$script:readerInitTask=$null
    $reader.Add_Shown({
      $userData=Join-Path $env:LOCALAPPDATA 'AutomotiveRegulations\WebView2'
      $script:readerEnvironmentTask=[Microsoft.Web.WebView2.Core.CoreWebView2Environment]::CreateAsync($null,$userData,$null)
    })
    $timer=New-Object System.Windows.Forms.Timer;$timer.Interval=250
    $timer.Add_Tick({
      if($script:readerEnvironmentTask -and $script:readerEnvironmentTask.IsCompleted -and -not $script:readerInitTask){
        if($script:readerEnvironmentTask.IsFaulted){$timer.Stop();[System.Windows.Forms.MessageBox]::Show($script:readerEnvironmentTask.Exception.InnerException.Message,'内嵌阅读器')|Out-Null;$script:readerForm.Close();return}
        $script:readerInitTask=$script:readerView.EnsureCoreWebView2Async($script:readerEnvironmentTask.Result)
      }
      if($script:readerInitTask -and $script:readerInitTask.IsCompleted){
        $timer.Stop()
        if($script:readerInitTask.IsFaulted){[System.Windows.Forms.MessageBox]::Show($script:readerInitTask.Exception.InnerException.Message,'内嵌阅读器')|Out-Null;$script:readerForm.Close();return}
        $script:readerView.CoreWebView2.add_NewWindowRequested({
          param($sender,$eventArgs)
          $eventArgs.Handled=$true
          if($eventArgs.Uri){$sender.Navigate($eventArgs.Uri)}
        })
        $script:readerView.Source=[Uri]$script:readerTarget
      }
    })
    $timer.Start()
  }
  try{[void]$reader.ShowDialog($form)}finally{
    if($timer){$timer.Dispose()}
    $reader.Dispose()
    if($readerTempPdf -and (Test-Path -LiteralPath $readerTempPdf)){Remove-Item -LiteralPath $readerTempPdf -Force}
  }
}
function Save-Pdf($item) {
  if($item.apiTextUrl){
    $dialog=New-Object System.Windows.Forms.SaveFileDialog
    $dialog.Filter='文本文件 (*.txt)|*.txt';$dialog.FileName=(($item.code -replace '[\\/:*?"<>|]','_').Trim())+'.txt'
    if($dialog.ShowDialog($form) -ne [System.Windows.Forms.DialogResult]::OK){return}
    $form.UseWaitCursor=$true
    try{
      [IO.File]::WriteAllText($dialog.FileName,(Get-EcfrText $item.apiTextUrl),[Text.UTF8Encoding]::new($true))
      $status.Text='已导出：'+$dialog.FileName
    }catch{[System.Windows.Forms.MessageBox]::Show('导出失败：'+$_.Exception.Message,'下载/导出')|Out-Null}
    finally{$form.UseWaitCursor=$false}
    return
  }
  if($item.kind -ne 'pdf') {
    $message=if($item.kind -eq 'catalog'){'该条是公开目录题录，不包含标准全文。可在内置阅读窗查看目录页。'}else{'该条目没有直接 PDF 地址，请在内置阅读窗口使用官方提供的下载入口。'}
    [System.Windows.Forms.MessageBox]::Show($message,'下载/导出')|Out-Null
    Show-Reader $item
    return
  }
  $name=($item.code -replace '[\\/:*?"<>|]','_').Trim()
  if(-not $name){$name='法规文件'}
  $dialog=New-Object System.Windows.Forms.SaveFileDialog
  $dialog.Filter='PDF 文件 (*.pdf)|*.pdf';$dialog.FileName=$name+'.pdf';$dialog.OverwritePrompt=$true
  if($dialog.ShowDialog($form) -ne [System.Windows.Forms.DialogResult]::OK){return}
  $temp=$dialog.FileName+'.download'
  $form.UseWaitCursor=$true
  try {
    Invoke-WebRequest -Uri $item.url -OutFile $temp -TimeoutSec 90 -UseBasicParsing -Headers @{'User-Agent'='Mozilla/5.0'}
    $stream=[IO.File]::OpenRead($temp)
    try {
      $bytes=New-Object byte[] 5
      $count=$stream.Read($bytes,0,5)
      if($count -ne 5 -or [Text.Encoding]::ASCII.GetString($bytes) -ne '%PDF-'){throw '官方站点没有返回 PDF 文件。'}
    } finally {$stream.Dispose()}
    Move-Item -LiteralPath $temp -Destination $dialog.FileName -Force
    $status.Text='已下载：'+$dialog.FileName
  } catch {
    [System.Windows.Forms.MessageBox]::Show('下载失败：'+$_.Exception.Message,'下载 PDF')|Out-Null
  } finally {
    if(Test-Path -LiteralPath $temp){Remove-Item -LiteralPath $temp -Force}
    $form.UseWaitCursor=$false
  }
}
function Search-Official {
  $query=$search.Text.Trim()
  if($query.Length -lt 2){[System.Windows.Forms.MessageBox]::Show('请输入至少两个字符的法规编号或关键词。','在线检索')|Out-Null;return}
  if($country.SelectedIndex -eq 0){[System.Windows.Forms.MessageBox]::Show('请先选择国家或地区，再搜索官方法规库。','在线检索')|Out-Null;return}
  $matches=@($sources|Where-Object { $_.country -eq $country.SelectedItem -or ($country.SelectedItem -in $euMembers -and $_.country -eq '欧盟') })
  if($matches.Count -eq 0){[System.Windows.Forms.MessageBox]::Show('这个国家尚未配置在线官方来源。','在线检索')|Out-Null;return}
  $grid.Rows.Clear();$found=0
  $seen=New-Object 'System.Collections.Generic.HashSet[string]'
  $form.UseWaitCursor=$true
  try {
    foreach($src in $matches){
      $uri='https://www.bing.com/search?format=rss&q='+[Uri]::EscapeDataString(('site:'+$src.domain+' '+$query))
      try { [xml]$xml=(Invoke-WebRequest -Uri $uri -TimeoutSec 12 -UseBasicParsing).Content }
      catch { continue }
      foreach($result in @($xml.rss.channel.item)){
        if(!$result.link){continue}
        try{$resultHost=([Uri]$result.link).Host.ToLowerInvariant()}catch{continue}
        if($resultHost -ne $src.domain -and -not $resultHost.EndsWith('.'+$src.domain)){continue}
        if(-not $seen.Add([string]$result.link)){continue}
        $entry=[pscustomobject]@{id='search';country=$src.country;vehicles=@();topic='待分类';code='在线结果';title=[string]$result.title;source=$src.name;url=[string]$result.link;kind='page'}
        $index=$grid.Rows.Add($entry.country,'待核实',$entry.topic,$entry.code,$entry.title,$entry.source,'官方页面')
        $grid.Rows[$index].Tag=$entry;$found++
      }
    }
    $status.Text="官网索引结果：$found 条 · 搜索索引可能不完整，请打开后核对法规状态"
  } finally {$form.UseWaitCursor=$false}
}
function Update-TopicOptions {
  $previous=[string]$topic.SelectedItem
  $script:updatingTopicOptions=$true
  try{
    $topic.Items.Clear();[void]$topic.Items.Add('全部主题')
    $availableItems=@($items|Where-Object {
      (Is-ReadableEntry $_) -and
      ($country.SelectedIndex -eq 0 -or $_.country -eq $country.SelectedItem -or ($country.SelectedItem -in $euMembers -and $_.country -eq '欧盟')) -and
      ($vehicle.SelectedIndex -eq 0 -or $vehicle.SelectedItem -in @($_.vehicles))
    })
    if(@($availableItems|Where-Object {Matches-Topic $_ '排放与能耗'}).Count -gt 0){[void]$topic.Items.Add('排放与能耗')}
    @($availableItems|ForEach-Object topic|Where-Object {$_ -and $_ -ne '排放与能耗'}|Sort-Object -Unique)|ForEach-Object{[void]$topic.Items.Add($_)}
    $topic.SelectedIndex=if($previous -and $topic.Items.Contains($previous)){$topic.Items.IndexOf($previous)}else{0}
  }finally{$script:updatingTopicOptions=$false}
}
$search.Add_TextChanged({$searchTimer.Stop();$searchTimer.Start()});$country.Add_SelectedIndexChanged({$searchTimer.Stop();Update-TopicOptions;Refresh-Grid});$vehicle.Add_SelectedIndexChanged({$searchTimer.Stop();Update-TopicOptions;Refresh-Grid});$topic.Add_SelectedIndexChanged({if(-not $script:updatingTopicOptions){$searchTimer.Stop();Refresh-Grid}})
$search.Add_KeyDown({if($_.KeyCode -eq [System.Windows.Forms.Keys]::Enter){$searchTimer.Stop();Refresh-Grid;$_.SuppressKeyPress=$true}})
$grid.Add_CellDoubleClick({if($_.RowIndex -ge 0){$item=$grid.Rows[$_.RowIndex].Tag;if($item){Show-Reader $item}}})
$read.Add_Click({$item=Selected-Item;if($item){Show-Reader $item}})
$download.Add_Click({$item=Selected-Item;if($item){Save-Pdf $item}})
$source.Add_Click({$item=Selected-Item;if($item){Open-Url $item.url}})
$online.Add_Click({Search-Official})
$refreshTimer=New-Object System.Windows.Forms.Timer
$refreshTimer.Interval=750
$script:refreshJob=$null
function Start-CloudRefresh {
  if($script:refreshJob -and $script:refreshJob.State -eq 'Running'){return}
  if(-not ($config.catalogUrl -or $config.catalogUrls)){return}
  $openDir.Enabled=$false
  $status.Text='已载入内置目录 · 正在后台检查云端更新，阅读和搜索可正常使用'
  $catalogFunction=${function:Get-AllCatalog}.ToString()
  $convertFunction=${function:Convert-JsonEntries}.ToString()
  $script:refreshJob=Start-Job -ScriptBlock {
    param($catalogConfig,$catalogFunction,$convertFunction)
    $config=$catalogConfig
    Set-Item function:\Get-AllCatalog ([ScriptBlock]::Create($catalogFunction))
    Set-Item function:\Convert-JsonEntries ([ScriptBlock]::Create($convertFunction))
    $entries=@(Get-AllCatalog)
    [pscustomobject]@{Entries=$entries;Errors=@($script:catalogErrors)}
  } -ArgumentList $config,$catalogFunction,$convertFunction
  $refreshTimer.Start()
}
$refreshTimer.Add_Tick({
  if(-not $script:refreshJob -or $script:refreshJob.State -eq 'Running'){return}
  $refreshTimer.Stop();$openDir.Enabled=$true
  try{
    $payload=Receive-Job -Job $script:refreshJob -ErrorAction Stop
    if(-not $payload -or @($payload.Errors).Count -gt 0){
      $status.Text='云端更新暂时不完整，继续使用内置目录；可稍后点击刷新'
    }else{
      $script:items=@($payload.Entries)
      foreach($name in @($script:items|Where-Object {Is-ReadableEntry $_}|ForEach-Object country|Sort-Object -Unique)){if(-not $country.Items.Contains($name)){[void]$country.Items.Add($name)}}
      Update-TopicOptions
      Refresh-Grid
      $status.Text+=' · 云端已更新'
    }
  }catch{$status.Text='云端更新失败，继续使用内置目录；可稍后点击刷新'}
  finally{Remove-Job -Job $script:refreshJob -Force -ErrorAction SilentlyContinue;$script:refreshJob=$null}
})
$openDir.Add_Click({Start-CloudRefresh})
$form.Add_Shown({Start-CloudRefresh})
$form.Add_FormClosing({$refreshTimer.Stop();if($script:refreshJob){Stop-Job -Job $script:refreshJob -ErrorAction SilentlyContinue;Remove-Job -Job $script:refreshJob -Force -ErrorAction SilentlyContinue}})
Update-TopicOptions
Refresh-Grid
[void]$form.ShowDialog()

