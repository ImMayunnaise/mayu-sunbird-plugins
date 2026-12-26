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

**From a file:** download the plugin's `.wasm` or `.js` from [Releases](../../releases), then in
Discord open **Sunbird > Plugins**, press **+ File** and pick it.

**From a link** (`.js` plugins): press **+ URL** and paste the plugin's raw link, for example
`https://raw.githubusercontent.com/ImMayunnaise/majo-atelier/main/timezones/timezones.js`.

To update, install the new file the same way: it replaces the old one.

## Themes

| Theme | Works on |
|---|---|
| [Elaina - Ashen Wanderer](themes/elaina-ashen-wanderer.theme.css): a sunset city that follows the time of day, shooting stars for new messages, mentions and DMs, stardust under the mouse | 🖥️ PC |
| [Elaina - Skyward](themes/elaina-skyward): Elaina on her broom above a snowy valley, animated: wind in her hair and cape, falling snow, mist, gusts, birds, and light and weather that follow the time of day | 🖥️ PC |
| [Elaina - Skyward (phone)](themes/elaina-skyward-phone.theme.css): icy night blue, sky blue text and the pink of Elaina's ribbon | 📱 Phone |

**Elaina - Ashen Wanderer** needs the [shader-background](https://github.com/sunbird-tools/plugins) plugin
(allow its native code when Sunbird asks). In **Sunbird > Themes**, import its link (its picture is inside
the file, and it updates itself when a new version comes out):
`https://raw.githubusercontent.com/ImMayunnaise/majo-atelier/main/themes/elaina-ashen-wanderer.theme.css`
Background art: "イレイナ" by RH (TouhouRH), [pixiv.net/artworks/78104901](https://www.pixiv.net/artworks/78104901), all credit to them.
With [Elaina Sky](elaina-sky), its accent follows the sky.

**Elaina - Skyward (PC)** needs the [shader-background](https://github.com/sunbird-tools/plugins) plugin
(allow its native code when Sunbird asks). In **Sunbird > Themes**, import this ZIP from its link:
`https://github.com/ImMayunnaise/majo-atelier/releases/latest/download/elaina-skyward.zip`
Its settings (snow, mist, wind, frosted glass, colors…) are under the theme's ⚙️. The wallpaper is by
[夜莺Night](https://steamcommunity.com/sharedfiles/filedetails/?id=3302695207) on Wallpaper Engine, from
art by あずーる Azure, and is shared here with 夜莺Night's permission.
Pair it with [Elaina Sky](elaina-sky) to have message effects only for the server you have open.

Phones only take a theme's colors (no pictures or layout). To install the phone one, in **Sunbird > Themes**
import its raw link (it updates itself when a new version comes out):
`https://raw.githubusercontent.com/ImMayunnaise/majo-atelier/main/themes/elaina-skyward-phone.theme.css`

<p>
<img src="themes/screenshots/phone-chat.jpg" width="240" alt="A chat with the phone theme">
<img src="themes/screenshots/phone-channels.jpg" width="240" alt="The channel list with the phone theme">
<img src="themes/screenshots/phone-members.jpg" width="240" alt="The member list with the phone theme">
</p>

Plugins installed from a file show as unverified: that's normal. The source of each one is in its
folder, so you can read exactly what it does.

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
