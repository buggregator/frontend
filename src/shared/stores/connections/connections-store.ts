import { defineStore } from "pinia";
import {ConnectionStatus} from "./types";

export const LOST_AFTER_MS = 3000;

let lostTimer: ReturnType<typeof setTimeout> | undefined;

export const useConnectionStore = defineStore("connectionStore", {
  state: () => ({
    wsConnectionStatus: ConnectionStatus.RECONNECTING,
    // False until the first connection: «Connecting», not «Reconnecting».
    wasConnected: false,
  }),
  getters: {
    isConnectedWS({ wsConnectionStatus }) {
      return wsConnectionStatus === ConnectionStatus.CONNECTED;
    },
    isLostWS({ wsConnectionStatus }) {
      return wsConnectionStatus === ConnectionStatus.DISCONNECTED;
    }
  },
  actions: {
    setStatus(newStatus: ConnectionStatus) {
      clearTimeout(lostTimer);
      lostTimer = undefined;
      this.wsConnectionStatus = newStatus;
      if (newStatus === ConnectionStatus.CONNECTED) this.wasConnected = true;
    },
    // Every failed retry says it again: the time runs from the first one.
    removeWSConnection() {
      if (lostTimer || this.isLostWS) return;
      this.setStatus(ConnectionStatus.RECONNECTING);
      lostTimer = setTimeout(() => this.setStatus(ConnectionStatus.DISCONNECTED), LOST_AFTER_MS);
    },
    // Called on every message.
    addWSConnection() {
      if (!this.isConnectedWS) this.setStatus(ConnectionStatus.CONNECTED);
    }
  },
});
