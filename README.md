# Up to Top

A static browser game. The repository root is the site root; `index.html` and
`UpToTop/` must be published together. No build step or account is required.

## Play on GitHub Pages

In repository settings, configure GitHub Pages to publish the root of the branch
containing the game. Open the resulting HTTPS Pages URL. To play locally, run
`python3 -m http.server 8000` in the repository root and open
`http://localhost:8000/`.

## Multiplayer (up to six players)

All players open the same game in a current WebRTC-capable browser and select
a character and Multiplayer. Tap the name row to edit your player name; use
Save, Cancel, or the X to close the editor. Your name appears in the lobby and
above your character during a multiplayer race. Then:

1. The host chooses **Create**, then shares the six-character room code shown
   in the lobby (or taps **Invite** to copy it).
2. Each friend chooses **Join**, enters that code and joins the lobby.
3. Everyone waits in the lobby until the host presses **Start**. Up to six
   players can join the same room; the host must stay connected.

The game uses the free public PeerJS Cloud service to introduce players, and
Google's public STUN service to discover network routes. PeerJS sees room IDs,
network addresses and connection metadata. Gameplay and opt-in voice use direct
WebRTC connections, not Supabase or an account. The room code is an invitation,
not a password: share it only with trusted players. If the signaling service is
unavailable, rooms cannot be created or joined. Without a TURN relay, some
restrictive networks cannot connect; try another network. Device clocks that
differ substantially can cause the countdown to start at different times.

## Gameplay and options

After choosing a character in Play, choose a solo mode. The original race is
still available. In **Lava Escape**, reach the top before the lava catches you.
The rising lava moves quickly; a warning appears and sounds when it gets close.
In **Coin Hunt**, collect 15 coins in 60 seconds; treasure chests count as three.
In **Survival**, keep climbing for 45 seconds: islands crack on contact, vanish,
and reappear after a short delay. Falling ends Lava Escape and Survival; Coin
Hunt respawns you. Pause and retry work in all solo modes. Tap a mode, or use
left/right arrows and Enter to choose it with a keyboard.


Collect coins within three seconds of one another: every third coin in a streak
awards two extra coins. A star picked up during a streak adds four seconds to
the combo timer. Falling and respawning ends the streak. This works in
solo and multiplayer, and affects your own coin rewards, not other players.

In Settings, tap the arrow beside the title for more options. **Screen Shake**
can be turned off, and **Left Hand** moves jump to the left and movement to the
right on touchscreens. These choices are saved on your device.

## Microphone and privacy

Microphone access requires HTTPS or localhost, a supported browser, and the
player's permission. Plain HTTP LAN addresses do not work. In solo mode the
optional mic is analysed locally for voice boost. In the multiplayer lobby or
race, press the mic button and grant permission to send voice to the other
player; press it again to mute. Leaving multiplayer stops the multiplayer mic.
Tap the page if browser audio needs unlocking. Check site permissions and input
settings if the mic is denied or unavailable. The other player can record what
they hear; only connect to people you trust.

## Checks

Run `node --test tests/*.test.js` with Node.js 18 or newer. Automated tests use
simulated peers; also test the complete exchange, gameplay, microphone, mute,
and disconnect using several real browser profiles or devices on the HTTPS site.
