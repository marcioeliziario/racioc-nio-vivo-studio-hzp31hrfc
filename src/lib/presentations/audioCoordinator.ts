export type AudioChannel = 'teacher' | 'projection'

export interface AudioCoordinatorState {
  activeChannel: AudioChannel | null
  playing: boolean
  sessionId: string
  currentTime: number
}

const CHANNEL_KEY = 'rv-audio-channel'
const EVENT_NAME = 'rv-audio-coordination'

/** Coordinates teacher/projection playback without persisting transient player state in RVDeck. */
export class AudioCoordinator {
  readonly sessionId = crypto.randomUUID()
  private listeners = new Set<(state: AudioCoordinatorState) => void>()
  private state: AudioCoordinatorState = { activeChannel: null, playing: false, sessionId: this.sessionId, currentTime: 0 }
  private broadcast: BroadcastChannel | null = null

  constructor() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.broadcast = new BroadcastChannel(CHANNEL_KEY)
      this.broadcast.addEventListener('message', event => {
        if (event.data?.type !== EVENT_NAME || event.data.sessionId === this.sessionId) return
        this.state = event.data.state
        this.emit()
      })
    }
  }

  subscribe(listener: (state: AudioCoordinatorState) => void) {
    this.listeners.add(listener)
    listener(this.state)
    return () => this.listeners.delete(listener)
  }

  claim(channel: AudioChannel) {
    this.state = { ...this.state, activeChannel: channel, playing: false }
    this.publish()
  }

  play(channel: AudioChannel, currentTime = this.state.currentTime) {
    this.state = { ...this.state, activeChannel: channel, playing: true, currentTime }
    this.publish()
  }

  pause(channel: AudioChannel, currentTime = this.state.currentTime) {
    if (this.state.activeChannel !== channel) return
    this.state = { ...this.state, playing: false, currentTime }
    this.publish()
  }

  stop(channel: AudioChannel) {
    if (this.state.activeChannel !== channel) return
    this.state = { ...this.state, activeChannel: null, playing: false, currentTime: 0 }
    this.publish()
  }

  getState() { return this.state }

  dispose() {
    this.broadcast?.close()
    this.listeners.clear()
  }

  private publish() {
    this.emit()
    this.broadcast?.postMessage({ type: EVENT_NAME, sessionId: this.sessionId, state: this.state })
  }

  private emit() { this.listeners.forEach(listener => listener(this.state)) }
}
