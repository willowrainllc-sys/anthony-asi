# HOUSE DOOR - WireGuard tunnel installer for the Lenovo
# Run ONCE as Administrator, from the folder that contains house-door.conf
# (house-door.conf is created by the coder from house-door.conf.template using
#  the WireGuard app, so the Lenovo's private key is generated on this machine
#  and never leaves it.)

$ErrorActionPreference = 'Stop'
$wg = 'C:\Program Files\WireGuard\wireguard.exe'
$conf = Join-Path $PSScriptRoot 'house-door.conf'

if (-not (Test-Path $wg)) {
    Write-Host 'WireGuard for Windows is not installed.'
    Write-Host 'Install it from https://www.wireguard.com/install/ then run this script again.'
    exit 1
}
if (-not (Test-Path $conf)) {
    Write-Host 'house-door.conf not found next to this script.'
    Write-Host 'Create it from house-door.conf.template first (WireGuard app -> Add empty tunnel, name it house-door),'
    Write-Host 'then SEND THE PUBLIC KEY shown in the app TO ANTHONY - Muse must seat it on the hub before the tunnel can connect.'
    exit 1
}

& $wg /installtunnelservice $conf
Start-Sleep -Seconds 3
Write-Host ''
Write-Host 'Tunnel service installed. Current WireGuard state:'
& $wg /dumpconfig 2>$null | Select-Object -First 5
Write-Host ''
Write-Host 'Now open the WireGuard app: the house-door tunnel should show a recent handshake'
Write-Host 'once Anthony confirms Muse seated this machine''s public key on the hub.'
Write-Host 'Muse verifies from the hub side and reports back. Nothing else to do here.'
