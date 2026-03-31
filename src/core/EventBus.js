export class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(eventName, callback) {
    const group = this.listeners.get(eventName) ?? new Set();
    group.add(callback);
    this.listeners.set(eventName, group);
    return () => this.off(eventName, callback);
  }

  off(eventName, callback) {
    const group = this.listeners.get(eventName);
    if (!group) return;
    group.delete(callback);
    if (group.size === 0) {
      this.listeners.delete(eventName);
    }
  }

  emit(eventName, payload) {
    const group = this.listeners.get(eventName);
    if (!group) return;
    for (const callback of group) {
      callback(payload);
    }
  }
}
