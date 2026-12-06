"use client";

import Link from "next/link";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { complianceChecklist } from "@/lib/legal-content";

const STORAGE_KEY = "cascade-crest-compliance-checklist";

// Checklist state lives in localStorage; useSyncExternalStore keeps React in
// sync with it (and with other tabs) without setState inside an effect.
const listeners = new Set<() => void>();
// Fallback when localStorage is unavailable (blocked, private mode, quota).
let memoryValue: string | null = null;
let storageFailed = false;

function subscribe(callback: () => void) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function readStorage(): string | null {
  if (storageFailed) return memoryValue;
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    storageFailed = true;
    return memoryValue;
  }
}

function writeStorage(value: string) {
  memoryValue = value;
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    storageFailed = true; /* quota / private mode: keep in memory */
  }
  listeners.forEach((l) => l());
}

function parseChecked(raw: string | null): Record<string, boolean> {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, boolean>)
      : {};
  } catch {
    return {}; /* ignore corrupt storage */
  }
}

type ChecklistItem = (typeof complianceChecklist.sections)[number]["items"][number];

function itemKey(sectionIndex: number, itemIndex: number) {
  return `${sectionIndex}-${itemIndex}`;
}

function formatDetail(detail: ChecklistItem["detail"]) {
  if (Array.isArray(detail)) {
    return (
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {detail.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    );
  }
  return <span>{detail}</span>;
}

export function ComplianceChecklist() {
  const raw = useSyncExternalStore(
    subscribe,
    readStorage,
    () => null,
  );
  const checked = useMemo(() => parseChecked(raw), [raw]);

  const setItem = useCallback(
    (key: string, value: boolean) => {
      writeStorage(JSON.stringify({ ...parseChecked(readStorage()), [key]: value }));
    },
    [],
  );

  return (
    <article className="mx-auto max-w-3xl px-6 py-16 sm:px-10 sm:py-24">
      <p className="mb-6">
        <Link
          href="/"
          className="text-sm text-teal underline-offset-2 hover:underline"
        >
          ← Home
        </Link>
      </p>
      <h1 className="font-serif text-4xl font-light text-purple">
        {complianceChecklist.title}
      </h1>
      <div className="mt-10 space-y-10">
        {complianceChecklist.sections.map((section, sectionIndex) => (
          <section key={section.heading}>
            <h2 className="font-serif text-xl text-purple">{section.heading}</h2>
            <ul className="mt-4 space-y-4">
              {section.items.map((item, itemIndex) => {
                const key = itemKey(sectionIndex, itemIndex);
                const isChecked = Boolean(checked[key]);
                return (
                  <li key={key}>
                    <label className="flex cursor-pointer gap-3 text-base leading-relaxed text-foreground/80">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => setItem(key, e.target.checked)}
                        className="mt-1 size-4 shrink-0 accent-teal"
                      />
                      <span className={isChecked ? "opacity-60" : undefined}>
                        <span className="font-medium text-foreground">
                          {item.label}:
                        </span>{" "}
                        {formatDetail(item.detail)}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-12 border-t border-purple-light/40 pt-8 text-sm leading-relaxed text-foreground/60">
        {complianceChecklist.disclaimer}
      </p>
    </article>
  );
}
