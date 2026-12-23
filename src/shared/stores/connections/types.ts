export enum ConnectionStatus {
  CONNECTED = "connected",
  // Down for a moment, or not up yet: the client tries by itself.
  RECONNECTING = "reconnecting",
  // Down for longer than LOST_AFTER_MS.
  DISCONNECTED = "disconnected",
}
