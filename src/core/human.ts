import { type Action, type Input, type Game, tick } from './engine.js'
export const controls: Record<string, Action> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowDown: 'down',
  ArrowUp: 'rotate',
  Space: 'drop',
  KeyX: 'rotate',
}
export type Focus = [number, 'focus' | 'blur' | 'hidden' | 'visible' | 'lag']
export class Human {
  log: Input[] = []
  focus: Focus[] = []
  private input?: Action
  constructor(readonly g: Game) {}
  press(action: Action) {
    if (!this.input) this.input = action
  }
  flag(kind: Focus[1]) {
    if (this.focus.length < 250) this.focus.push([this.g.time, kind])
  }
  advance(elapsed: number) {
    const g = this.g
    while (!g.end && g.time + g.c.tick <= elapsed) {
      if (this.input && g.time + g.c.tick < g.c.seconds * 1000)
        this.log.push([g.time + g.c.tick, this.input])
      tick(g, this.input)
      this.input = undefined
    }
  }
}
