# Voice and Video Signaling Server (Backend 3)

Backend server for WebRTC voice/video transmission using Socket.io and PeerJS.

## Features

- **Socket.io Signaling**: Real-time WebRTC signaling (offer/answer/ICE candidates)
- **PeerJS Server**: Built-in PeerJS server for peer connection brokering
- **Room Management**: Multi-room support with participant tracking
- **STUN/TURN Configuration**: Configurable ICE servers for NAT traversal
- **Meeting Validation**: Integration with Backend 1 for meeting validation
- **Media State Sync**: Audio/video mute state synchronization

## Architecture

\`\`\`
┌─────────────────────────────────────────────────────────────┐
│                    Voice Signaling Server                    │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │  Socket.io  │  │   PeerJS    │  │   Meeting Validator │  │
│  │  Signaling  │  │   Server    │  │   (Backend 1 API)   │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
│          │               │                    │              │
│          └───────────────┼────────────────────┘              │
│                          │                                   │
│                 ┌────────▼────────┐                         │
│                 │  Room Manager   │                         │
│                 └─────────────────┘                         │
└─────────────────────────────────────────────────────────────┘
\`\`\`

## Installation

\`\`\`bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit configuration
nano .env
\`\`\`

## Running

\`\`\`bash
# Development mode (with hot reload)
npm run dev

# Production build
npm run build
npm start
\`\`\`

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3003 | Server port |
| `CORS_ORIGINS` | localhost:5173,3000 | Allowed origins |
| `BACKEND_API_URL` | http://localhost:5000 | Backend 1 URL |
| `VALIDATE_MEETINGS` | true | Enable meeting validation |
| `MAX_PARTICIPANTS_PER_ROOM` | 10 | Max participants per room |
| `TURN_SERVER_URL` | - | Optional TURN server |
| `TURN_SERVER_USERNAME` | - | TURN username |
| `TURN_SERVER_CREDENTIAL` | - | TURN credential |

## API Endpoints

### HTTP

- `GET /health` - Health check
- `GET /ice-servers` - Get ICE server configuration
- `GET /stats` - Server statistics

### Socket.io Events

#### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `join-room` | `{ roomId, displayName }` | Join a room |
| `leave-room` | `{ roomId }` | Leave a room |
| `webrtc-offer` | `{ targetSocketId, offer }` | Send WebRTC offer |
| `webrtc-answer` | `{ targetSocketId, answer }` | Send WebRTC answer |
| `ice-candidate` | `{ targetSocketId, candidate }` | Send ICE candidate |
| `media-state-change` | `{ roomId, isAudioEnabled, isVideoEnabled }` | Update media state |

#### Server → Client

| Event | Payload | Description |
|-------|---------|-------------|
| `ice-servers` | `{ iceServers }` | ICE server config (on connect) |
| `room-participants` | `{ participants }` | Existing participants |
| `participant-joined` | `{ socketId, odiserId, displayName, ... }` | New participant |
| `participant-left` | `{ socketId, odiserId }` | Participant left |
| `media-state-changed` | `{ socketId, isAudioEnabled, isVideoEnabled }` | Media state update |
| `webrtc-offer` | `{ senderSocketId, offer }` | Incoming offer |
| `webrtc-answer` | `{ senderSocketId, answer }` | Incoming answer |
| `ice-candidate` | `{ senderSocketId, candidate }` | Incoming ICE candidate |
| `room-full` | `{ message, max }` | Room is full |
| `error` | `{ code, message }` | Error occurred |

## Frontend Configuration

\`\`\`env
VITE_SOCKET_URL=http://localhost:3003
VITE_PEER_HOST=localhost
VITE_PEER_PORT=3003
VITE_PEER_SECURE=false
\`\`\`

## License

MIT
