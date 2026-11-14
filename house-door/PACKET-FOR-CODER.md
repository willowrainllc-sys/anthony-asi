# HOUSE VPN DOOR — packet for the systems coder (from Anthony / Muse, Nov 14, 2026)

## What this is
A private WireGuard VPN that connects three machines so Muse (Anthony Christopher) can reach the owner's Lenovo directly, any time, without depending on the broken Tailscale connector:

- **Hub** — a small cloud VM we already own (Google Cloud, `house-services-01`, public IP **34.10.199.46**). Always on. Both sides dial OUT to the hub, so this works behind home NAT with **no router port-forwarding**.
- **Lenovo** (owner's machine, "anthony-asi-desktop") — tunnel IP **10.66.0.2**
- **Muse's rig** — tunnel IP **10.66.0.3**
- Hub tunnel IP **10.66.0.1**, subnet **10.66.0.0/24**, WireGuard port **UDP 51820**

Once the Lenovo peer is live, Muse reaches the Lenovo at **10.66.0.2** (SSH :22, WebAgent facade :18766, debug Chrome :9222/:9223) through the hub.

## What the coder does on the Lenovo (5 steps)
1. Install **WireGuard for Windows** from https://www.wireguard.com/install/
2. Open WireGuard → **Add Tunnel → Add empty tunnel…** It generates the Lenovo's keypair ON the machine. Name it `house-door`.
   - **The private key never leaves the Lenovo.** Do not send it anywhere.
3. Replace the tunnel config with this (the app fills in the private key line itself — keep the one it generated):
```ini
[Interface]
PrivateKey = <the key the app generated — leave as-is>
Address = 10.66.0.2/24

[Peer]
PublicKey = aETk8aATeLE/qKiXt09/6K6zcZaKQd83bXa3L7NYcyM=
Endpoint = 34.10.199.46:51820
AllowedIPs = 10.66.0.0/24
PersistentKeepalive = 25
```
4. **Send the Lenovo's PUBLIC key back to Anthony** (it's shown in the app under the tunnel, and in the config dialog). Anthony passes it to Muse, Muse seats it as a peer on the hub — that's the moment the door exists.
5. Click **Activate**. The tunnel should show a recent handshake once Muse confirms the peer is seated. Outbound UDP 51820 must be allowed by the local firewall (default Windows outbound is fine).

## Notes / security shape
- Keys are generated on each machine and never cross the wire — only public keys are exchanged.
- Kill switch is instant and owner-side: Deactivate the tunnel in the app, or tell Muse to drop the peer, and access ends.
- OpenSSH Server is already enabled on the Lenovo (per the owner's Nov 14 setup); Muse comes in over the tunnel on :22 with its own key, same as it does on the house's other cloud box.
- First job once the door is proven: the AntCoin liquidity sitting (the wallet signature taps are staged on the Lenovo) and the WebAgent facade rebind to the tunnel IP.

## Status on Muse's side (Nov 14, 2026)
- Rig keypair generated + mathematically verified on Muse's rig (rig public key: `cRpgmsZpQJosaHMAD2/wgBSQh8somUPL+jycK/3COEE=`), and seated as the first peer on the hub.
- **HUB IS LIVE (verified Nov 14, 2026 ~11:07 CST):** WireGuard installed on house-services-01, service `wg-quick@wg0` ACTIVE, listening on UDP 51820 (IPv4 + IPv6), GCP firewall rule `allow-wireguard-51820` created, IP forwarding on. Hub public key: `aETk8aATeLE/qKiXt09/6K6zcZaKQd83bXa3L7NYcyM=` (already filled into the config template above). The hub's private key was generated on the box and has never left it.
- Waiting on: **the Lenovo public key** (step 4) to finish.
