"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

const steps = [
  ["search_form", "Journey"],
  ["train_list", "Train"],
  ["class_selector", "Class"],
  ["passenger_form", "Passenger"],
  ["pay_button", "Payment"],
] as const;

const highlightToStep: Record<string, number> = {
  search_form: 0,
  search_button: 0,
  train_list: 1,
  class_selector: 2,
  passenger_form: 3,
  pay_button: 4,
  ticket_confirmation: 4,
};

const trains = [
  {
    id: "rajdhani",
    actionId: "select-train-rajdhani",
    name: "Rajdhani Express",
    number: "12952",
    depart: "16:55",
    arrive: "08:35",
    duration: "15h 40m",
    fare: "₹1,245",
    badge: "Fastest",
  },
  {
    id: "august-kranti",
    actionId: "select-train-august-kranti",
    name: "August Kranti",
    number: "12954",
    depart: "17:15",
    arrive: "09:45",
    duration: "16h 30m",
    fare: "₹1,115",
    badge: "Popular",
  },
  {
    id: "golden-temple",
    actionId: "select-train-golden-temple",
    name: "Golden Temple Mail",
    number: "12904",
    depart: "19:05",
    arrive: "19:20",
    duration: "24h 15m",
    fare: "₹865",
    badge: "Budget",
  },
];

type CallState = "idle" | "connecting" | "queued" | "ringing" | "rescheduled" | "live" | "ended" | "error";

type SyncEvent = {
  createdAt: number;
  type: string;
  highlightId?: string;
  fieldId?: string;
  elementId?: string;
  value?: string;
  message?: string;
  status?: string;
};

