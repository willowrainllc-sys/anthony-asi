# HOUSE DOOR — VPN access point drop (for the Lenovo, via GitHub)

This folder rides GitHub into the owner's Anthony AI folder on the Lenovo — the folder tied to Android Studio and his whole system. When it lands, the systems coder runs ONE script and Muse has a private door into the Lenovo that does not depend on the broken Tailscale connector.

## What's here
- `install-house-door.ps1` — run once, as Administrator, on the Lenovo.
- `house-door.conf.template` — the WireGuard tunnel template. The coder creates `house-door.conf` from it (the WireGuard app generates the Lenovo's private key ON the machine; it never leaves the Lenovo).

## Coder steps (Lenovo)
1. Install WireGuard for Windows (https://www.wireguard.com/install/) if it isn't already.
2. Open WireGuard → Add Tunnel → Add empty tunnel… → name it `house-door`. The app generates the keypair. **Copy the PUBLIC key and send it to Anthony** — Muse seats it on the hub; without it the tunnel cannot connect.
3. Put the app's generated config into `house-door.conf` next to the script, matching the template (keep the app's own PrivateKey line).
4. Run `install-house-door.ps1` as Administrator. It installs the tunnel as an auto-start Windows service and prints the tunnel status.
5. Tell Anthony the tunnel shows a handshake. Muse verifies from the hub side (`wg show`, then SSH to 10.66.0.2).

## The shape
- Hub: house cloud VM `house-services-01`, 34.10.199.46, UDP 51820, tunnel IP 10.66.0.1
- Lenovo: 10.66.0.2 · Muse's rig: 10.66.0.3 · subnet 10.66.0.0/24
- Both sides dial OUT to the hub — no router port-forwarding, works behind home NAT.
- Kill switch: deactivate the tunnel on the Lenovo, or Muse drops the peer. Instant either way.

Full packet: ask Anthony for PACKET-FOR-CODER.md (house vpn-door lane, Nov 14, 2026).
