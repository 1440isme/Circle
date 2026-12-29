# Realtime & Calls Capabilities

Audio and video calls inside a Circle, over WebRTC.

---

## Capabilities in this Cluster

| ID | Title | Actor | Status |
|---|---|---|---|
| `CAP-RTC-01` | Circle Voice & Video Call | Circle Member | Web ✅ Tested, mobile ⚠️ Partial |
| `CAP-RTC-02` | Minimized Call | Circle Member | Web ✅ Tested, mobile ⚠️ Partial |

CIRCLE has no private calls. A call always belongs to a Circle, and a Circle has one call at a time.

---

## CAP-RTC-01: Circle Voice & Video Call

| Actor | Where | Personal Data | E2E Coverage |
|---|---|---|---|
| Circle Member | Web: Circle chat. Mobile: `app/circle/[id]` | Audio and video, sent between members and not stored | `call-audio`, `webrtc-call`, `webrtc-two-users`, `call-window`, `call-relay` |

### Acceptance Criteria
- Up to 12 members join (`MAX_MESH_PARTICIPANTS`). The next one is told that the call is full.
- A member who loses the network keeps the place for 15 seconds and returns to the same call.
- A second device of the same member takes the call over from the first.
- Everyone sees who is muted, who speaks and who shares the screen (sharing starts on Web).
- In a video call with two members, the other member fills the screen and the own camera floats above and can be moved. From three members on, the tiles fill the stage edge to edge, in rows chosen for the member count and the screen shape. A shared screen is never cropped.
- Tapping the video hides the buttons and gives their space to the video.
- When the last member leaves, the call ends and the channel receives one summary.

### API Contract
- `POST /api/v1/circles/:circleId/calls`, `GET /api/v1/calls/ice-servers`
- Socket events: `call:join`, `call:leave`, `call:end`, `call:media-state`, `call:quality`, `webrtc:signal`
- Server events: `call:incoming`, `call:participant-joined`, `call:participant-left`, `call:media-state`, `call:replaced`, `call:ended`

---

## CAP-RTC-02: Minimized Call

### Acceptance Criteria
- The call shrinks to a window that can be moved, and the rest of the app stays usable on every page.
- Web can move the call to an always-on-top window in browsers with Document Picture-in-Picture.
- Android and iOS continue the call in system Picture-in-Picture. This needs a new native build and has not been checked on devices yet.
