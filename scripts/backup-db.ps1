param(
  [string]$BackupDir = "C:\antrian\backups",
  [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$dumpFile = Join-Path $BackupDir "antrian-db-$timestamp.sql.gz"
$envBackup = Join-Path $BackupDir "antrian-env-$timestamp.bak"

Write-Host "[1/3] Dumping PostgreSQL database to $dumpFile ..."
$tempSql = Join-Path $BackupDir "antrian-db-$timestamp.sql"
docker compose exec -T postgres pg_dump -U antrian -d antrian --clean --if-exists > $tempSql
if ($LASTEXITCODE -ne 0) {
  throw "pg_dump failed with exit code $LASTEXITCODE"
}

# Compress SQL dump using .NET GZipStream
$inStream = [System.IO.File]::OpenRead($tempSql)
$outStream = [System.IO.File]::Create($dumpFile)
$gzip = New-Object System.IO.Compression.GZipStream($outStream, [System.IO.Compression.CompressionLevel]::Optimal)
$inStream.CopyTo($gzip)
$gzip.Close()
$outStream.Close()
$inStream.Close()
Remove-Item -Force $tempSql

Write-Host "[2/3] Backing up .env ..."
if (Test-Path "C:\antrian\.env") {
  Copy-Item "C:\antrian\.env" $envBackup -Force
}

Write-Host "[3/3] Pruning backups older than $RetentionDays days ..."
Get-ChildItem $BackupDir -File | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$RetentionDays) } | Remove-Item -Force

Write-Host "Backup completed: $dumpFile"
