"use client";

import { send } from "@/lib/send";

export function SignOut() {
  return (
    <button
      className="button quiet"
      onClick={async () => {
        await send("POST", "/api/auth/logout").catch(() => undefined);
        window.location.assign("/quan-tri/dang-nhap");
      }}
    >
      Đăng xuất
    </button>
  );
}
