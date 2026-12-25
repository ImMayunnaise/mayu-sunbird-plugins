# Timezones

Right click someone (in the member list, on a message, in a DM) and pick **Set timezone**. Their
local time then shows after their name in the member list, the DM list and above their messages:
`🕐 21:04`.

**On a phone:** hold one of their messages and pick **Set timezone**. Their time shows after the
time of their messages and on their profile.

<p>
<img src="screenshots/phone-result.jpg" width="420" alt="The time after a message on a phone"><br>
<img src="screenshots/phone-picker.jpg" width="260" alt="The timezone picker on a phone">
</p>

![Time after a name](screenshots/result.png)

![Timezone picker](screenshots/picker.png)

Settings: 12-hour clock, whether to show it in message headers too, and a list of everyone you
gave a timezone. Right click them again to change or remove it.

Daylight saving time is handled for Europe, North America, Australia and New Zealand.

## What it accesses

It only stores the timezones you pick, on your device. `gateway`: on a phone it reads who wrote a message from Discord's own cache, to show their time next to it. Nothing is sent anywhere.
Needs Sunbird 0.8.6 or newer, on PC or phone.
