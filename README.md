# Discord-Bot

Simple Discord ticket bot.

Quick start:

- Copy `.env.example` to `.env` and set `TOKEN` to your bot token.
- Install dependencies: `npm install`
- Run the bot: `npm start`

Notes:
- This project requires Node.js >= 18.
- Do not commit your real `.env` token to the repo.

PM2 (recommended for 24/7 on your server):

```bash
npm install -g pm2
pm2 start ecosystem.config.js --env production
pm2 save
pm2 startup
# run the command that `pm2 startup` prints (may require sudo)
```

Docker (containerized, restart policy):

```bash
docker build -t discord-bot .
docker run -d --restart unless-stopped --env-file .env discord-bot
# or use docker-compose
docker-compose up -d --build
```

Security:
- If your token was exposed, revoke it and create a new one immediately in the Discord Developer Portal.