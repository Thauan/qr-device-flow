"use client";

import { createElement, useEffect, useRef, useState } from "react";

/**
 * Renders <qr-device-login> on the client only, and shows the session it
 * issues once the phone approves the login.
 *
 * The custom element is defined by importing @qr-device-flow/element, and that
 * import touches the browser (HTMLElement). It runs inside an effect, so the
 * server render never evaluates it: the server only emits the tag.
 */
export function LoginWidget() {
  const ref = useRef<HTMLElement>(null);
  const [session, setSession] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    let detach: (() => void) | undefined;
    let cancelled = false;

    void import("@qr-device-flow/element").then(() => {
      if (cancelled) return;
      const log: Array<{ type: string; detail: unknown }> = [];
      (window as unknown as { qrEvents: typeof log }).qrEvents = log;

      const onState = (event: Event) => {
        log.push({ type: "qr-state", detail: (event as CustomEvent).detail });
      };
      const onApproved = (event: Event) => {
        const detail = (event as CustomEvent<{ session: unknown }>).detail;
        log.push({ type: "qr-approved", detail });
        setError(null);
        setSession(detail.session);
      };
      const onError = (event: Event) => {
        const detail = (event as CustomEvent<{ message: string }>).detail;
        log.push({ type: "qr-error", detail });
        setError(detail.message);
      };

      const listeners: Array<[string, (event: Event) => void]> = [
        ["qr-state", onState],
        ["qr-approved", onApproved],
        ["qr-error", onError],
      ];
      for (const [type, listener] of listeners) element.addEventListener(type, listener);
      detach = () => {
        for (const [type, listener] of listeners) element.removeEventListener(type, listener);
      };
    });

    return () => {
      cancelled = true;
      detach?.();
    };
  }, []);

  // Attributes are plain strings, so this renders the same on server and client.
  const widget = createElement("qr-device-login", { ref, endpoint: "/device", transport: "sse" });

  return createElement(
    "div",
    { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 16, width: "100%" } },
    widget,
    error
      ? createElement(
          "p",
          {
            role: "alert",
            style: {
              margin: 0,
              maxWidth: 420,
              padding: "10px 14px",
              borderRadius: 12,
              fontSize: 13,
              color: "var(--err, #c2410c)",
              background: "color-mix(in srgb, currentColor 8%, transparent)",
            },
          },
          error,
        )
      : null,
    session
      ? createElement(
          "section",
          {
            style: {
              width: "100%",
              maxWidth: 420,
              background: "var(--card)",
              color: "var(--text)",
              border: "1px solid var(--line)",
              borderRadius: 24,
              padding: "24px 28px",
              boxSizing: "border-box",
              boxShadow: "var(--shadow)",
            },
          },
          createElement(
            "p",
            {
              style: {
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                margin: "0 0 12px",
                fontSize: 13,
                fontWeight: 600,
                color: "var(--ok, #15803d)",
              },
            },
            "Signed in",
          ),
          createElement(
            "h2",
            { style: { fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em", margin: "0 0 14px" } },
            "Session issued by the server",
          ),
          createElement(
            "pre",
            {
              "data-testid": "session",
              style: {
                margin: 0,
                padding: 14,
                borderRadius: 14,
                background: "var(--well)",
                boxShadow: "inset 0 0 0 1px var(--line)",
                whiteSpace: "pre-wrap",
                wordBreak: "break-all",
                fontSize: 12,
                lineHeight: 1.6,
              },
            },
            JSON.stringify(session, null, 2),
          ),
        )
      : null,
  );
}
