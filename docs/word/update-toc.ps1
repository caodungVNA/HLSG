# Fills the table of contents (and page fields) of a .docx with Word, then saves it in place, and optionally exports a PDF.
# usage: powershell -NoProfile -File docs/word/update-toc.ps1 <file.docx> [<file.pdf>]
param([string]$Docx, [string]$Pdf)
$w = New-Object -ComObject Word.Application
$w.Visible = $false
$w.DisplayAlerts = 0
try {
  $d = $w.Documents.Open((Resolve-Path $Docx).Path, $false, $false, $false)
  foreach ($t in $d.TablesOfContents) { $t.Update() }
  $d.Fields.Update() | Out-Null
  $d.Save()
  if ($Pdf) { $d.ExportAsFixedFormat($Pdf, 17) }
  "$Docx : $($d.ComputeStatistics(2)) pages"
  $d.Close($false)
} finally { $w.Quit() }
