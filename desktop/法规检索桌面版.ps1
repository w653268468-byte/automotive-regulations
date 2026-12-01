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
if ($config.catalogUrl) {
  try { $items = @(Get-CloudCatalog $config.catalogUrl) }
  catch { [System.Windows.Forms.MessageBox]::Show("云端目录连接失败：$($_.Exception.Message)",'连接失败')|Out-Null; exit 1 }
} else {
  $items = @(Convert-JsonEntries (Get-Content -LiteralPath (Join-Path $root 'catalog.json') -Raw -Encoding UTF8))
}
try { $sources = @(Get-CloudCatalog $config.sourcesUrl) }
catch { $sources = @(Convert-JsonEntries (Get-Content -LiteralPath (Join-Path $root 'sources.json') -Raw -Encoding UTF8)) }

$form = New-Object System.Windows.Forms.Form
$form.Text = '汽车行业法规检索 · 桌面版'
$form.Size = New-Object System.Drawing.Size(1120,720)
$form.MinimumSize = New-Object System.Drawing.Size(850,550)
$form.StartPosition = 'CenterScreen'
$form.Font = New-Object System.Drawing.Font('Microsoft YaHei UI',10)
$form.BackColor = [System.Drawing.Color]::FromArgb(245,248,250)
$euMembers = @('奥地利','比利时','保加利亚','克罗地亚','塞浦路斯','捷克','丹麦','爱沙尼亚','芬兰','法国','德国','希腊','匈牙利','爱尔兰','意大利','拉脱维亚','立陶宛','卢森堡','马耳他','荷兰','波兰','葡萄牙','罗马尼亚','斯洛伐克','斯洛文尼亚','西班牙','瑞典')

$search = New-Object System.Windows.Forms.TextBox
$search.SetBounds(20,20,380,32)
$form.Controls.Add($search)
$tip = New-Object System.Windows.Forms.ToolTip
$tip.SetToolTip($search,'输入法规编号或名称；支持精确编号匹配')
$country = New-Object System.Windows.Forms.ComboBox
$country.SetBounds(415,20,190,32);$country.DropDownStyle='DropDownList'
[void]$country.Items.Add('全部国家/地区')
@((@($items | ForEach-Object country) + @($sources | ForEach-Object country) + $euMembers) | Sort-Object -Unique) | ForEach-Object {[void]$country.Items.Add($_)}
$country.SelectedIndex=0;$form.Controls.Add($country)
$vehicle = New-Object System.Windows.Forms.ComboBox
$vehicle.SetBounds(620,20,140,32);$vehicle.DropDownStyle='DropDownList'
@('全部车型','乘用车','商用车','摩托车')|ForEach-Object{[void]$vehicle.Items.Add($_)}
$vehicle.SelectedIndex=0;$form.Controls.Add($vehicle)
$topic = New-Object System.Windows.Forms.ComboBox
$topic.SetBounds(775,20,150,32);$topic.DropDownStyle='DropDownList'
[void]$topic.Items.Add('全部主题')
@($items | ForEach-Object topic | Sort-Object -Unique)|ForEach-Object{[void]$topic.Items.Add($_)}
$topic.SelectedIndex=0;$form.Controls.Add($topic)
$online = New-Object System.Windows.Forms.Button
$online.Text='搜索官方索引';$online.SetBounds(940,20,140,32);$form.Controls.Add($online)

$grid = New-Object System.Windows.Forms.DataGridView
$grid.SetBounds(20,70,1060,485)
$grid.Anchor='Top,Bottom,Left,Right'
$grid.ReadOnly=$true;$grid.AllowUserToAddRows=$false;$grid.AllowUserToDeleteRows=$false
$grid.SelectionMode='FullRowSelect';$grid.MultiSelect=$false;$grid.AutoSizeColumnsMode='Fill'
$grid.BackgroundColor=[System.Drawing.Color]::White
$grid.BorderStyle='FixedSingle';$grid.RowHeadersVisible=$false
$grid.RowTemplate.Height=30;$grid.ColumnHeadersHeight=36
$grid.EnableHeadersVisualStyles=$false
$grid.ColumnHeadersDefaultCellStyle.BackColor=[System.Drawing.Color]::FromArgb(19,77,82)
$grid.ColumnHeadersDefaultCellStyle.ForeColor=[System.Drawing.Color]::White
$grid.AlternatingRowsDefaultCellStyle.BackColor=[System.Drawing.Color]::FromArgb(241,247,247)
$grid.DefaultCellStyle.SelectionBackColor=[System.Drawing.Color]::FromArgb(26,105,111)
@('国家/地区','车型','主题','编号','法规名称','来源','文件方式')|ForEach-Object{[void]$grid.Columns.Add($_,$_)}
$grid.Columns[4].FillWeight=220
$form.Controls.Add($grid)

