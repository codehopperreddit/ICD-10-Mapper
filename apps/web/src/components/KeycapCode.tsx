"use client";

import { useState } from "react";

const TONES = ["keycap-sun", "keycap-mint", "keycap-lilac", "keycap-peach", "keycap-sky"] as const;

/**
 * An ICD-10 code drawn as a tactile keycap. Tapping it presses the key down
 * and copies the code to the clipboard.
 */
export function KeycapCode({ code, index = 0 }: { code: string; index?: number }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard can be unavailable (permissions / insecure context); the code is still visible.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={`keycap ${TONES[index % TONES.length]}`}
      data-pressed={copied}
      aria-label={copied ? `Copied ${code}` : `Copy code ${code}`}
      title="Copy code"
    >
      {copied ? "Copied" : code}
    </button>
  );
}
