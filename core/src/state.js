/** Connection lifecycle shared by desktop and Android. */

/** @typedef {"disconnected" | "connecting" | "connected" | "disconnecting" | "error"} State */

export const STATES = /** @type {const} */ (["disconnected", "connecting", "connected", "disconnecting", "error"]);

/** Events that can move the machine. */
export const EVENTS = /** @type {const} */ (["connect", "ready", "fail", "disconnect", "done", "reset", "cancel"]);

/** @type {Record<State, Partial<Record<(typeof EVENTS)[number], State>>>} */
const TRANSITIONS = {
  disconnected: { connect: "connecting" },
  connecting: { ready: "connected", fail: "error", cancel: "disconnected" },
  connected: { disconnect: "disconnecting", fail: "error" },
  disconnecting: { done: "disconnected", fail: "error" },
  error: { connect: "connecting", reset: "disconnected" },
};

/**
 * A small, dependency-free finite state machine with subscribers.
 * Invalid events are rejected instead of silently corrupting state.
 */
export class ConnectionMachine {
  /** @type {State} */
  #state = "disconnected";
  /** @type {Set<(state: State, detail: { event: string, previous: State, at: number }) => void>} */
  #listeners = new Set();

  /** @param {State} [initial] */
  constructor(initial = "disconnected") {
    if (!STATES.includes(initial)) throw new Error(`unknown state: ${initial}`);
    this.#state = initial;
  }

  /** @returns {State} */
  get state() {
    return this.#state;
  }

  /**
   * @param {string} event
   * @returns {boolean}
   */
  can(event) {
    return Boolean(TRANSITIONS[this.#state][event]);
  }

  /**
   * @param {string} event
   * @returns {{ changed: boolean, state: State, previous: State }}
   */
  send(event) {
    const previous = this.#state;
    const next = TRANSITIONS[previous][event];
    if (!next) {
      return { changed: false, state: previous, previous };
    }
    this.#state = next;
    const detail = { event, previous, at: Date.now() };
    for (const listener of this.#listeners) listener(next, detail);
    return { changed: true, state: next, previous };
  }

  /**
   * @param {(state: State, detail: { event: string, previous: State, at: number }) => void} listener
   * @returns {() => void} unsubscribe
   */
  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** @returns {{ state: State, isBusy: boolean, isUp: boolean }} */
  snapshot() {
    return {
      state: this.#state,
      isBusy: this.#state === "connecting" || this.#state === "disconnecting",
      isUp: this.#state === "connected",
    };
  }
}
