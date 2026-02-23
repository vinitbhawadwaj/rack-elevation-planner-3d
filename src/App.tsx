import { Canvas } from '@react-three/fiber'
import { OrbitControls, Text } from '@react-three/drei'
import './App.css'
import { create } from 'zustand'

type Unit = { id: string; label: string; u: number; heightU: number; kw: number; ports: number }

type Store = {
  units: Unit[]
  selectedId: string | null
  add: (u: Unit) => void
  remove: (id: string) => void
  move: (id: string, newU: number) => void
  select: (id: string | null) => void
}

const useStore = create<Store>((set) => ({
  units: [
    { id: 'gb200-1', label: 'GB200 Tray', u: 40, heightU: 4, kw: 7.5, ports: 8 },
    { id: 'h200-1', label: 'H200 Node', u: 28, heightU: 2, kw: 3.2, ports: 4 },
    { id: 'tor-1', label: 'ToR Switch', u: 46, heightU: 2, kw: 1.1, ports: 48 },
  ],
  selectedId: null,
  add: (u) => set(s => ({ units: [...s.units, u] })),
  remove: (id) => set(s => ({ units: s.units.filter(x => x.id !== id), selectedId: s.selectedId === id ? null : s.selectedId })),
  move: (id, newU) => set(s => ({ units: s.units.map(x => x.id === id ? { ...x, u: Math.max(1, Math.min(48, newU)) } : x) })),
  select: (id) => set({ selectedId: id }),
}))

function overlaps(units: Unit[]) {
  const issues: { a: Unit; b: Unit }[] = []
  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i], b = units[j]
      const a0 = a.u, a1 = a.u + a.heightU - 1
      const b0 = b.u, b1 = b.u + b.heightU - 1
      const hit = !(a1 < b0 || b1 < a0)
      if (hit) issues.push({ a, b })
    }
  }
  return issues
}

function Rack3D() {
  const units = useStore(s => s.units)
  const selectedId = useStore(s => s.selectedId)
  const select = useStore(s => s.select)

  const height = 48

  return (
    <Canvas camera={{ position: [3.2, 2.8, 4.0], fov: 45 }}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[5, 8, 2]} intensity={1.2} />
      <group position={[0, 0, 0]}>
        {/* Rack frame */}
        <mesh position={[0, height / 2 / 10, 0]}>
          <boxGeometry args={[1.8, height / 10, 1.4]} />
          <meshStandardMaterial color="#0b1220" metalness={0.3} roughness={0.7} />
        </mesh>
        <mesh position={[0, height / 2 / 10, 0.71]}>
          <boxGeometry args={[1.6, height / 10 - 0.06, 0.06]} />
          <meshStandardMaterial color="#16244a" />
        </mesh>
        {/* Unit slots */}
        {Array.from({ length: 49 }, (_, i) => (
          <mesh key={i} position={[0, i / 10, 0.71]}>
            <boxGeometry args={[1.6, 0.01, 0.02]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#1e2a44' : '#223055'} />
          </mesh>
        ))}

        {/* Units */}
        {units.map(u => {
          const y = (u.u - 1 + u.heightU / 2) / 10
          const selected = u.id === selectedId
          return (
            <group key={u.id} position={[0, y, 0.3]} onClick={(e) => { e.stopPropagation(); select(u.id) }}>
              <mesh>
                <boxGeometry args={[1.5, u.heightU / 10 - 0.01, 0.8]} />
                <meshStandardMaterial color={selected ? '#38bdf8' : '#101a30'} emissive={selected ? '#0b3b55' : '#000000'} />
              </mesh>
              <Text position={[0, 0, 0.45]} fontSize={0.09} color={selected ? '#001018' : '#e6eefc'} anchorX="center" anchorY="middle">
                {u.label} • {u.heightU}U
              </Text>
            </group>
          )
        })}

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[10, 10]} />
          <meshStandardMaterial color="#070b14" />
        </mesh>
      </group>

      <OrbitControls makeDefault enablePan={false} />
      <mesh onClick={() => select(null)} />
    </Canvas>
  )
}

export default function App() {
  const units = useStore(s => s.units)
  const selectedId = useStore(s => s.selectedId)
  const move = useStore(s => s.move)
  const remove = useStore(s => s.remove)
  const add = useStore(s => s.add)

  const totalKw = units.reduce((a, u) => a + u.kw, 0)
  const totalPorts = units.reduce((a, u) => a + u.ports, 0)
  const conflicts = overlaps(units)

  const selected = units.find(u => u.id === selectedId) ?? null

  function exportJson() {
    const blob = new Blob([JSON.stringify({ rackU: 48, units }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'rack-plan.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  function addSample() {
    const id = `h100-${Math.random().toString(16).slice(2, 6)}`
    add({ id, label: 'H100 Node', u: 10, heightU: 2, kw: 2.8, ports: 4 })
  }

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <div className="title">3D Rack Elevation Planner</div>
          <div className="subtitle">Demo: drag in units (via controls), check constraints, export plan</div>
        </div>
        <div className="chips">
          <div className="chip">Power: <b>{totalKw.toFixed(1)} kW</b></div>
          <div className="chip">Ports: <b>{totalPorts}</b></div>
          <div className={`chip ${conflicts.length ? 'bad' : 'ok'}`}>Conflicts: <b>{conflicts.length}</b></div>
          <button className="btn" onClick={addSample}>Add H100</button>
          <button className="btn" onClick={exportJson}>Export JSON</button>
        </div>
      </header>

      <main className="layout">
        <section className="left">
          <Rack3D />
        </section>
        <section className="right">
          <div className="panel">
            <div className="panelTitle">Selected Unit</div>
            {!selected && <div className="muted">Click a unit in the rack to inspect/move it.</div>}
            {selected && (
              <div className="form">
                <div><b>{selected.label}</b> <span className="muted">({selected.id})</span></div>
                <label>Start U</label>
                <input type="number" value={selected.u} min={1} max={48} onChange={(e) => move(selected.id, Number(e.target.value))} />
                <div className="row">
                  <div className="kv">Height</div>
                  <div className="vv">{selected.heightU}U</div>
                </div>
                <div className="row">
                  <div className="kv">Power</div>
                  <div className="vv">{selected.kw} kW</div>
                </div>
                <div className="row">
                  <div className="kv">Ports</div>
                  <div className="vv">{selected.ports}</div>
                </div>
                <button className="btn danger" onClick={() => remove(selected.id)}>Remove</button>
              </div>
            )}
          </div>

          <div className="panel">
            <div className="panelTitle">Constraint Checks</div>
            {conflicts.length === 0 && <div className="ok">No U-overlaps detected.</div>}
            {conflicts.length > 0 && (
              <ul className="list">
                {conflicts.slice(0, 8).map((c, i) => (
                  <li key={i}><span className="bad">Overlap</span>: {c.a.label} (U{c.a.u}-{c.a.u + c.a.heightU - 1}) vs {c.b.label} (U{c.b.u}-{c.b.u + c.b.heightU - 1})</li>
                ))}
              </ul>
            )}
            <div className="muted" style={{ marginTop: 10 }}>
              Portfolio demo. In a real system we’d add PDU phase balancing, port maps, cable paths, and BOM export.
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
