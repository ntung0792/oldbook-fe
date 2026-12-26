"use client";

import { useState } from "react";
import styles from "../../catalogue.module.css";

export function CopyReference({ reference }: { reference: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <p className={styles.reference}>
      <span>Mã sách: <strong>{reference}</strong></span>
      <button
        className="button quiet"
        onClick={() => navigator.clipboard.writeText(reference).then(() => setCopied(true), () => undefined)}
      >
        {copied ? "Đã chép mã" : "Chép mã"}
      </button>
    </p>
  );
}
