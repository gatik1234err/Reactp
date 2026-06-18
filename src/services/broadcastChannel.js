const CHANNEL_NAME = 'multi_screen_sync';
const LS_PREFIX = 'multi_screen_sync:';

class BroadcastChannelService {
  constructor() {
    this.channel = null;
    this.listeners = new Map();
    this.supportsBroadcastChannel = 'BroadcastChannel' in window;
    this.listenerId = 0;

    if (this.supportsBroadcastChannel) {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event) => {
        this._notifyListeners(event.data);
      };
    } else {
      window.addEventListener('storage', (event) => {
        if (event.key && event.key.startsWith(LS_PREFIX)) {
          try {
            const data = JSON.parse(event.newValue);
            this._notifyListeners(data);
          } catch {
            /* ignore malformed localStorage entries */
          }
        }
      });
    }
  }

  subscribe(callback) {
    const id = ++this.listenerId;
    this.listeners.set(id, callback);
    return () => this.listeners.delete(id);
  }

  _notifyListeners(data) {
    this.listeners.forEach((cb) => cb(data));
  }

  postMessage(data) {
    if (this.supportsBroadcastChannel && this.channel) {
      this.channel.postMessage(data);
    } else {
      localStorage.setItem(
        LS_PREFIX + Date.now() + '_' + Math.random(),
        JSON.stringify(data)
      );
    }
  }

  destroy() {
    if (this.channel) {
      this.channel.close();
    }
  }
}

export default BroadcastChannelService;
