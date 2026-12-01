# The Yumi Anomaly 2200

EX STUDIO opening screen and mobile-first first scene with a right-side dialogue panel.

Static, buildless HTML, CSS and JavaScript in `dist/`. The Start Game button opens the room immediately. The right panel supports native text scrolling, opening Yumi's thoughts, and a reversible full-field video viewing mode. On narrow portrait screens the panel stacks under the image for readable text. The room plays the supplied original 48.669-second video with embedded audio.

Credits: Yevhen Khavrenko and Oleksandr Nechai.

The site stores the logo, snow frame and room poster as lossless WebP. Five original synthesized effects are stored as WAV cues. A button-triggered cue starts with a distinct click, and automatic scene changes use the transition sound alone. A new cue replaces the previous cue, and the in-game sound toggle also mutes the effects.

The opening loops the supplied `заставка.MP3` at its original level. It tries to play on load; if browser policy blocks it, a tap on the opening or its sound button enables it. Start Game stops the opening music and opens the room. No room image is used on the title screen.

The title underlay is a deeper dark teal (#101f24), matched to the latest supplied background reference, with a muted gold game title. A sparse decorative snow layer drifts behind the text: 14 slightly larger translucent flakes on wide screens and 7 on narrow screens, with varied paths and speeds plus a separate orbit animation for slow swirling. The rounded title frame has a thin generated powder-snow edge, composited independently from the content. It ignores pointer input, pauses with the hidden title, and is hidden for reduced-motion preferences.

The room uses two inline video players for a 1.2-second runtime dissolve and equal-power audio crossfade at the loop boundary. Source streams remain unchanged (1,168 video packets and 2,097 audio packets match their source SHA-256 payload hashes). Thoughts and the rain-view toggle preserve playback position; returning to the title pauses both players. The sound control mutes scene audio and UI effects. See ROOM_SOURCE.json.

The supplied 22.012-second homecoming MP4 is copied byte-for-byte. The state-check branch returns to rain and its original choice. The switching-attention branch leads to the homecoming movie and then Y03. The trip flag resets for a new playthrough. See TRIP_SOURCE.json.

After the trip, following the cold and choosing to listen to Yumi’s body opens the second ending. The MP4 preserves all original video packets and mixes the scene sound with the supplied score. At the end of the picture (14.333 s), the victory screen appears while the same media element continues playing the score to 28.943 s.

Choosing to calm down opens the first ending, which plays the original MP4 and then loops its soundtrack on the defeat card. The card’s action starts a fresh playthrough in the room. Considering Yumi’s situation from the outside opens the third ending. Its original video and audio packets are preserved in fMP4 HLS, and the result card uses the room soundtrack. The card’s first action reveals the joke and its next action returns to the title.
