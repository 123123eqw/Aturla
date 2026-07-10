$TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA"
$URL     = "https://cwuyvdujjyflquoksqww.supabase.co/functions/v1/sync-to-neon"
$HEADERS = @{ "Authorization" = "Bearer $TOKEN"; "Content-Type" = "application/json" }

function SyncBatch($table, $offset) {
    $body = '{"mode":"full","table":"' + $table + '","offset":' + $offset + '}'
    try {
        $r = Invoke-WebRequest -Method POST -Uri $URL -Headers $HEADERS -Body $body -TimeoutSec 58
        return ($r.Content | ConvertFrom-Json)
    } catch {
        Write-Host "  ERROR: $($_.Exception.Message)" -ForegroundColor Red
        return $null
    }
}

function SyncTable($table) {
    Write-Host ""
    Write-Host "=== Syncing $table ===" -ForegroundColor Cyan
    $offset = 0
    $totalSynced = 0
    do {
        Write-Host "  [batch] offset=$offset ..." -NoNewline
        $res = SyncBatch $table $offset
        if ($null -eq $res) {
            Write-Host " timeout/error, stopping" -ForegroundColor Yellow
            bTypereak
        }
        $totalSynced += $res.synced
        Write-Host " synced=$($res.synced) time=$($res.duration_ms)ms next=$($res.next_offset)"
        $offset = $res.next_offset
    } while ($null -ne $offset)
    Write-Host "  Total synced: $totalSynced rows" -ForegroundColor Green
}

SyncTable "categories"
SyncTable "products"
SyncTable "product_variants"

Write-Host ""
Write-Host "=== ALL DONE ===" -ForegroundColor Green
