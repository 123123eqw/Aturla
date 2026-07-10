# Jalankan SQL via Supabase Management API
# Tidak butuh direct DB connection — pakai HTTP REST

$PROJECT_REF = "cwuyvdujjyflquoksqww"
$SERVICE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3dXl2ZHVqanlmbHF1b2tzcXd3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDE5NDQ2NCwiZXhwIjoyMDg5NzcwNDY0fQ.t0b3zsnp2AmW_R8rMIZ5dj_t8E6qSnQrvmYuGGZUEfA"

# SQL yang akan dijalankan — satu per satu karena DROP INDEX CONCURRENTLY
# tidak bisa dalam transaksi
$queries = @(
    "DROP INDEX IF EXISTS idx_nokos_catalog_active_stock",
    "DROP INDEX IF EXISTS idx_nokos_catalog_product_active",
    "DROP INDEX IF EXISTS idx_nokosapi_catalog_active_stock",
    "DROP INDEX IF EXISTS idx_nokosapi_catalog_product_active"
)

# Catatan: pakai tanpa CONCURRENTLY karena Management API tidak support
# CONCURRENTLY (butuh transaksi-free session), tapi IF EXISTS tetap aman

$URL = "https://api.supabase.com/v1/projects/$PROJECT_REF/database/query"
$HEADERS = @{
    "Authorization" = "Bearer $SERVICE_KEY"
    "Content-Type"  = "application/json"
}

foreach ($sql in $queries) {
    Write-Host "Running: $sql" -ForegroundColor Cyan
    $body = @{ query = $sql } | ConvertTo-Json
    try {
        $r = Invoke-RestMethod -Method POST -Uri $URL -Headers $HEADERS -Body $body -TimeoutSec 30
        Write-Host "  OK" -ForegroundColor Green
    } catch {
        $msg = $_.Exception.Message
        Write-Host "  ERROR: $msg" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "Done. Indexes dropped (or already didn't exist)." -ForegroundColor Green
