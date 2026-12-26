"use client";

import { useState } from "react";
import { send, SendError } from "@/lib/send";

export function SignOut() {
  const [error, setError] = useState("");

  async function signOut() {
    setError("");
    try {
      await send("POST", "/api/auth/logout");
      window.location.assign("/quan-tri/dang-nhap");
    } catch (problem) {
      setError(`Chưa đăng xuất được. ${(problem as SendError).message}`);
    }
  }

  return (
    <>
      <button className="button quiet" onClick={signOut}>Đăng xuất</button>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
