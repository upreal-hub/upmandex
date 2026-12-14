# Cloud Upman V0.2

The site remains the authority for account ownership. Discord linking uses an existing Twitch session and its linked Person. Discord is not a site login provider. The bot requests only the public projection of the invoking Discord user's linked profile.

## Local test setup

Use an isolated PostgreSQL database with the existing site schema and a test Twitch account already linked to a Person. Confirm the local database target before applying `20261209120000_discord_account_link`. Never point this workflow at production.

In the existing Discord application, open **OAuth2 → Redirects** and add `http://localhost:3000/api/discord/link/callback` exactly. Substitute the local site origin in both places if it differs. Copy the application ID and its OAuth2 client secret. The requested scope is `identify`. Keep the existing bot installation and Gateway intent configuration.

Set these variables in the site's local environment file:

```dotenv
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
DISCORD_REDIRECT_URI=http://localhost:3000/api/discord/link/callback
CLOUD_UPMAN_API_SECRET=
```

Generate a new random shared secret of at least 32 characters. In Cloud Upman's local `.env`, add `UPMANDEX_API_ORIGIN=http://localhost:3000` and the same `CLOUD_UPMAN_API_SECRET`. Keep the bot token and the OAuth2 client secret in their respective projects.

1. Start the isolated site and Cloud Upman. Open `/profile/discord` while signed in with Twitch.
2. Select **Connect Discord** and authorize. The page should show **Discord connected**. The guild commands **/link** and **/profile** should reply privately.
3. Use a second test Twitch account to attempt to link the same Discord account. The site should refuse. Denying consent must leave the account unlinked.
4. Select **Disconnect Discord**, verify that **/link** reports no link, then connect again. The original Person, collection and cosmetics should be unchanged.

The callback uses a short-lived state recorded against the signed-in User and bound to the browser. Last-started authorization wins. The database enforces one Discord ID per User and guards the final update against replay or disconnect. Discord OAuth tokens are transient. For a private Person, the bot API returns association status without profile details.
