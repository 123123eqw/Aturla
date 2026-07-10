$files = Get-ChildItem -Path 'public' -Recurse -File
$big = $files | Where-Object { $_.Length -gt 50000 }
$big | Sort-Object Length -Descending | ForEach-Object {
    $kb = [math]::Round($_.Length / 1024, 1)
    "{0,8} KB  {1}" -f $kb, $_.FullName.Replace((Resolve-Path .).Path + '\', '')
}
"---TOTAL---"
"Total files >50KB: $($big.Count)"
