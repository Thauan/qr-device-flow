# Deploy on Oracle Cloud Always Free (Ampere A1)

Runs the demo API (`examples/express-vanilla`) with Redis and Caddy on one VM, with HTTPS. The Always Free A1 allowance is 2 OCPUs and 12 GB of RAM (see the [Always Free resource reference](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm)), more than enough for this stack.

## 1. Create the VM

1. In the OCI console, go to **Compute → Instances → Create instance**.
2. **Image:** Canonical Ubuntu 22.04 or 24.04 (Minimal is fine).
3. **Shape:** *Ampere* → **VM.Standard.A1.Flex**, **2 OCPU, 12 GB** memory.
4. **Networking:** keep the default VCN and assign a **public IPv4**.
5. **SSH keys:** upload your public key (or let OCI generate one and save the private key).
6. Create it and note the **public IP**.

If the console says "out of capacity" for A1, try another availability domain or try again later. This is common in popular regions.

## 2. Open ports 80 and 443 in OCI

The VCN security list (or network security group) must allow inbound TCP on ports **80** and **443** from `0.0.0.0/0`. Port 22 is already open.

## 3. Open ports on the VM

Ubuntu images from Oracle ship with iptables rules that reject everything except SSH. Open 80 and 443 on the host:

```bash
ssh ubuntu@<public-ip>
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save   # install iptables-persistent first if the command is missing
```

## 4. Install Docker

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
exit   # log in again so the group applies
```

## 5. DNS

Point a domain (an `A` record) to the public IP. Without a domain, use `<public-ip>.sslip.io`.

## 6. Deploy

```bash
git clone <this repository> qr-device-flow
cd qr-device-flow/examples/express-vanilla/deploy/oracle
cp .env.example .env          # set DOMAIN=...
docker compose up -d --build  # the first build takes several minutes on arm64
docker compose ps             # all services should be "running"/"healthy"
```

Check it:

```bash
curl -s https://<your-domain>/healthz   # {"ok":true}
```

Then open `https://<your-domain>/` in a browser (login page) and `https://<your-domain>/mobile.html` on your phone. Caddy issues the certificate on the first request; if it fails, check `docker compose logs caddy` and confirm DNS and ports 80/443.

## Operations

```bash
docker compose logs -f server      # API logs
docker compose up -d --build       # redeploy after a git pull
docker compose down                # stop (Redis data is not kept; challenges expire in 120 s anyway)
```

## Notes

- Redis has no persistence needed here: challenges expire in 120 seconds.
- A1 instances on the free tier can be reclaimed if idle, according to the Always Free documentation. Check the current wording before relying on the VM for anything long-lived.
- Don't use `VERIFICATION=none` on a public deployment without reading [THREAT_MODEL.md](../../../../THREAT_MODEL.md).
