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
      ? createElement("p", { role: "alert", style: { color: "#b00020", margin: 0 } }, error)
      : null,
    session
      ? createElement(
          "section",
          {
            style: {
              width: "100%",
              maxWidth: 520,
              background: "#fff",
              borderRadius: 12,
              padding: 16,
              boxSizing: "border-box",
              boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
            },
          },
          createElement("h2", { style: { fontSize: 16, margin: "0 0 8px" } }, "Session issued by the server"),
          createElement(
            "pre",
            {
              "data-testid": "session",
              style: { margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-all", fontSize: 13 },
            },
            JSON.stringify(session, null, 2),
          ),
        )
      : null,
  );
}