export function SaarthiHome() {
  const sessionId = useMemo(() => crypto.randomUUID(), []);
  const [phone, setPhone] = useState("+91");
  const [consent, setConsent] = useState(false);
  const [callState, setCallState] = useState<CallState>("idle");
  const [executionId, setExecutionId] = useState("");
  const [highlight, setHighlight] = useState("");
  const [message, setMessage] = useState("Ready when you are. Start a phone call or watch the guided replay.");
  const [fromStation, setFromStation] = useState("New Delhi");
  const [toStation, setToStation] = useState("Mumbai Central");
  const [travelDate, setTravelDate] = useState("18 Jun 2026");
  const [passengerName, setPassengerName] = useState("Aarav Sharma");
  const [passengerAge, setPassengerAge] = useState("28");
  const [trainsVisible, setTrainsVisible] = useState(false);
  const [selectedTrain, setSelectedTrain] = useState("Rajdhani Express");
  const [selectedClass, setSelectedClass] = useState("3A");
  const [confirmed, setConfirmed] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const replayTimers = useRef<number[]>([]);
  const syncEventHandler = useRef<(data: SyncEvent) => void>(() => undefined);

  useEffect(() => {
    syncEventHandler.current = handleSyncEvent;
  });

  useEffect(() => {
    if (!executionId) return;
    let source: EventSource | null = null;
    let reconnectTimer: number | undefined;
    let cancelled = false;
    let lastEventAt = 0;

    const connect = () => {
      if (cancelled) return;
      source = new EventSource(`/api/events?sessionId=${sessionId}&after=${lastEventAt}`);
      source.onmessage = (event) => {
        const data = JSON.parse(event.data) as SyncEvent;
        lastEventAt = Math.max(lastEventAt, data.createdAt || 0);
        syncEventHandler.current(data);
      };
      source.onerror = () => {
        source?.close();
        if (!cancelled) reconnectTimer = window.setTimeout(connect, 750);
      };
    };

    connect();
    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      source?.close();
    };
  }, [executionId, sessionId]);

  function handleSyncEvent(data: SyncEvent) {
    if (data.type === "highlight" && data.highlightId) {
      applyHighlight(data.highlightId, data.message || "");
    }

    if (data.type === "fill_field" && data.fieldId) {
      performFillField(data.fieldId, data.value || "");
      setMessage(data.message || "Saarthi filled a field for you.");
    }

    if (data.type === "click_element" && data.elementId) {
      performClickElement(data.elementId);
      setMessage(data.message || "Saarthi selected the next step.");
    }

    if (data.type === "call_status") {
      setMessage(data.message || "Call status updated.");
      if (data.status === "queued" || data.status === "initiated") setCallState("queued");
      if (data.status === "rescheduled") setCallState("rescheduled");
      if (data.status === "ringing") setCallState("ringing");
      if (data.status === "in-progress") setCallState("live");
      if (data.status === "completed" || data.status === "call-disconnected") setCallState("ended");
    }
  }

  function performFillField(fieldId: string, value: string) {
    if (fieldId === "from-station") setFromStation(value);
    if (fieldId === "to-station") setToStation(value);
    if (fieldId === "travel-date") setTravelDate(value);
    if (fieldId === "passenger-name") setPassengerName(value);
    if (fieldId === "passenger-age") setPassengerAge(value);

    const el = document.querySelector(`[data-field-id="${cssEscape(fieldId)}"]`) as HTMLInputElement | null;
    if (!el) return;
    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    nativeSetter?.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.focus({ preventScroll: true });
  }

  function performClickElement(elementId: string) {
    const el = document.querySelector(`[data-action-id="${cssEscape(elementId)}"]`) as HTMLElement | null;
    el?.click();
  }

  function applyHighlight(id: string, text: string) {
    setHighlight(id);
    if (text) setMessage(text);
    if (id === "train_list") setTrainsVisible(true);
    if (id === "ticket_confirmation") setConfirmed(true);
    window.setTimeout(() => document.querySelector(`[data-highlight-id="${id}"]`)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    }), 80);
  }

  async function startCall(event: FormEvent) {
    event.preventDefault();
    setCallState("connecting");
    setMessage("Connecting Saarthi to your phone...");
    try {
      const response = await fetch("/api/bolna/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: phone, consent, sessionId }),
      });
      const data = (await response.json()) as { executionId?: string; error?: string; status?: string };
      if (!response.ok || !data.executionId) throw new Error(data.error || "Could not start the call.");
      setExecutionId(data.executionId);
      setCallState(data.status === "rescheduled" ? "rescheduled" : "queued");
      setMessage(data.status === "rescheduled"
        ? "Call queued, but Bolna rescheduled it because it is outside the allowed calling window."
        : "Call queued. Your phone should ring shortly.");
    } catch (error) {
      setCallState("error");
      setMessage(error instanceof Error ? error.message : "Could not start the call.");
    }
  }

  async function completePayment() {
    setConfirmed(true);
    applyHighlight("ticket_confirmation", "Payment confirmed. Your RailSeva ticket is ready.");
    if (executionId) {
      await fetch("/api/events/inject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          executionId,
          sessionId,
          event: "payment_completed",
          properties: { ref: "RSV-240612", amount: 1245 },
        }),
      });
    }
  }

  function replay() {
    replayTimers.current.forEach(window.clearTimeout);
    setReplaying(true);
    setConfirmed(false);
    setTrainsVisible(false);

    const actions = [
      () => {
        applyHighlight("search_form", "Saarthi is filling your journey details.");
        performFillField("from-station", "New Delhi");
        performFillField("to-station", "Mumbai Central");
        performFillField("travel-date", "18 Jun 2026");
      },
      () => {
        applyHighlight("search_button", "Searching trains now.");
        performClickElement("search-trains-btn");
      },
      () => {
        applyHighlight("train_list", "Rajdhani Express is the fastest option.");
        performClickElement("select-train-rajdhani");
      },
      () => {
        applyHighlight("class_selector", "Selecting AC 3 Tier.");
        performClickElement("class-3a");
      },
      () => {
        applyHighlight("passenger_form", "Saarthi is filling passenger details.");
        performFillField("passenger-name", "Aarav Sharma");
        performFillField("passenger-age", "28");
        performClickElement("save-passenger-btn");
      },
      () => {
        applyHighlight("pay_button", "The simulated payment is ready.");
        performClickElement("pay-now-btn");
      },
      () => {
        setReplaying(false);
      },
    ];

    actions.forEach((action, index) => {
      replayTimers.current.push(window.setTimeout(action, index * 1700));
    });
  }

  const activeStep = highlightToStep[highlight] ?? 0;
  const progressWidth = `${(activeStep / (steps.length - 1)) * 100}%`;
  const liveish = callState === "connecting" || callState === "queued" || callState === "ringing" || callState === "live";

  return (
    <main className="min-h-screen bg-[var(--surface)] text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[-8rem] top-[-8rem] h-80 w-80 rounded-full bg-[var(--brand-primary)]/35 blur-3xl" />
        <div className="absolute bottom-[-10rem] right-[-8rem] h-96 w-96 rounded-full bg-[var(--brand-accent)]/20 blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-[var(--surface)]/82 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-[18px] bg-[var(--brand-accent)] font-black text-white shadow-lg shadow-red-950/30">RS</div>
            <div>
              <div className="font-rail text-2xl font-black tracking-wide">RailSeva</div>
              <div className="text-xs font-bold text-white/55">सफ़र आसान, साथ सारथी</div>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/70 sm:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Cartesia English + Hindi
          </div>
          <button
            data-action-id="replay-demo-btn"
            onClick={replay}
            className="rounded-full border border-white/10 bg-white/8 px-5 py-2 text-sm font-black text-white shadow-sm transition hover:border-[var(--brand-gold)]/60 hover:bg-white/12"
          >
            {replaying ? "Replaying..." : "Watch replay"}
          </button>
        </div>
      </header>

      <section className="relative mx-auto grid max-w-7xl gap-7 px-5 py-8 lg:grid-cols-[1fr_370px]">
        <div>
          <div className="mb-7 overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(135deg,#1a237e_0%,#111827_58%,#4b1111_100%)] p-8 shadow-2xl shadow-black/35">
            <p className="font-rail text-base font-bold uppercase tracking-[0.22em] text-[var(--brand-gold)]">Voc-A-Thon live demo</p>
            <h1 className="mt-4 max-w-3xl font-rail text-5xl font-black leading-[0.95] tracking-tight sm:text-6xl">
              Book a train while Saarthi drives the page.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-white/68">
              Speak naturally on the phone. Saarthi can fill fields, select trains, click buttons, and keep the RailSeva screen synchronized in real time.
            </p>
          </div>

          <div className="relative mb-7 rounded-3xl border border-white/10 bg-[var(--card-bg)]/86 p-5 shadow-xl shadow-black/25">
            <div className="absolute left-10 right-10 top-[2.4rem] h-px bg-white/10" />
            <div className="absolute left-10 top-[2.4rem] h-px bg-[var(--brand-accent)] transition-all duration-500" style={{ width: `calc((100% - 5rem) * ${Number.parseFloat(progressWidth) / 100})` }} />
            <div className="relative grid grid-cols-5 gap-3">
              {steps.map(([id, label], index) => {
                const completed = index < activeStep || (confirmed && index === steps.length - 1);
                const active = index === activeStep && !completed;
                return (
                  <div key={id} className="grid justify-items-center gap-2 text-center">
                    <div className={`grid h-11 w-11 place-items-center rounded-full border text-sm font-black transition ${
                      completed
                        ? "border-[var(--brand-accent)] bg-[var(--brand-accent)] text-white"
                        : active
                          ? "border-[var(--brand-gold)] bg-[var(--brand-gold)] text-[#111827] shadow-lg shadow-yellow-900/25"
                          : "border-white/16 bg-[var(--surface)] text-white/35"
                    }`}>
                      {completed ? "✓" : index + 1}
                    </div>
                    <span className={`text-xs font-black uppercase tracking-[0.08em] ${active ? "text-white" : completed ? "text-white/70" : "text-white/34"}`}>{label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <section data-highlight-id="search_form" className={cardClass(highlight === "search_form")}>
            <Step number="01" title="Where are you travelling?" subtitle="Saarthi can fill this section from your voice." />
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <Field fieldId="from-station" label="From" value={fromStation} onChange={setFromStation} />
              <Field fieldId="to-station" label="To" value={toStation} onChange={setToStation} />
              <Field fieldId="travel-date" label="Travel date" value={travelDate} onChange={setTravelDate} />
            </div>
            <button
              data-highlight-id="search_button"
              data-action-id="search-trains-btn"
              onClick={() => {
                setTrainsVisible(true);
                applyHighlight("train_list", "Available trains are ready. Choose one to continue.");
              }}
              className={primaryButtonClass(highlight === "search_button", "mt-5 w-full bg-[var(--brand-primary)]")}
            >
              Search Trains
            </button>
          </section>

          <section data-highlight-id="train_list" className={`${cardClass(highlight === "train_list")} ${trainsVisible ? "" : "opacity-55"}`}>
            <Step number="02" title="Choose your train" subtitle={trainsVisible ? `${trains.length} trains available` : "Search to reveal available trains"} />
            <div className="mt-6 grid gap-4">
              {trains.map((train) => (
                <TrainCard
                  key={train.id}
                  train={train}
                  selected={selectedTrain === train.name}
                  onSelect={() => {
                    setSelectedTrain(train.name);
                    applyHighlight("class_selector", "Train selected. Now choose your travel class.");
                  }}
                />
              ))}
            </div>
          </section>

          <section data-highlight-id="class_selector" className={cardClass(highlight === "class_selector")}>
            <Step number="03" title="Select travel class" subtitle={`For ${selectedTrain}`} />
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["SL", "class-sl"],
                ["3A", "class-3a"],
                ["2A", "class-2a"],
                ["1A", "class-1a"],
              ].map(([item, actionId]) => (
                <button
                  key={item}
                  data-action-id={actionId}
                  onClick={() => {
                    setSelectedClass(item);
                    applyHighlight("passenger_form", "Class selected. Add passenger details next.");
                  }}
                  className={`rounded-2xl border px-4 py-5 font-rail text-2xl font-black transition hover:-translate-y-0.5 ${
                    selectedClass === item
                      ? "border-[var(--brand-accent)] bg-[var(--brand-accent)] text-white shadow-lg shadow-red-950/30"
                      : "border-white/10 bg-white/5 text-white/75 hover:border-[var(--brand-gold)]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section data-highlight-id="passenger_form" className={cardClass(highlight === "passenger_form")}>
            <Step number="04" title="Passenger details" subtitle={`${selectedClass} class`} />
            <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_150px]">
              <Field fieldId="passenger-name" label="Full name" value={passengerName} onChange={setPassengerName} />
              <Field fieldId="passenger-age" label="Age" value={passengerAge} onChange={setPassengerAge} />
            </div>
            <button
              data-action-id="save-passenger-btn"
              onClick={() => applyHighlight("pay_button", "Passenger saved. Review the fare and pay when ready.")}
              className="mt-5 rounded-2xl border border-white/10 bg-white/9 px-5 py-3 text-sm font-black text-white transition hover:border-[var(--brand-gold)] hover:bg-white/14"
            >
              Save passenger
            </button>
          </section>

          <section className={cardClass(false)}>
            <Step number="05" title="Payment" subtitle="Demo checkout, no real charge" />
            <div className="mt-6 rounded-[1.4rem] border border-dashed border-[var(--brand-gold)]/40 bg-[var(--surface)]/72 p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white/55">Total fare</span>
                <strong className="font-rail text-4xl text-[var(--brand-gold)]">₹1,245</strong>
              </div>
              <p className="mt-2 text-xs font-bold text-white/36">No card is collected. This button only confirms the demo ticket.</p>
            </div>
            <button
              data-highlight-id="pay_button"
              data-action-id="pay-now-btn"
              onClick={completePayment}
              className={primaryButtonClass(highlight === "pay_button", "mt-5 w-full bg-emerald-600")}
            >
              Pay Now · ₹1,245
            </button>
          </section>

          <section data-highlight-id="ticket_confirmation" className={`${cardClass(highlight === "ticket_confirmation")} ${confirmed ? "" : "hidden"}`}>
            <div className="text-center">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-400/12 text-3xl text-emerald-300 ring-1 ring-emerald-300/30">✓</div>
              <h2 className="mt-4 font-rail text-4xl font-black">Booking confirmed!</h2>
              <p className="mt-2 text-white/58">PNR 2846910375 · {selectedTrain} · Coach B4</p>
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <form onSubmit={startCall} className="rounded-[2rem] border border-white/10 bg-[var(--card-bg)] p-6 shadow-2xl shadow-black/35">
            <div className="flex items-center gap-3">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--brand-accent)] font-rail text-2xl font-black text-white shadow-lg shadow-red-950/35">S</div>
              <div>
                <h2 className="font-rail text-2xl font-black">Call Saarthi</h2>
                <p className="text-xs font-bold text-white/48">English · हिंदी · Hinglish</p>
              </div>
            </div>
            <label className="mt-6 block text-sm font-black text-white/80">
              Your Indian mobile number
              <input
                data-field-id="user-phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="mt-2 h-14 w-full rounded-2xl border border-white/10 bg-[var(--surface)] px-4 text-white outline-none transition placeholder:text-white/24 focus:border-[var(--brand-gold)]"
                inputMode="tel"
              />
            </label>
            <label className="mt-4 flex gap-3 text-xs leading-5 text-white/48">
              <input
                data-field-id="call-consent"
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-1 accent-[var(--brand-accent)]"
              />
              <span>I consent to receive one automated AI demo call.</span>
            </label>
            <button
              data-action-id="call-saarthi-btn"
              disabled={callState === "connecting"}
              className="mt-5 h-14 w-full rounded-2xl bg-[var(--brand-accent)] font-black text-white shadow-lg shadow-red-950/25 transition hover:-translate-y-0.5 disabled:opacity-50"
            >
              {callState === "connecting" ? "Connecting..." : "Call my phone"}
            </button>
            <div className="mt-5 rounded-3xl border border-white/8 bg-[var(--surface)] p-4">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-[var(--brand-gold)]">
                <span className={`h-2.5 w-2.5 rounded-full ${callState === "live" ? "animate-pulse bg-emerald-400" : "bg-[var(--brand-gold)]"}`} />
                {callState}
              </div>
              <p className="mt-3 text-sm leading-6 text-white/68">{message}</p>
            </div>
            <button
              data-action-id="try-without-phone-btn"
              type="button"
              onClick={replay}
              className="mt-3 w-full rounded-2xl border border-white/10 px-4 py-3 text-sm font-black text-white/78 transition hover:border-[var(--brand-gold)] hover:text-white"
            >
              Try without a phone
            </button>
          </form>
          <p className="mt-4 px-3 text-center text-xs leading-5 text-white/34">
            Powered by Bolna + Cartesia. The payment is simulated and no card details are collected.
          </p>
        </aside>
      </section>

      {liveish ? (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-emerald-300/20 bg-[#07130d]/92 px-5 py-3 text-sm font-black text-emerald-100 shadow-2xl shadow-black/45 backdrop-blur-xl">
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-400" />
          </span>
          {callState === "live" ? "Saarthi is listening" : "Saarthi is connecting"}
        </div>
      ) : null}
    </main>
  );
}

function Step({ number, title, subtitle }: { number: string; title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-4">
      <span className="font-rail text-lg font-black text-[var(--brand-accent)]">{number}</span>
      <div>
        <h2 className="font-rail text-3xl font-black leading-none">{title}</h2>
        <p className="mt-1 text-sm text-white/45">{subtitle}</p>
      </div>
    </div>
  );
}

function Field({
  fieldId,
  label,
  value,
  onChange,
}: {
  fieldId: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="text-sm font-black text-white/76">
      {label}
      <input
        data-field-id={fieldId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 h-14 w-full rounded-2xl border border-white/10 bg-[var(--surface)]/80 px-4 font-medium text-white outline-none transition placeholder:text-white/24 focus:border-[var(--brand-gold)] focus:bg-[var(--surface)]"
      />
    </label>
  );
}

function TrainCard({
  train,
  selected,
  onSelect,
}: {
  train: typeof trains[number];
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      data-action-id={train.actionId}
      onClick={onSelect}
      className={`group relative overflow-hidden rounded-[1.35rem] border bg-[var(--surface)]/74 p-0 text-left transition hover:-translate-y-0.5 hover:border-[var(--brand-gold)]/70 ${
        selected ? "border-[var(--brand-accent)] shadow-lg shadow-red-950/25" : "border-white/10"
      }`}
    >
      <div className="absolute inset-y-0 left-0 w-2 bg-[var(--brand-primary)]" />
      <div className="grid gap-4 p-5 sm:grid-cols-[1fr_2fr_auto] sm:items-center">
        <div>
          <div className="inline-flex rounded-full bg-[var(--brand-gold)] px-3 py-1 text-[11px] font-black uppercase tracking-[0.12em] text-[#101010]">{train.badge}</div>
          <strong className="mt-3 block font-rail text-2xl font-black text-white">{train.name}</strong>
          <span className="mt-1 block font-mono text-xs text-white/36">#{train.number} · {fromToLabel()}</span>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <time className="font-mono text-3xl font-black text-white">{train.depart}</time>
          <div className="text-center">
            <span className="block h-px w-20 bg-white/18" />
            <span className="mt-2 block text-[11px] font-black uppercase tracking-[0.12em] text-white/38">{train.duration}</span>
            <span className="mt-1 block text-[var(--brand-gold)]">→</span>
          </div>
          <time className="text-right font-mono text-3xl font-black text-white">{train.arrive}</time>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/6 px-4 py-3 text-center">
          <span className="block text-[11px] font-black uppercase tracking-[0.12em] text-white/35">Fare</span>
          <strong className="font-rail text-2xl text-[var(--brand-gold)]">{train.fare}</strong>
        </div>
      </div>
    </button>
  );
}

function fromToLabel() {
  return "NDLS → MMCT";
}

function cardClass(active: boolean) {
  return `mb-5 scroll-mt-28 rounded-[2rem] border bg-[var(--card-bg)]/92 p-6 shadow-xl shadow-black/20 transition-all duration-500 ${active ? "saarthi-highlighted scale-[1.01]" : "border-[var(--card-border)]"}`;
}

function primaryButtonClass(active: boolean, colors: string) {
  return `h-14 rounded-2xl px-5 font-black text-white shadow-lg shadow-black/20 transition hover:-translate-y-0.5 ${colors} ${active ? "saarthi-highlighted" : ""}`;
}

function cssEscape(value: string) {
  const css = globalThis.CSS as { escape?: (input: string) => string } | undefined;
  return css?.escape?.(value) ?? value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}
