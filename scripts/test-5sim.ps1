$fivesimKey = "eyJhbGciOiJSUzUxMiIsInR5cCI6IkpXVCJ9.eyJleHAiOjE4MDg2MzcwMjUsImlhdCI6MTc3NzEwMTAyNSwicmF5IjoiMDgyOGNiNjc3MWI4ZDUwMDFkZmM1MDM1MTYxNDYzMWMiLCJzdWIiOjQwMDM0NDV9.xWMASkGYsceIBcEC6xRQ1gn7_FipEzSPD0wgSXyB-TF0NSZjHonw6C-etjRrQ1aq3uWCcUApXS1IQVlHlMdqDT8PjQHRO28cY0kPd3sl40h0L1vPhgyWNeJPAZuuDyVTYbpCDajPgTIvFotpjh6XQIa4nXSqXqn-tqSRg_Dsjz0tohbUe6Vi42ivTHTHwa0_n4VSumrGlgBb2QBrKWQj8KgWFba0_0-zL2-o0mjCAiFFuC8TueZJE-suSPJMLYoPqmxGF-AIcYzUP0XaSW37ZQaLX0eClAir8tJnwXXFx2LPiVazzf-YVJIGubjFhQxMqcddAB3yzaOmt2dzd4LrLg"

Write-Host "Testing 5SIM /guest/prices..." -ForegroundColor Cyan

try {
    $r = Invoke-WebRequest "https://5sim.net/v1/guest/prices" `
        -Headers @{"Authorization"="Bearer $fivesimKey"; "Accept"="application/json"} `
        -UseBasicParsing -TimeoutSec 30
    Write-Host "HTTP: $($r.StatusCode)"
    Write-Host "Size: $($r.RawContentLength) bytes"
    $first300 = $r.Content.Substring(0, [Math]::Min(300, $r.Content.Length))
    Write-Host "Sample: $first300"
} catch {
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""
Write-Host "Testing /guest/prices?country=indonesia..." -ForegroundColor Cyan
try {
    $r2 = Invoke-WebRequest "https://5sim.net/v1/guest/prices?country=indonesia" `
        -Headers @{"Authorization"="Bearer $fivesimKey"; "Accept"="application/json"} `
        -UseBasicParsing -TimeoutSec 15
    Write-Host "HTTP: $($r2.StatusCode) | Size: $($r2.RawContentLength)"
    $j2 = $r2.Content | ConvertFrom-Json
    $countries = ($j2 | Get-Member -MemberType NoteProperty).Name
    Write-Host "Countries in response: $($countries.Count)"
    if ($countries.Count -gt 0) {
        $c = $countries[0]
        $prods = ($j2.$c | Get-Member -MemberType NoteProperty).Name
        Write-Host "Products for '$c': $($prods.Count)"
        $p = $prods[0]
        $ops = ($j2.$c.$p | Get-Member -MemberType NoteProperty).Name
        Write-Host "Product '$p' operators: $($ops -join ',')"
        Write-Host "Sample: $($j2.$c.$p.$ops[0] | ConvertTo-Json -Compress)"
    }
} catch {
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
}
