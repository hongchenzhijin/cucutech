# Exports every slide of a deck as a 1920x1080 PNG, using PowerPoint itself.
#   powershell -File export-slides.ps1 <deck.pptx> <out folder> [name1,name2,...]
# Without names the files are slide-1.png, slide-2.png, ...
param([string]$Deck, [string]$OutDir, [string]$Names = "")

$ErrorActionPreference = "Stop"
$Deck = (Resolve-Path $Deck).Path
New-Item -ItemType Directory -Force $OutDir | Out-Null
$OutDir = (Resolve-Path $OutDir).Path
$list = if ($Names) { $Names.Split(",") } else { @() }

$ppt = New-Object -ComObject PowerPoint.Application
try {
  # ReadOnly, Untitled, WithWindow = false
  $pres = $ppt.Presentations.Open($Deck, -1, 0, 0)
  try {
    $i = 0
    foreach ($slide in $pres.Slides) {
      $name = if ($i -lt $list.Count) { $list[$i] } else { "slide-$($i + 1)" }
      $file = Join-Path $OutDir "$name.png"
      $slide.Export($file, "PNG", 1920, 1080)
      Write-Output "  $file"
      $i++
    }
  } finally { $pres.Close() }
} finally {
  if ($ppt.Presentations.Count -eq 0) { $ppt.Quit() }
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($ppt) | Out-Null
}
