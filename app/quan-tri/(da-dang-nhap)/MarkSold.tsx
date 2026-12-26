"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send, SendError } from "@/lib/send";

export function MarkSold({ id, title }: { id: number; title: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <div>
      <button
        className="button quiet"
        aria-label={`Đánh dấu đã bán: ${title}`}
        onClick={async () => {
          try {
            await send("PUT", `/api/admin/books/${id}/status`, { status: "SOLD" });
            router.refresh();
          } catch (problem) {
            setError((problem as SendError).message);
          }
        }}
      >
        Đã bán
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
