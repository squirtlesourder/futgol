$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$data = Join-Path $root "data-room"
$files = @(
    "Entregables-Informe-Futgool.docx",
    "Manual-Usuario-Futgool.docx",
    "Documentacion-Tecnica-Futgool.docx",
    "Instalacion-Ejecucion-Futgool.docx",
    "Data-Room-Futgool.docx"
)

$word = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    foreach ($name in $files) {
        $path = Join-Path $data $name
        $doc = $null
        try {
            $doc = $word.Documents.Open($path, $false, $false)
            if ($doc.TablesOfContents.Count -ge 1) {
                $doc.TablesOfContents.Item(1).Update()
            }
            $doc.Repaginate()
            $doc.Save()
            Write-Host ("{0}: paginas={1} palabras={2} tablas={3}" -f $name, $doc.ComputeStatistics(2), $doc.ComputeStatistics(0), $doc.Tables.Count)
        }
        finally {
            if ($doc) {
                try { $doc.Close($false) } catch {}
                [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($doc)
            }
        }
    }
}
finally {
    if ($word) {
        try { $word.Quit() } catch {}
        [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($word)
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}
