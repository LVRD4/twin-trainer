import Link from "next/link";

export default function Home() {
  return (
    <div className="band">
      <div className="hero">
        <div>
          <h1>Learn the machine on its twin, then prove it there</h1>
          <p className="muted" style={{ fontSize: 17, maxWidth: "60ch" }}>
            New hires walk a 3D copy of the shop floor, start the machine, and work a real fault from the error on the
            control screen to the fix. Every choice is scored, so leaders see who can troubleshoot before they touch the real press.
          </p>
          <div className="bar" style={{ marginTop: 20 }}>
            <Link href="/train" className="go btn">Start training</Link>
            <Link href="/dashboard" className="plain btn">Leadership dashboard</Link>
          </div>
        </div>
        <div className="card">
          <h3>Module 1 · Arden AW-4 sheetfed press</h3>
          <p className="muted">Fictional machine and draft errors while we build the real first module.</p>
          <ul>
            <li><b>E-112</b> Sheet late at front lays</li>
            <li><b>E-207</b> Main drive fault</li>
            <li><b>E-305</b> Guard open, but it is closed</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
