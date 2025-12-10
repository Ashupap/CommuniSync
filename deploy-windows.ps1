# WorkHub Communication & HRMS Platform - Windows Deployment Script
# Run this script as Administrator in PowerShell

param(
    [string]$AppDirectory = "C:\WorkHub",
    [string]$DatabaseName = "workhub_db",
    [string]$DatabaseUser = "workhub_user",
    [string]$DatabasePassword = "Passw0rd_2025",
    [string]$SessionSecret = "Password",
    [int]$Port = 5000
)

Write-Host "=== WorkHub Platform Windows Deployment Script ===" -ForegroundColor Green
Write-Host "This script will install and configure WorkHub on Windows Server/Desktop"
Write-Host ""

# Check if running as Administrator
if (-NOT ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole] "Administrator")) {
    Write-Error "This script must be run as Administrator. Please run PowerShell as Administrator and try again."
    exit 1
}

# Function to generate secure random string
function Generate-SecureString {
    param([int]$Length = 32)
    $chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*"
    $result = ""
    for ($i = 0; $i -lt $Length; $i++) {
        $result += $chars[(Get-Random -Maximum $chars.Length)]
    }
    return $result
}

# Generate secure secrets if not provided
if ([string]::IsNullOrEmpty($DatabasePassword)) {
    $DatabasePassword = Generate-SecureString -Length 16
    Write-Host "Generated database password: $DatabasePassword" -ForegroundColor Yellow
}

if ([string]::IsNullOrEmpty($SessionSecret)) {
    $SessionSecret = Generate-SecureString -Length 64
}

Write-Host "Starting deployment process..." -ForegroundColor Cyan

# Step 1: Install Chocolatey if not present
Write-Host "Step 1: Installing Chocolatey package manager..." -ForegroundColor Cyan
if (!(Get-Command choco -ErrorAction SilentlyContinue)) {
    Set-ExecutionPolicy Bypass -Scope Process -Force
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
    Invoke-Expression ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
    refreshenv
}

# Step 2: Install Node.js
Write-Host "Step 2: Installing Node.js..." -ForegroundColor Cyan
choco install nodejs -y
refreshenv

# Step 3: Install PostgreSQL
Write-Host "Step 3: Installing PostgreSQL..." -ForegroundColor Cyan
choco install postgresql -y --params '/Password:postgres'
refreshenv

# Wait for PostgreSQL to start
Write-Host "Waiting for PostgreSQL to start..." -ForegroundColor Yellow
Start-Sleep -Seconds 10

# Step 4: Install Git
Write-Host "Step 4: Installing Git..." -ForegroundColor Cyan
choco install git -y
refreshenv

# Step 5: Create application directory
Write-Host "Step 5: Creating application directory..." -ForegroundColor Cyan
if (!(Test-Path $AppDirectory)) {
    New-Item -ItemType Directory -Path $AppDirectory -Force
}
Set-Location $AppDirectory

# Step 6: Clone or copy application files (assuming files are already present)
Write-Host "Step 6: Setting up application files..." -ForegroundColor Cyan
Write-Host "Please ensure your WorkHub application files are in: $AppDirectory" -ForegroundColor Yellow

# Step 7: Install npm dependencies
Write-Host "Step 7: Installing Node.js dependencies..." -ForegroundColor Cyan
if (Test-Path "package.json") {
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to install npm dependencies"
        exit 1
    }
} else {
    Write-Error "package.json not found. Please ensure WorkHub application files are in $AppDirectory"
    exit 1
}

# Step 8: Setup PostgreSQL database
Write-Host "Step 8: Setting up PostgreSQL database..." -ForegroundColor Cyan
$env:PGPASSWORD = "postgres"

# Create database user
& "C:\Program Files\PostgreSQL\*\bin\psql.exe" -U postgres -c "CREATE USER $DatabaseUser WITH PASSWORD '$DatabasePassword';"

# Create database
& "C:\Program Files\PostgreSQL\*\bin\psql.exe" -U postgres -c "CREATE DATABASE $DatabaseName OWNER $DatabaseUser;"

# Grant privileges
& "C:\Program Files\PostgreSQL\*\bin\psql.exe" -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE $DatabaseName TO $DatabaseUser;"

# Step 9: Create environment configuration
Write-Host "Step 9: Creating environment configuration..." -ForegroundColor Cyan
$DatabaseUrl = "postgresql://${DatabaseUser}:${DatabasePassword}@localhost:5432/${DatabaseName}"

$envContent = @"
NODE_ENV=production
PORT=$Port
DATABASE_URL=$DatabaseUrl
PGUSER=$DatabaseUser
PGPASSWORD=$DatabasePassword
PGDATABASE=$DatabaseName
PGHOST=localhost
PGPORT=5432
SESSION_SECRET=$SessionSecret
"@

$envContent | Out-File -FilePath ".env" -Encoding UTF8
Write-Host "Environment file created: .env" -ForegroundColor Green

# Step 10: Push database schema
Write-Host "Step 10: Setting up database schema..." -ForegroundColor Cyan
npm run db:push -- --force
if ($LASTEXITCODE -ne 0) {
    Write-Warning "Database schema push failed. You may need to run 'npm run db:push -- --force' manually after deployment."
}

# Step 11: Build application
Write-Host "Step 11: Building application..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Warning "Build failed. The application may still work in development mode."
}

# Step 12: Install as Windows Service (optional)
Write-Host "Step 12: Setting up Windows Service..." -ForegroundColor Cyan
npm install -g node-windows
$serviceScript = @"
var Service = require('node-windows').Service;

var svc = new Service({
  name:'WorkHub Platform',
  description: 'WorkHub Communication & HRMS Platform',
  script: '$AppDirectory\\server\\index.js',
  nodeOptions: [
    '--harmony',
    '--max_old_space_size=4096'
  ],
  env: {
    name: "NODE_ENV",
    value: "production"
  }
});

svc.on('install',function(){
  svc.start();
});

svc.install();
"@

$serviceScript | Out-File -FilePath "install-service.js" -Encoding UTF8

# Step 13: Configure Windows Firewall
Write-Host "Step 13: Configuring Windows Firewall..." -ForegroundColor Cyan
New-NetFirewallRule -DisplayName "WorkHub Platform" -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow

# Step 14: Final instructions
Write-Host ""
Write-Host "=== Deployment Complete! ===" -ForegroundColor Green
Write-Host ""
Write-Host "Application Details:" -ForegroundColor Cyan
Write-Host "  - Directory: $AppDirectory"
Write-Host "  - Database: $DatabaseName"
Write-Host "  - Database User: $DatabaseUser"
Write-Host "  - Port: $Port"
Write-Host "  - URL: http://localhost:$Port"
Write-Host ""
Write-Host "To start the application:" -ForegroundColor Yellow
Write-Host "  1. Navigate to: $AppDirectory"
Write-Host "  2. Run: npm run dev (for development) or npm start (for production)"
Write-Host ""
Write-Host "To install as Windows Service:" -ForegroundColor Yellow
Write-Host "  1. Run: node install-service.js"
Write-Host ""
Write-Host "Environment variables have been saved to .env file" -ForegroundColor Green
Write-Host "Database password: $DatabasePassword" -ForegroundColor Yellow
Write-Host ""
Write-Host "Please save this information in a secure location!" -ForegroundColor Red