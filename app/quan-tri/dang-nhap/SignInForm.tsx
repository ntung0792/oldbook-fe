"use client";

import { useState, type FormEvent } from "react";
import { send, SendError } from "@/lib/send";
import styles from "../admin.module.css";

export function SignInForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await send("POST", "/api/auth/login", new URLSearchParams(form as unknown as Record<string, string>));
      window.location.assign("/quan-tri");
    } catch (problem) {
      setError((problem as SendError).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={signIn} method="post" className={styles.signIn}>
      <h1>Đăng nhập quản trị</h1>
      <label>Tên đăng nhập<input name="username" autoComplete="username" required /></label>
      <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button" disabled={busy}>Đăng nhập</button>
    </form>
  );
}
