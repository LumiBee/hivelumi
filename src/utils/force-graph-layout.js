export function computeForceLayout(nodes = [], edges = [], options = {}) {
  const width = options.width || 680
  const height = options.height || 340
  const iterations = options.iterations ?? 90
  const padding = options.padding ?? 42

  if (!Array.isArray(nodes) || nodes.length === 0) {
    return { nodes: [], edges: [] }
  }
  if (nodes.length === 1) {
    return {
      nodes: [{ ...nodes[0], x: width / 2, y: height / 2, radius: Math.min(26, 12 + (nodes[0].degree || 1) * 1.5) }],
      edges: []
    }
  }

  const area = width * height
  const k = Math.sqrt(area / Math.max(1, nodes.length)) * 0.85
  const pos = nodes.map((n, idx) => {
    const angle = (2 * Math.PI * idx) / nodes.length
    const rx = (width / 2 - padding) * 0.65
    const ry = (height / 2 - padding) * 0.65
    return {
      ...n,
      x: width / 2 + Math.cos(angle) * rx,
      y: height / 2 + Math.sin(angle) * ry,
      dx: 0,
      dy: 0,
      radius: Math.min(24, Math.max(8, 8 + Math.sqrt(n.degree || 1) * 3))
    }
  })

  const indexById = new Map(pos.map((n, i) => [n.id, i]))
  const validEdges = (edges || [])
    .filter((e) => indexById.has(e.source) && indexById.has(e.target) && e.source !== e.target)
    .map((e) => ({ ...e, si: indexById.get(e.source), ti: indexById.get(e.target) }))

  let temperature = Math.min(width, height) / 6
  const coolFactor = temperature / Math.max(1, iterations)

  for (let step = 0; step < iterations; step++) {
    for (let i = 0; i < pos.length; i++) {
      pos[i].dx = 0
      pos[i].dy = 0
    }

    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const vx = pos[i].x - pos[j].x
        const vy = pos[i].y - pos[j].y
        const dist = Math.max(1, Math.hypot(vx, vy))
        const force = (k * k) / dist
        const fx = (vx / dist) * force
        const fy = (vy / dist) * force
        pos[i].dx += fx
        pos[i].dy += fy
        pos[j].dx -= fx
        pos[j].dy -= fy
      }
    }

    for (const e of validEdges) {
      const s = pos[e.si]
      const t = pos[e.ti]
      const vx = s.x - t.x
      const vy = s.y - t.y
      const dist = Math.max(1, Math.hypot(vx, vy))
      const force = (dist * dist) / k
      const fx = (vx / dist) * force
      const fy = (vy / dist) * force
      s.dx -= fx
      s.dy -= fy
      t.dx += fx
      t.dy += fy
    }

    for (let i = 0; i < pos.length; i++) {
      // 温和中心引力防止孤立节点飘到画布边缘
      pos[i].dx += (width / 2 - pos[i].x) * 0.06
      pos[i].dy += (height / 2 - pos[i].y) * 0.06
      const disp = Math.max(0.01, Math.hypot(pos[i].dx, pos[i].dy))
      const stepLen = Math.min(disp, temperature)
      pos[i].x = Math.min(width - padding, Math.max(padding, pos[i].x + (pos[i].dx / disp) * stepLen))
      pos[i].y = Math.min(height - padding, Math.max(padding, pos[i].y + (pos[i].dy / disp) * stepLen))
    }
    temperature = Math.max(1, temperature - coolFactor)
  }

  return {
    nodes: pos.map(({ dx: _dx, dy: _dy, ...rest }) => ({
      ...rest,
      x: Math.round(rest.x * 10) / 10,
      y: Math.round(rest.y * 10) / 10
    })),
    edges: validEdges.map(({ si, ti, ...rest }) => ({
      ...rest,
      x1: Math.round(pos[si].x * 10) / 10,
      y1: Math.round(pos[si].y * 10) / 10,
      x2: Math.round(pos[ti].x * 10) / 10,
      y2: Math.round(pos[ti].y * 10) / 10
    }))
  }
}

export function getNeighborhoodHops(selectedId, edges = []) {
  const hop1 = new Set()
  const hop2 = new Set()
  if (!selectedId) {
    return { hop1, hop2 }
  }
  const adj = new Map()
  for (const e of edges || []) {
    if (!e.source || !e.target) continue
    if (!adj.has(e.source)) adj.set(e.source, new Set())
    if (!adj.has(e.target)) adj.set(e.target, new Set())
    adj.get(e.source).add(e.target)
    adj.get(e.target).add(e.source)
  }
  for (const n1 of adj.get(selectedId) || []) {
    if (n1 !== selectedId) hop1.add(n1)
  }
  for (const n1 of hop1) {
    for (const n2 of adj.get(n1) || []) {
      if (n2 !== selectedId && !hop1.has(n2)) {
        hop2.add(n2)
      }
    }
  }
  return { hop1, hop2 }
}
