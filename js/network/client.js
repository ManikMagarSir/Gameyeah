export class GameClient {
  constructor(url) {
    this.url = url;
    this.ws = null;
    this.handlers = new Map();
    this.reconnectAttempts = 0;
  }

  connect() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = this.url || `${protocol}//${location.host}/ws`;
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      console.log('ws connected');
      this.reconnectAttempts = 0;
    };

    this.ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      const type = msg && msg.type;
      if (type) {
        const fns = this.handlers.get(type) || [];
        for (const fn of fns) fn(msg);
      }
    };

    this.ws.onclose = () => {
      console.log('ws closed, retrying...');
      this.reconnectAttempts++;
      if (this.reconnectAttempts < 5) {
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 10000);
        setTimeout(() => this.connect(), delay);
      }
    };
  }

  on(type, fn) {
    const arr = this.handlers.get(type) || [];
    arr.push(fn);
    this.handlers.set(type, arr);
  }

  off(type, fn) {
    if (!fn) {
      this.handlers.set(type, []);
      return;
    }
    const arr = this.handlers.get(type);
    if (arr) {
      this.handlers.set(type, arr.filter(f => f !== fn));
    }
  }

  send(msg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  close() {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
  }
}
