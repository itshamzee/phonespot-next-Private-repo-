"use client";

import { forwardRef, useState } from "react";
import { controlClass } from "@/components/admin/ui";

/**
 * Feltet til håndscanneren. Telefonens tastatur holdes nede (inputMode "none"),
 * når feltet får fokus af sig selv; trykker man i feltet, kan man skrive koden.
 */
export const ScanField = forwardRef<HTMLInputElement, { onScan: (code: string) => void }>(function ScanField(
  { onScan },
  ref,
) {
  const [typing, setTyping] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const input = e.currentTarget.elements.namedItem("code") as HTMLInputElement;
        const code = input.value;
        input.value = "";
        setTyping(false);
        onScan(code);
      }}
    >
      <input
        ref={ref}
        name="code"
        aria-label="Scan stregkode"
        placeholder="Scan stregkode"
        autoFocus
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        inputMode={typing ? "text" : "none"}
        onClick={(e) => {
          if (typing) return;
          const input = e.currentTarget;
          setTyping(true);
          // Tastaturet åbner først, når feltet får fokus igen med den nye inputMode.
          input.blur();
          input.inputMode = "text";
          input.focus();
        }}
        onBlur={(e) => {
          if (e.relatedTarget) setTyping(false);
        }}
        className={`${controlClass} h-[52px]`}
      />
    </form>
  );
});
