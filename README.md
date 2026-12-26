# Majo Atelier

Mayu's plugins and themes for [Sunbird](https://sunbird.tools), the client mod for Discord Phoenix.
They need Sunbird 0.8.6 or newer.

| Plugin | What it does | Kind | Works on |
|---|---|---|---|
| [Server Roles](server-roles) | Every role of a server, its permissions and members, and the roles with risky permissions | `.wasm` | 🖥️ PC · 📱 Phone |
| [Timezones](timezones) | Give someone a timezone: their local time shows next to their name | `.js` | 🖥️ PC · 📱 Phone |
| [Text Moods](text-moods) | Talk in a mood: UwU, Shy, Neko, Tsundere, Yandere or Mommy, in French or English | `.js` | 🖥️ PC · 📱 Phone |
| [Elaina Sky](elaina-sky) | For the Elaina themes: Ashen Wanderer's accent follows the sky, Skyward's message effects follow the server you're in | `.js` | 🖥️ PC |

On a phone, the right click menus don't exist: Server Roles and Timezones are in the menu you get
by holding a message instead.

## Preview

**Server Roles**

![Server Roles](server-roles/screenshots/roles.png)

**Timezones**

![Timezones](timezones/screenshots/result.png)

**Text Moods**

![Text Moods](text-moods/screenshots/examples.png)

**Elaina Sky**

![Elaina Sky](elaina-sky/screenshots/settings.png)

## Install

**As a plugin repository (recommended, updates itself):** in **Sunbird > Plugins**, open
**Plugin Repositories**, press **Add repository** and type `ImMayunnaise/majo-atelier`. Every
plugin here then shows in the catalog, ready to install, and updates itself when a new release
comes out.

**From a file:** download the plugin's `.wasm` or `.js` from [Releases](../../releases), then in
Discord open **Sunbird > Plugins**, press **+ File** and pick it.

**From a link** (`.js` plugins): press **+ URL** and paste the plugin's raw link, for example
`https://raw.githubusercontent.com/ImMayunnaise/majo-atelier/main/timezones/timezones.js`.

To update a plugin installed from a file or link, install the new one the same way: it replaces the old one.

Plugins installed from a file show as unverified: that's normal. The source of each one is in its
folder, so you can read exactly what it does.

## Themes

| Theme | Works on |
|---|---|
| [Elaina - Ashen Wanderer](themes/elaina-ashen-wanderer.theme.css): a sunset city that follows the time of day, shooting stars for new messages, mentions and DMs, stardust under the mouse | 🖥️ PC |
| [Elaina - Skyward](themes/elaina-skyward): Elaina on her broom above a snowy valley: wind in her hair and cape, falling snow, mist, gusts, birds, and light and weather that follow the time of day | 🖥️ PC |
| [Elaina - Skyward (phone)](themes/elaina-skyward-phone.theme.css): icy night blue, sky blue text and the pink of Elaina's ribbon | 📱 Phone |

### Before you start (PC themes)

Both PC themes draw an animated background with the **shader-background** plugin.

1. In **Sunbird > Plugins**, install **shader-background** from the catalog
   ([source](https://github.com/sunbird-tools/plugins)).
2. When Sunbird asks to **Allow native code** for it, click **Allow**. It runs a small program that
   draws the background.
3. Restart Discord.

> **No background?** shader-background asks again after each of its updates. Open its page in
> **Sunbird > Plugins**: if it says *the user hasn't allowed this library yet*, restart Discord
> (quit it from the tray too) and click **Allow native code** when asked. It may take a couple of
> restarts.

### Elaina - Ashen Wanderer

1. In **Sunbird > Themes**, click the **import from a link** button (the cloud with a +).
2. Paste this link:
   `https://raw.githubusercontent.com/ImMayunnaise/majo-atelier/main/themes/elaina-ashen-wanderer.theme.css`
3. Turn the theme on. Its settings (time of day, brightness, shooting stars, colors…) are under its ⚙️.

Its picture is inside the file, so this is all it needs. With **Auto-update themes** on, it updates
itself when a new version comes out. Optional: [Elaina Sky](elaina-sky) makes its accent follow the
sky (gold at sunset, violet at dusk, blue at night, pink at dawn).

Background art: "イレイナ" by RH (TouhouRH),
[pixiv.net/artworks/78104901](https://www.pixiv.net/artworks/78104901), all credit to them.

### Elaina - Skyward

1. In **Sunbird > Themes**, click the **import from a link** button (the cloud with a +).
2. Paste this link to the theme's ZIP (the theme and its three pictures):
   `https://github.com/ImMayunnaise/majo-atelier/releases/latest/download/elaina-skyward.zip`
3. Turn the theme on. Its settings are under its ⚙️: snow, mist, wind and gusts, birds, the
   frosted glass behind the chat and lists, the time of day, framing and colors.

Themes imported as a ZIP don't update themselves: import the link again for a new version.
Optional: with [Elaina Sky](elaina-sky), its message effects come only from the server you have
open (set the theme's **New messages** to *server*).

Wallpaper by [夜莺Night](https://steamcommunity.com/sharedfiles/filedetails/?id=3302695207)
(Wallpaper Engine), art by あずーる Azure, shared here with 夜莺Night's permission.

### Elaina - Skyward (phone)

Phones only take a theme's colors: no picture, no animation.

1. In **Sunbird > Themes** on your phone, import this link:
   `https://raw.githubusercontent.com/ImMayunnaise/majo-atelier/main/themes/elaina-skyward-phone.theme.css`
2. Turn it on. It updates itself when a new version comes out.

<p>
<img src="themes/screenshots/phone-chat.jpg" width="240" alt="A chat with the phone theme">
<img src="themes/screenshots/phone-channels.jpg" width="240" alt="The channel list with the phone theme">
<img src="themes/screenshots/phone-members.jpg" width="240" alt="The member list with the phone theme">
</p>

## Build

The `.js` plugins need no build. The `.wasm` ones need the Rust toolchain in
`rust-toolchain.toml`, binaryen's `wasm-opt`, and `plugin-pack` from the Sunbird commit pinned in
`Cargo.toml`:

```sh
cargo install --locked --git https://github.com/sunbird-tools/sunbird --rev 9db86e4db7684ae6e87b6b57312d87974348c622 plugin-pack
plugin-pack server-roles/ --out dist
```

Publishing a release on GitHub builds the `.wasm` plugins and attaches them, with the `.js` ones,
to it (see `.github/workflows/release.yml`).

## License

MIT
