$svcKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA"
$url = "https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/nokos-sync-catalog"

Write-Host "Triggering 5SIM catalog sync..." -ForegroundColor Cyan
Write-Host "(Data 7MB — estimasi 60-120 detik)" -ForegroundColor Gray

try {
    $r = Invoke-WebRequest `
        -Uri $url `
        -Method POST `
        -Headers @{ "Authorization" = "Bearer $svcKey"; "Content-Type" = "application/json" } `
        -Body "{}" `
        -TimeoutSec 300 `
        -UseBasicParsing
    Write-Host "HTTP: $($r.StatusCode)" -ForegroundColor Green
    $j = $r.Content | ConvertFrom-Json
    Write-Host ""
    Write-Host "=== 5SIM SYNC RESULT ===" -ForegroundColor Green
    Write-Host "Success     : $($j.success)"
    Write-Host "Synced rows : $($j.synced)"
    Write-Host "Skipped     : $($j.skipped)"
    Write-Host "Cache clear : $($j.cache_invalidated)"
} catch {
    Write-Host "Error/Timeout: $($_.Exception.Message)" -ForegroundColor Yellow
    Write-Host "Function mungkin masih jalan, cek DB setelah 2 menit..." -ForegroundColor Gray
}
