# ============================================================
# Trigger NOKOSAPI Sync — PowerShell compatible
# Usage: .\scripts\trigger-nokosapi-sync.ps1 -ServiceRoleKey "eyJ..."
# ============================================================

param(
    [Parameter(Mandatory=$true)]
    [string]$ServiceRoleKey
)

$SUPABASE_URL = "https://cwuyvdujjyflquoksqww.supabase.co"
$FUNCTION_URL = "$SUPABASE_URL/functions/v1/nokosapi-sync-catalog"

Write-Host "Triggering nokosapi-sync-catalog..." -ForegroundColor Cyan
Write-Host "URL: $FUNCTION_URL" -ForegroundColor Gray

try {
    $headers = @{
        "Authorization" = "Bearer $ServiceRoleKey"
        "Content-Type"  = "application/json"
    }

    $response = Invoke-RestMethod `
        -Uri $FUNCTION_URL `
        -Method POST `
        -Headers $headers `
        -Body "{}" `
        -ErrorAction Stop

    Write-Host ""
    Write-Host "SUCCESS!" -ForegroundColor Green
    Write-Host "Synced rows   : $($response.synced)" -ForegroundColor White
    Write-Host "Skipped rows  : $($response.skipped)" -ForegroundColor Gray
    Write-Host "Deactivated   : $($response.deactivated)" -ForegroundColor Gray
    Write-Host "Duration (ms) : $($response.duration_ms)" -ForegroundColor Gray
    Write-Host "Source        : $($response.source)" -ForegroundColor Gray
    Write-Host "Timestamp     : $($response.timestamp)" -ForegroundColor Gray

} catch {
    Write-Host ""
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.ErrorDetails.Message) {
        Write-Host "Detail: $($_.ErrorDetails.Message)" -ForegroundColor Red
    }
}
