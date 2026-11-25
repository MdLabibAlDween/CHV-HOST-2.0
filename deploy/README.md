# Deployment

The site runs on the CHV Host VPS at `144.79.249.250` behind nginx on port 443,
proxied to Next.js on `127.0.0.1:3000`.

- GitHub: `git@github.com:MdLabibAlDween/CHV-HOST-2.0.git` (private)
- App root: `/var/www/chvhost`
- Releases: `/var/www/chvhost/releases/<commit-sha>`
- Current release: `/var/www/chvhost/current` (symlink)
- **Environment (never in git):** `/etc/chvhost/web.env`
- Persistent data (never in git): `/var/www/chvhost/shared/data`
- Deploy script: `/root/deploy.sh` -> `/var/www/chvhost/deploy.sh`
- Log: `/var/log/chvhost/deploy.log`

## Auto-deploy

`/etc/cron.d/chvhost-deploy` runs the deploy script every 2 minutes:

```
*/2 * * * * root /var/www/chvhost/deploy.sh >> /var/log/chvhost/deploy.log 2>&1
```

Push to `main` on GitHub and the next cron run installs, builds and switches the
site automatically. Nothing needs to be run by hand.

The script:

1. `git fetch` and compares `origin/main` with the last deployed commit.
2. Skips everything when there is no new commit.
3. Creates a new release from `git archive` (no `.git` in the release).
4. Links the persistent `.env.local` and `data/` directories.
5. Runs `npm ci` and `npm run build`.
6. Switches `current`, restarts PM2 and checks `http://127.0.0.1:3000/api/ping`.
7. Rolls back to the previous release if the health check fails.
8. Keeps the last three releases and records `.last_deployed` / `.last_attempt`.

## Manual deploy

```bash
ssh root@144.79.249.250
/root/deploy.sh          # deploy if origin/main changed
/root/deploy.sh --force  # retry the same commit (e.g. after a transient failure)
tail -f /var/log/chvhost/deploy.log
```

## Environment

Edit `/etc/chvhost/web.env` (permissions `600`), then restart:

```bash
nano /etc/chvhost/web.env
pm2 restart chvhost --update-env
```

The deploy script never writes this file and git never contains it.

## Rollback

List releases and point `current` at the previous one:

```bash
ls -1dt /var/www/chvhost/releases/*
ln -sfn /var/www/chvhost/releases/<sha> /var/www/chvhost/current
pm2 delete chvhost
cd /var/www/chvhost/current && pm2 start npm --name chvhost -- start
pm2 save
```
