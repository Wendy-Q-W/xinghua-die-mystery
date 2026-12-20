import type { GameStore, SceneId } from './game-state';

export interface Scene {
  mount(): () => void;
}

export class SceneManager {
  private activeScene: SceneId | null = null;
  private unmount: (() => void) | null = null;
  private unsubscribe: (() => void) | null = null;
  private mounting = false;

  constructor(
    private readonly store: GameStore,
    private readonly scenes: Readonly<Record<SceneId, Scene>>,
  ) {}

  start(): void {
    if (this.unsubscribe) return;
    this.unsubscribe = this.store.subscribe((state) => this.show(state.sceneId));
    this.show(this.store.getState().sceneId);
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.unmount?.();
    this.unmount = null;
    this.activeScene = null;
  }

  private show(sceneId: SceneId): void {
    if (this.mounting || this.activeScene === sceneId) return;
    this.mounting = true;
    try {
      let next = sceneId;
      do {
        this.unmount?.();
        this.unmount = null;
        this.activeScene = null;
        if (!this.unsubscribe) return;
        const dispose = this.scenes[next].mount();
        if (!this.unsubscribe) { dispose(); return; }
        this.unmount = dispose;
        this.activeScene = next;
        next = this.store.getState().sceneId;
      } while (this.activeScene !== next);
    } finally { this.mounting = false; }
  }
}
