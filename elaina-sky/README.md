# Elaina Sky

For the **Elaina - Ashen Wanderer** theme, and any other Elaina theme you use (it follows the active one). Its background already follows the time of day; with
this plugin the theme's **Accent** (outlines, selected items, buttons, mentions) follows it too:

| Time | Accent |
|---|---|
| 05:00 to 07:00 | night blue to dawn pink |
| 07:00 to 09:30 | dawn pink to day blue |
| 09:30 to 16:30 | day blue |
| 16:30 to 18:30 | day blue to sunset gold |
| 18:30 to 20:00 | sunset gold to dusk violet |
| 20:00 to 22:00 | dusk violet to night blue |

If you fix the theme's **Time of day** setting to one moment, the accent matches it. Each color can
be changed in the plugin's settings, and **Put back the theme's violet** stops it. Turning the
plugin off puts the violet back too.

It checks every minute and only writes the theme's setting when the color changed.

![Elaina Sky settings](screenshots/settings.png)

## What it accesses

Only the theme's `accent` and `ping` settings, and with `gateway` the messages it sees go by (only to know which server they are in; nothing is stored). Needs Sunbird 0.8.6 or newer, desktop.

## With Elaina - Skyward

Skyward has its own light, so its accent isn't changed. Instead the plugin tells it when someone writes in the server you have open (at most once every 3 seconds), for the theme's "New messages: this server" setting. This needs the `gateway` permission.
