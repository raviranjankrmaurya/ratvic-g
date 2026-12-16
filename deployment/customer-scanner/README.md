# RATVIC customer-managed ClamAV scanner

This runs ClamAV on infrastructure controlled by RATVIC or the customer. It does not require a paid Render scanner service or a cloud VM. Cloudflare Tunnel carries the TCP connection; it does **not** host ClamAV.

## Requirements

- A Linux host or a Mac with Docker Desktop that can stay online while uploads are accepted.
- A Cloudflare account with an active domain zone and Cloudflare Zero Trust Access.
- A dedicated Cloudflare Tunnel and Access Service Token for the scanner.
- No inbound firewall port is required. Do not publish port 3310 to the host or Internet.

A laptop is suitable for development and controlled tests only. If it sleeps, disconnects, or shuts down, document uploads will fail closed. This is not a 24/7 production hosting substitute.

## 1. Create the Cloudflare TCP route

In Cloudflare Zero Trust:

1. Open **Networks → Connectors → Cloudflare Tunnels** and create a remotely managed tunnel named `ratvic-clamav-scanner`.
2. Add a published application route with hostname `clamav.ratvic.in` (or another hostname under a zone active in your Cloudflare account).
3. Set the service type to **TCP** and the origin to `tcp://clamav:3310`.
4. Create a **Self-hosted** Access application for that hostname.
5. Add a **Service Auth** policy that includes only the dedicated service token created for RATVIC. Do not add an Allow/Everyone policy.
6. Create a dedicated Access Service Token and keep its Client ID and Client Secret private.
7. Copy the tunnel token. Treat it as a secret.

Cloudflare's TCP published applications require a client-side `cloudflared access tcp` process. The Render backend runs that client and authenticates with the Service Token. The scanner host runs the Tunnel connector.

## 2. Start the scanner host

Create a local `.env` file in this directory (never commit it):

```dotenv
CLOUDFLARE_TUNNEL_TOKEN=replace-with-the-tunnel-token
```

Start the scanner:

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f clamav cloudflared
```

The ClamAV daemon is reachable only on the Compose private network. No `ports:` mapping is configured.

Check ClamAV readiness:

```bash
docker compose exec clamav sh -lc "printf 'zPING\\0' | nc -w 3 127.0.0.1 3310"
```

Expected response: `PONG`.

## 3. Configure the Render backend

On the Render `ratvic-backend` service, set these environment variables:

| Variable | Value |
| --- | --- |
| `RATVIC_CLAMAV_HOST` | `127.0.0.1` |
| `RATVIC_CLAMAV_PORT` | `3310` |
| `RATVIC_CLAMAV_TIMEOUT_MS` | `30000` |
| `RATVIC_CLAMAV_TUNNEL_HOSTNAME` | `clamav.ratvic.in` (your published TCP hostname) |
| `RATVIC_CLAMAV_ACCESS_CLIENT_ID` | Access Service Token Client ID |
| `RATVIC_CLAMAV_ACCESS_CLIENT_SECRET` | Access Service Token Client Secret |
| `RATVIC_MALWARE_SCAN_REQUIRED` | `true` |

Store the two Service Token values in Render's secret environment settings only. Never put them in GitHub, frontend variables, Docker Compose, or chat.

Redeploy the backend after adding the values. The backend starts `cloudflared access tcp` and connects its local `127.0.0.1:3310` socket to the protected Cloudflare TCP application.

## 4. Verify before production uploads

1. Confirm the Cloudflare Tunnel connector is healthy.
2. Confirm the Access policy is Service Auth only and the dedicated token is enabled.
3. Confirm backend logs say the Cloudflare Access TCP client started.
4. Upload a harmless PDF/PNG/JPEG test file and verify the document is accepted.
5. Run the EICAR test only in a non-production test environment and verify it is rejected. Never store EICAR in customer records.
6. Stop the scanner host temporarily and verify uploads return scanner-unavailable rather than being accepted.

## Availability and tenancy limitations

- The scanner host must remain powered on and connected. Cloudflare Tunnel cannot replace compute hosting.
- If the scanner host is offline, ClamAV signatures are unavailable, or the Access connection fails, RATVIC rejects uploads while `RATVIC_MALWARE_SCAN_REQUIRED=true`.
- This first deployment configures one scanner endpoint for the RATVIC backend. Per-organization scanner routing, tenant-specific credentials, scanner enrollment/revocation, and a durable asynchronous scan queue are not implemented by this TCP bridge. Do not represent it as per-tenant isolation.
- For a real 24/7 multi-tenant enterprise deployment, each customer should run an enrolled scanner agent or RATVIC should budget for managed compute. A personal laptop is not an appropriate production SLA host.
