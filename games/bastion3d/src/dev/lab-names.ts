// The names over a parade: a click on one opens that exhibit.
import { Vector3 } from 'three/webgpu';
import { camera } from '../render/render.ts';
import { groundY } from '../world/heights.ts';

export interface Named {
  name: string;
  x: number;
  z: number;
  /** Metres above the ground. */
  top: number;
}
const MENU = 0.14;
const at = new Vector3();
export class NameTags {
  private readonly root = document.createElement('div');
  private readonly go: (name: string) => void;
  private tags: { item: Named; tag: HTMLButtonElement }[] = [];

  constructor(host: HTMLElement, go: (name: string) => void) {
    this.go = go;
    this.root.className = 'lab-names';
    host.append(this.root);
  }
  show(items: readonly Named[]): void {
    this.tags = items.map((item) => {
      const tag = document.createElement('button');
      tag.type = 'button';
      tag.textContent = item.name;
      tag.onclick = () => this.go(item.name);
      return { item, tag };
    });
    this.root.replaceChildren(...this.tags.map((t) => t.tag));
  }
  draw(): void {
    for (const { item, tag } of this.tags) {
      at.set(item.x, groundY(item.x, item.z) + item.top, item.z).project(camera);
      tag.hidden = at.z > 1;
      // clear of the menu on the left
      tag.style.left = `${Math.max(MENU * innerWidth, ((at.x + 1) * innerWidth) / 2)}px`;
      tag.style.top = `${((1 - at.y) * innerHeight) / 2}px`;
    }
  }
}
