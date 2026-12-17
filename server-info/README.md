# Server Info

Right click a server in your server list and pick **Server Info**.

![Server Info tab](screenshots/server-info.png)

![Roles & Permissions tab](screenshots/roles-permissions.png)

The page opens with the server's icon, name and member count.

**Server Info tab:** owner (with their avatar), creation date, the date you joined, members (and how
many are online), boosts and level, vanity link, verification level, locale,
NSFW level, channels, categories, roles, emojis and stickers, server ID,
description and features.

**Roles & Permissions tab:** pick any role to see each of its permissions,
granted or not, grouped like Discord's settings (General, Text, Voice).
Permissions a role gets from `@everyone` show on `@everyone` only.

**Copy** copies the server's details as text.

Dates are in UTC.

## What it accesses

- `gateway`: reads Phoenix's own cache (the server, its roles and channels,
  your member entry, the owner's name).
- Images: the server icon and the owner's avatar, from Discord's own CDN
  (`cdn.discordapp.com`).
- `discord_read`: two read-only requests to Discord, as you:
  `GET /guilds/{id}?with_counts=true` for member counts and boosts, and
  `GET /users/@me/guilds/{id}/member` when your member entry is not cached yet.

It sends nothing, writes nothing, and talks to no other site.

Needs Sunbird 0.7.1 or newer.
