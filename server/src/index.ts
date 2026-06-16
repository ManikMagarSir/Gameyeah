import { WebSocketServer, WebSocket } from 'ws';
import { Room } from './room.js';

const PORT = parseInt(process.env.PORT || '3000', 10);
const wss = new WebSocketServer({ port: PORT });
const rooms = new Map<string, Room>();

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function send(ws: WebSocket, msg: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function findRoomBySocket(ws: WebSocket): Room | undefined {
  for (const r of rooms.values()) {
    if (r.getPlayer(0)?.ws === ws || r.getPlayer(1)?.ws === ws) {
      return r;
    }
  }
  return undefined;
}

wss.on('connection', (ws) => {
  console.log('client connected');

  ws.on('message', (raw) => {
    let msg: any;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (msg.type) {
      case 'create_room': {
        const code = generateCode();
        const room = new Room(code);
        rooms.set(code, room);
        const slot = room.addPlayer(ws);
        if (slot !== null) {
          send(ws, { type: 'room_created', code, slot });
          console.log(`room ${code} created, slot ${slot}`);
        }
        break;
      }
      case 'join_room': {
        const room = rooms.get(msg.code);
        if (!room) {
          send(ws, { type: 'error', reason: 'room_not_found' });
          return;
        }
        if (room.isFull()) {
          send(ws, { type: 'error', reason: 'room_full' });
          return;
        }
        const slot = room.addPlayer(ws);
        if (slot === null) {
          send(ws, { type: 'error', reason: 'room_full' });
          return;
        }
        send(ws, { type: 'room_joined', code: msg.code, slot });
        // Notify creator that opponent joined
        const other = room.getPlayer(slot === 0 ? 1 : 0);
        if (other) send(other.ws, { type: 'opponent_joined' });
        // If room is now full, joining player also transitions to ready
        if (room.isFull()) {
          send(ws, { type: 'opponent_joined' });
        }
        console.log(`player joined ${msg.code}, slot ${slot}`);
        break;
      }
      case 'leave_room': {
        const room = findRoomBySocket(ws);
        if (!room) return;
        const slot = room.getPlayer(0)?.ws === ws ? 0 : 1;
        room.removePlayer(slot);
        const opponentSlot = slot === 0 ? 1 : 0;
        const opponent = room.getPlayer(opponentSlot);
        if (opponent) {
          send(opponent.ws, { type: 'opponent_left' });
        }
        if (!room.getPlayer(0) && !room.getPlayer(1)) {
          rooms.delete(room.code);
        }
        send(ws, { type: 'left_room' });
        break;
      }
      case 'start_match': {
        const targetRoom = findRoomBySocket(ws);
        if (!targetRoom || targetRoom.isStarted()) return;
        const seed = Math.floor(Math.random() * 2 ** 31);
        targetRoom.setSeed(seed);
        targetRoom.setStarted();
        const p1 = targetRoom.getPlayer(0);
        const p2 = targetRoom.getPlayer(1);
        const payload = {
          type: 'match_start',
          seed,
          p1Char: msg.p1Char,
          p2Char: msg.p2Char,
          startFrame: 0,
        };
        if (p1) send(p1.ws, payload);
        if (p2) send(p2.ws, payload);
        break;
      }
      case 'input_frame': {
        const targetRoom = findRoomBySocket(ws);
        if (!targetRoom) return;
        const slot = targetRoom.getPlayer(0)?.ws === ws ? 0 : 1;
        targetRoom.recordInput(msg.frame, slot, msg.bits);
        const opponentSlot = slot === 0 ? 1 : 0;
        const opponent = targetRoom.getPlayer(opponentSlot);
        if (opponent) {
          send(opponent.ws, { type: 'remote_input', frame: msg.frame, bits: msg.bits, from: slot });
        }
        break;
      }
      case 'char_select_update': {
        const targetRoom = findRoomBySocket(ws);
        if (!targetRoom) return;
        const slot = targetRoom.getPlayer(0)?.ws === ws ? 0 : 1;
        const player = targetRoom.getPlayer(slot);
        if (player) {
          player.charName = msg.charName;
          player.confirmed = msg.confirmed || false;
        }
        const opponentSlot = slot === 0 ? 1 : 0;
        const opponent = targetRoom.getPlayer(opponentSlot);
        if (opponent) {
          send(opponent.ws, {
            type: 'char_select_update',
            slot,
            charName: msg.charName,
            confirmed: msg.confirmed || false,
          });
        }
        // Auto-start match when both players have confirmed
        const p0 = targetRoom.getPlayer(0);
        const p1 = targetRoom.getPlayer(1);
        if (p0?.confirmed && p1?.confirmed && !targetRoom.isStarted()) {
          const seed = Math.floor(Math.random() * 2 ** 31);
          targetRoom.setSeed(seed);
          targetRoom.setStarted();
          const payload = {
            type: 'match_start',
            seed,
            p1Char: p0.charName,
            p2Char: p1.charName,
            startFrame: 0,
          };
          send(p0.ws, payload);
          send(p1.ws, payload);
        }
        break;
      }
    }
  });

  ws.on('close', () => {
    console.log('client disconnected');
    for (const r of rooms.values()) {
      const p0 = r.getPlayer(0);
      const p1 = r.getPlayer(1);
      if (p0?.ws === ws || p1?.ws === ws) {
        const slot = p0?.ws === ws ? 0 : 1;
        r.removePlayer(slot);
        const opponentSlot = slot === 0 ? 1 : 0;
        const opponent = r.getPlayer(opponentSlot);
        if (opponent) {
          send(opponent.ws, { type: 'opponent_disconnected' });
          send(opponent.ws, { type: 'opponent_left' });
        }
        if (!r.getPlayer(0) && !r.getPlayer(1)) {
          rooms.delete(r.code);
        }
        break;
      }
    }
  });
});

console.log(`server listening on :${PORT}`);