$status = New-Object System.Windows.Forms.Label
$status.SetBounds(20,575,1060,27);$status.Anchor='Bottom,Left,Right';$form.Controls.Add($status)
$read = New-Object System.Windows.Forms.Button
$read.Text='阅读';$read.SetBounds(20,615,110,35);$read.Anchor='Bottom,Left';$form.Controls.Add($read)
$download = New-Object System.Windows.Forms.Button
$download.Text='下载 PDF';$download.SetBounds(145,615,130,35);$download.Anchor='Bottom,Left';$form.Controls.Add($download)
$openDir = New-Object System.Windows.Forms.Button
$openDir.Text='刷新云端目录';$openDir.SetBounds(290,615,150,35);$openDir.Anchor='Bottom,Left';$form.Controls.Add($openDir)
$source = New-Object System.Windows.Forms.Button
$source.Text='原文备用';$source.SetBounds(455,615,120,35);$source.Anchor='Bottom,Left';$form.Controls.Add($source)
foreach($button in @($read,$download,$openDir,$source,$online)){
  $button.FlatStyle='Flat'
  $button.FlatAppearance.BorderSize=1
  $button.BackColor=[System.Drawing.Color]::White
  $button.ForeColor=[System.Drawing.Color]::FromArgb(19,77,82)
}
$read.BackColor=[System.Drawing.Color]::FromArgb(19,77,82)
$read.ForeColor=[System.Drawing.Color]::White
$searchTimer=New-Object System.Windows.Forms.Timer
$searchTimer.Interval=250
$searchTimer.Add_Tick({$searchTimer.Stop();Refresh-Grid})

function Refresh-Grid {
  $grid.Rows.Clear()
  $query=$search.Text.Trim().ToLowerInvariant()
  $exactCodeMatch=$false
  if($query){foreach($candidate in $items){if([string]$candidate.code -and $candidate.code.ToLowerInvariant() -eq $query){$exactCodeMatch=$true;break}}}
  foreach($item in $items){
    if($country.SelectedIndex -gt 0 -and $item.country -ne $country.SelectedItem -and -not ($country.SelectedItem -in $euMembers -and $item.country -eq '欧盟')){continue}
    if($vehicle.SelectedIndex -gt 0 -and $vehicle.SelectedItem -notin @($item.vehicles)){continue}
    if($topic.SelectedIndex -gt 0 -and $item.topic -ne $topic.SelectedItem){continue}
    $text=($item.code+' '+$item.title+' '+$item.country+' '+$item.topic+' '+$item.source).ToLowerInvariant()
    if($exactCodeMatch){if($item.code.ToLowerInvariant() -ne $query){continue}}
    elseif($query -and -not $text.Contains($query)){continue}
    $flag=if($item.kind -eq 'pdf'){'在线 PDF'}else{'官方页面'}
    $index=$grid.Rows.Add($item.country,($item.vehicles -join '、'),$item.topic,$item.code,$item.title,$item.source,$flag)
    $grid.Rows[$index].Tag=$item
  }
  $status.Text="匹配 $($grid.Rows.Count) / 目录 $($items.Count) 条 · 双击阅读 · 原文位于官方站点"
}
function Selected-Item {if($grid.SelectedRows.Count -eq 0){return $null};return $grid.SelectedRows[0].Tag}
function Open-Url($url){[System.Diagnostics.Process]::Start([System.Diagnostics.ProcessStartInfo]@{FileName=$url;UseShellExecute=$true})|Out-Null}
function Save-Pdf($item) {
  if($item.kind -ne 'pdf') {
    [System.Windows.Forms.MessageBox]::Show('该条目是官方网页，请在网页中使用站点提供的下载入口。','下载 PDF')|Out-Null
    Open-Url $item.url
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
$search.Add_TextChanged({$searchTimer.Stop();$searchTimer.Start()});$country.Add_SelectedIndexChanged({$searchTimer.Stop();Refresh-Grid});$vehicle.Add_SelectedIndexChanged({$searchTimer.Stop();Refresh-Grid});$topic.Add_SelectedIndexChanged({$searchTimer.Stop();Refresh-Grid})
$search.Add_KeyDown({if($_.KeyCode -eq [System.Windows.Forms.Keys]::Enter){$searchTimer.Stop();Refresh-Grid;$_.SuppressKeyPress=$true}})
$grid.Add_CellDoubleClick({if($_.RowIndex -ge 0){$item=$grid.Rows[$_.RowIndex].Tag;if($item){Open-Url $item.url}}})
$read.Add_Click({$item=Selected-Item;if($item){Open-Url $item.url}})
$download.Add_Click({$item=Selected-Item;if($item){Save-Pdf $item}})
$source.Add_Click({$item=Selected-Item;if($item){if($item.apiTextUrl){Open-Url $item.apiTextUrl}else{Open-Url $item.url}}})
$online.Add_Click({Search-Official})
$openDir.Add_Click({if($config.catalogUrl){try{$script:items=@(Get-CloudCatalog $config.catalogUrl);$script:sources=@(Get-CloudCatalog $config.sourcesUrl);foreach($name in @((@($script:items|ForEach-Object country)+@($script:sources|ForEach-Object country))|Sort-Object -Unique)){if(-not $country.Items.Contains($name)){[void]$country.Items.Add($name)}};foreach($name in @($script:items|ForEach-Object topic|Sort-Object -Unique)){if(-not $topic.Items.Contains($name)){[void]$topic.Items.Add($name)}};Refresh-Grid}catch{[System.Windows.Forms.MessageBox]::Show($_.Exception.Message,'刷新失败')|Out-Null}}else{[System.Windows.Forms.MessageBox]::Show('尚未配置 GitHub 云端目录。','提示')|Out-Null}})
Refresh-Grid
[void]$form.ShowDialog()

