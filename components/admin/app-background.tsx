export function AppBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="admin-mesh absolute inset-0" />
      <div className="admin-grid-bg absolute inset-0 opacity-[0.35]" />
      <div className="film-grain absolute inset-0" />
      <div className="absolute -top-32 right-[8%] h-80 w-80 rounded-full bg-primary/12 blur-[100px]" />
      <div className="absolute bottom-0 left-[5%] h-64 w-64 rounded-full bg-emerald-500/8 blur-[90px]" />
    </div>
  )
}
