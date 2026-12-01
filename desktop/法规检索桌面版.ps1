Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$configPath = Join-Path $root 'cloud-config.json'
$config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
function Get-CloudCatalog($url) {
  $separator = if ($url.Contains('?')) {'&'} else {'?'}
  $requestUrl = $url + $separator + 'v=' + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  $response = Invoke-RestMethod -Uri $requestUrl -TimeoutSec 20 -Headers @{'User-Agent'='AutomotiveRegulationsDesktop';'Cache-Control'='no-cache'}
  if ($response.content -and $response.encoding -eq 'base64') {
    $json = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String(($response.content -replace '\s','')))
    return @(ConvertFrom-Json -InputObject $json)
  }
  return @($response)
}
if ($config.catalogUrl) {
  try { $items = @(Get-CloudCatalog $config.catalogUrl) }
  catch { [System.Windows.Forms.MessageBox]::Show("云端目录连接失败：$($_.Exception.Message)",'连接失败')|Out-Null; exit 1 }
} else {
  $items = @(Get-Content -LiteralPath (Join-Path $root 'catalog.json') -Raw -Encoding UTF8 | ConvertFrom-Json)
}

$form = New-Object System.Windows.Forms.Form
$form.Text = '汽车行业法规检索 · 桌面版'
$form.Size = New-Object System.Drawing.Size(1120,720)
$form.MinimumSize = New-Object System.Drawing.Size(850,550)
$form.StartPosition = 'CenterScreen'
$form.Font = New-Object System.Drawing.Font('Microsoft YaHei UI',10)

$search = New-Object System.Windows.Forms.TextBox
$search.SetBounds(20,20,380,32)
$form.Controls.Add($search)
$country = New-Object System.Windows.Forms.ComboBox
$country.SetBounds(415,20,190,32);$country.DropDownStyle='DropDownList'
[void]$country.Items.Add('全部国家/地区')
@($items | ForEach-Object country | Sort-Object -Unique) | ForEach-Object {[void]$country.Items.Add($_)}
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

$grid = New-Object System.Windows.Forms.DataGridView
$grid.SetBounds(20,70,1060,485)
$grid.Anchor='Top,Bottom,Left,Right'
$grid.ReadOnly=$true;$grid.AllowUserToAddRows=$false;$grid.AllowUserToDeleteRows=$false
$grid.SelectionMode='FullRowSelect';$grid.MultiSelect=$false;$grid.AutoSizeColumnsMode='Fill'
@('国家/地区','车型','主题','编号','法规名称','来源','文件方式')|ForEach-Object{[void]$grid.Columns.Add($_,$_)}
$grid.Columns[4].FillWeight=220
$form.Controls.Add($grid)

$status = New-Object System.Windows.Forms.Label
$status.SetBounds(20,575,1060,27);$status.Anchor='Bottom,Left,Right';$form.Controls.Add($status)
$read = New-Object System.Windows.Forms.Button
$read.Text='阅读';$read.SetBounds(20,615,110,35);$read.Anchor='Bottom,Left';$form.Controls.Add($read)
$download = New-Object System.Windows.Forms.Button
$download.Text='线上文件';$download.SetBounds(145,615,130,35);$download.Anchor='Bottom,Left';$form.Controls.Add($download)
$openDir = New-Object System.Windows.Forms.Button
$openDir.Text='刷新云端目录';$openDir.SetBounds(290,615,150,35);$openDir.Anchor='Bottom,Left';$form.Controls.Add($openDir)
$source = New-Object System.Windows.Forms.Button
$source.Text='官方来源';$source.SetBounds(455,615,120,35);$source.Anchor='Bottom,Left';$form.Controls.Add($source)

function Refresh-Grid {
  $grid.Rows.Clear()
  $query=$search.Text.Trim().ToLowerInvariant()
  foreach($item in $items){
    if($country.SelectedIndex -gt 0 -and $item.country -ne $country.SelectedItem){continue}
    if($vehicle.SelectedIndex -gt 0 -and $vehicle.SelectedItem -notin @($item.vehicles)){continue}
    if($topic.SelectedIndex -gt 0 -and $item.topic -ne $topic.SelectedItem){continue}
    $text=($item.code+' '+$item.title+' '+$item.country+' '+$item.topic+' '+$item.source).ToLowerInvariant()
    if($query -and -not $text.Contains($query)){continue}
    $flag=if($item.kind -eq 'pdf'){'在线 PDF'}else{'官方页面'}
    $index=$grid.Rows.Add($item.country,($item.vehicles -join '、'),$item.topic,$item.code,$item.title,$item.source,$flag)
    $grid.Rows[$index].Tag=$item
  }
  $status.Text="法规目录：$($grid.Rows.Count) 条匹配 · 文件在云端或官方站点，不占用本地空间"
}
function Selected-Item {if($grid.SelectedRows.Count -eq 0){return $null};return $grid.SelectedRows[0].Tag}
function Open-Url($url){[System.Diagnostics.Process]::Start([System.Diagnostics.ProcessStartInfo]@{FileName=$url;UseShellExecute=$true})|Out-Null}
$search.Add_TextChanged({Refresh-Grid});$country.Add_SelectedIndexChanged({Refresh-Grid});$vehicle.Add_SelectedIndexChanged({Refresh-Grid});$topic.Add_SelectedIndexChanged({Refresh-Grid})
$read.Add_Click({$item=Selected-Item;if($item){Open-Url $item.url}})
$download.Add_Click({$item=Selected-Item;if($item){Open-Url $item.url}})
$source.Add_Click({$item=Selected-Item;if($item){Open-Url $item.url}})
$openDir.Add_Click({if($config.catalogUrl){try{$script:items=@(Get-CloudCatalog $config.catalogUrl);Refresh-Grid}catch{[System.Windows.Forms.MessageBox]::Show($_.Exception.Message,'刷新失败')|Out-Null}}else{[System.Windows.Forms.MessageBox]::Show('尚未配置 GitHub 云端目录。','提示')|Out-Null}})
Refresh-Grid
[void]$form.ShowDialog()

