/**
 * Cola de prioridad mínima de enteros (ids) por una clave numérica, para el
 * camino más rápido sobre una rejilla. Admite ids repetidos: quien la usa
 * descarta al sacarlo el que ya tenga una clave mejor.
 */
export class MinHeap {
  private readonly ids: number[] = []
  private readonly keys: number[] = []

  /** Cuántos elementos quedan. */
  get size(): number {
    return this.ids.length
  }

  /** Añade un id con su clave. */
  push(id: number, key: number): void {
    this.ids.push(id)
    this.keys.push(key)
    let index = this.ids.length - 1
    while (index > 0) {
      const parent = (index - 1) >> 1
      if ((this.keys[parent] ?? 0) <= key) break
      this.swap(index, parent)
      index = parent
    }
  }

  /**
   * Saca el de menor clave.
   *
   * @returns `[id, clave]`, o `null` si está vacía.
   */
  pop(): [number, number] | null {
    const top = this.ids[0]
    const topKey = this.keys[0]
    if (top === undefined || topKey === undefined) return null
    const lastId = this.ids.pop() ?? top
    const lastKey = this.keys.pop() ?? topKey
    if (this.ids.length > 0) {
      this.ids[0] = lastId
      this.keys[0] = lastKey
      this.sinkFromTop()
    }
    return [top, topKey]
  }

  private sinkFromTop(): void {
    let index = 0
    for (;;) {
      const left = 2 * index + 1
      const right = left + 1
      let smallest = index
      if (left < this.size && (this.keys[left] ?? 0) < (this.keys[smallest] ?? 0)) smallest = left
      if (right < this.size && (this.keys[right] ?? 0) < (this.keys[smallest] ?? 0))
        smallest = right
      if (smallest === index) return
      this.swap(index, smallest)
      index = smallest
    }
  }

  private swap(a: number, b: number): void {
    const id = this.ids[a] ?? 0
    const key = this.keys[a] ?? 0
    this.ids[a] = this.ids[b] ?? 0
    this.keys[a] = this.keys[b] ?? 0
    this.ids[b] = id
    this.keys[b] = key
  }
}
