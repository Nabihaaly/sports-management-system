// Route change: the new page fades in softly (Next re-mounts template.tsx on
// every navigation, unlike layout.tsx). CSS in global.css; reduced-motion safe.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="route-in">{children}</div>;
}
