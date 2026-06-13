"use client";

import { FormEvent, useMemo, useState } from "react";

type CallState =
  | { kind: "idle"; message: string }
  | { kind: "calling"; message: string }
  | { kind: "success"; message: string }
  | { kind: "error"; message: string };

export function BolnaCallCard() {
  const [phoneNumber, setPhoneNumber] = useState("+91");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<CallState>({
    kind: "idle",
    message: "Saarthi speaks English, Hindi, or natural Hinglish.",
  });
  const sessionId = useMemo(() => crypto.randomUUID(), []);

  async function requestCall(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ kind: "calling", message: "Asking Bolna to place the call..." });

    try {
      const response = await fetch("/api/bolna/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber, consent, sessionId }),
      });
      const data = (await response.json()) as {
        error?: string;
        executionId?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || "The call could not be started.");
      }

      setState({
        kind: "success",
        message: "Call queued. Your phone should ring shortly.",
      });
    } catch (error) {
      setState({
        kind: "error",
        message: error instanceof Error ? error.message : "The call could not be started.",
      });
    }
  }

  return (
    <form
      className="mt-8 rounded-[12px] border border-[#172033]/10 bg-white p-5 shadow-lg"
      onSubmit={requestCall}
    >
      <div className="text-xs font-black uppercase tracking-[0.16em] text-orange-700">
        Phone demo
      </div>
      <h2 className="mt-2 text-2xl font-black">Get a call from Saarthi</h2>
      <p className="mt-2 text-sm leading-6 text-[#647084]">
        Uses Bolna&apos;s default Indian caller pool, so a dedicated number and KYC
        are not required for this outbound demo.
      </p>

      <label className="mt-5 block">
        <span className="mb-2 block text-sm font-black">Indian mobile number</span>
        <input
          className="h-12 w-full rounded-[8px] border border-[#172033]/15 px-3 outline-none focus:border-orange-500"
          inputMode="tel"
          value={phoneNumber}
          onChange={(event) => setPhoneNumber(event.target.value)}
          placeholder="+919876543210"
          autoComplete="tel"
        />
      </label>

      <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm leading-5 text-[#586476]">
        <input
          className="mt-1 h-4 w-4 accent-orange-600"
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
        />
        <span>I consent to receive one automated AI demo call at this number.</span>
      </label>

      <button
        className="mt-5 h-12 w-full rounded-[8px] bg-orange-600 px-4 text-sm font-black text-white transition hover:bg-orange-700 disabled:cursor-wait disabled:opacity-60"
        type="submit"
        disabled={state.kind === "calling"}
      >
        {state.kind === "calling" ? "Starting call..." : "Call my phone"}
      </button>

      <p
        className={`mt-3 text-sm font-bold ${
          state.kind === "error"
            ? "text-red-700"
            : state.kind === "success"
              ? "text-emerald-700"
              : "text-[#647084]"
        }`}
        role="status"
      >
        {state.message}
      </p>
    </form>
  );
}
