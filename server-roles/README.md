# Server Roles

Right click a server in your server list and pick **Server Roles**.

**On a phone:** hold any message in the server and pick **Server Roles**. It opens as a page: the
list of roles, and tap one to see its permissions and members (**← All roles** to go back).

<p>
<img src="screenshots/phone-roles.jpg" width="260" alt="The role list on a phone">
<img src="screenshots/phone-role.jpg" width="260" alt="One role's permissions on a phone">
</p>

![Roles tab](screenshots/roles.png)

![Risky permissions tab](screenshots/risky.png)

The window opens with the server's icon, its number of roles and admin roles.

**Roles tab:** every role on the left, with its color and how many loaded members have it. Pick
one to see:
- **Permissions**: each permission it grants or not, grouped like Discord's settings (General,
  Text, Voice). Permissions a role gets from `@everyone` show on `@everyone` only.
- **Members**: who has it, with their avatar. Click someone to open their profile.

**Risky permissions tab:** for Administrator, Manage Server, Manage Roles, Manage Channels,
Manage Webhooks, Ban, Kick, Timeout, Manage Messages, Manage Nicknames and Mention @everyone, the
roles that have it. Handy to check a server's setup.

**Copy** copies every role with its permissions as text.

Members come from what Phoenix has loaded: on big servers Discord only sends the members you've
seen (online list, messages, voice), so counts can be lower than the real ones.

## What it accesses

- `gateway`: reads Phoenix's own cache (the server, its roles, loaded members and their names).
- `discord_read`: one read-only request, `GET /guilds/{id}`, only when the roles are not cached.
- Images: avatars from Discord's own CDN (`cdn.discordapp.com`).

It sends nothing, writes nothing, and talks to no other site. Needs Sunbird 0.8.6 or newer.
