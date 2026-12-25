# Mayu's Sunbird plugins

Plugins for [Sunbird](https://sunbird.tools), the client mod for Discord Phoenix.
They need Sunbird 0.8.6 or newer.

| Plugin | What it does | Kind |
|---|---|---|
| [Server Roles](server-roles) | Right click a server: every role, its permissions and members, and the roles with risky permissions | `.wasm` |
| [Timezones](timezones) | Right click someone > Set timezone: their local time shows after their name | `.js` |
| [Text Moods](text-moods) | Talk in a mood: UwU, Shy, Neko, Tsundere, Yandere or Mommy, in French or English | `.js` |
| [Elaina Sky](elaina-sky) | The Elaina - Ashen Wanderer theme's accent follows the sky: gold at sunset, blue at night | `.js` |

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
`https://raw.githubusercontent.com/ImMayunnaise/mayu-sunbird-plugins/main/timezones/timezones.js`.

To update, install the new file the same way: it replaces the old one.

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
