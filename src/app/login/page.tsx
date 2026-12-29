"use client";

import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const sb = supabaseBrowser();

  if (!sb) {
    return (
      <div className="band">
        <h2>Sign-in is not set up yet</h2>
        <p className="muted" style={{ marginTop: 8 }}>Add the Supabase keys to .env.local (see README). Until then, runs save in this browser.</p>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const site = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
    const { error } = await sb!.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${site}/auth/callback?next=/train`, data: { display_name: name || email.split("@")[0] } },
    });
    setBusy(false);
    setMsg(error ? error.message : "Check your email for a sign-in link.");
  }

  return (
    <div className="band">
      <h2>Sign in</h2>
      <p className="muted" style={{ margin: "6px 0 20px" }}>We email you a link. No password.</p>
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="em">Email</label>
          <input id="em" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@company.com" />
        </div>
        <div className="field">
          <label htmlFor="nm">Your name <span className="muted">(shown to your trainer)</span></label>
          <input id="nm" type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="First name and last initial" />
        </div>
        <button className="go" disabled={busy}>{busy ? "Sending…" : "Email me a sign-in link"}</button>
        {msg && <p className="muted" role="status">{msg}</p>}
      </form>
    </div>
  );
}
