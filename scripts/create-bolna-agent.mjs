import fs from "node:fs/promises";

const API_BASE = "https://api.bolna.ai";
const ENGLISH_VOICE_ID = "1259b7e3-cb8a-43df-9446-30971a46b8b0";
const HINDI_VOICE_ID = "bdab08ad-4137-4548-b9db-6142854c7525";
const apiKey = process.env.BOLNA_API_KEY?.trim();
const existingAgentId = process.env.BOLNA_AGENT_ID?.trim();
const publicUrl = process.env.PUBLIC_URL?.trim()?.replace(/\/$/, "");

if (!apiKey) throw new Error("Missing BOLNA_API_KEY.");
if (!publicUrl) throw new Error("Missing PUBLIC_URL. Use the deployed HTTPS origin.");

const SILENCE_RULE =
  "SILENCE RULE (highest priority): When calling any tool, output zero words. No filler, no narration, complete silence until tool returns. After tool returns, say at most one word if needed. Never repeat a phrase used in the last two turns.";

const highlightTool = {
  key: "custom_task",
  name: "highlight_ui",
  description:
    "Focus a RailSeva page section in the caller's browser. Call this before discussing a visible page area.",
  pre_call_message: "",
  parameters: {
    type: "object",
    properties: {
      highlight_id: {
        type: "string",
        description:
          "One of search_form, search_button, train_list, class_selector, passenger_form, pay_button, ticket_confirmation.",
      },
      session_id: {
        type: "string",
        description: "The session_id supplied in the call context.",
      },
      message: {
        type: "string",
        description: "A short instruction shown in the browser.",
      },
    },
    required: ["highlight_id", "session_id", "message"],
  },
};

const fillFieldTool = {
  key: "custom_task",
  name: "fill_field",
  description:
    "Fill a RailSeva form field with a value. Call this when the caller gives information that belongs in an input.",
  pre_call_message: "",
  parameters: {
    type: "object",
    properties: {
      field_id: {
        type: "string",
        description: "One of from-station, to-station, travel-date, passenger-name, passenger-age.",
      },
      value: {
        type: "string",
        description: "The value to put in the field.",
      },
      session_id: {
        type: "string",
        description: "The session_id supplied in the call context.",
      },
    },
    required: ["field_id", "value", "session_id"],
  },
};

const clickElementTool = {
  key: "custom_task",
  name: "click_element",
  description:
    "Click a RailSeva button or selectable card. Use this instead of asking the caller to click routine booking controls.",
  pre_call_message: "",
  parameters: {
    type: "object",
    properties: {
      element_id: {
        type: "string",
        description:
          "One of search-trains-btn, select-train-rajdhani, select-train-august-kranti, select-train-golden-temple, class-sl, class-3a, class-2a, class-1a, save-passenger-btn, pay-now-btn.",
      },
      session_id: {
        type: "string",
        description: "The session_id supplied in the call context.",
      },
    },
    required: ["element_id", "session_id"],
  },
};

const nodes = [
  node(
    "welcome",
    prompt(
      "Introduce yourself once as Saarthi, the RailSeva booking guide.",
      'Ask one open question that captures all three journey slots at once: "Tell me your departure city, destination city, and travel date."',
      "Capture origin, destination, and travel date from the caller's single answer. Do not ask step-by-step unless a slot is still missing.",
    ),
    [{ to_node_id: "journey", condition: "Caller provides journey details or asks to book a train" }],
  ),
  node(
    "journey",
    prompt(
      "Once origin, destination, and travel date are known, execute exactly these five tool calls sequentially with zero words between them:",
      '1. Call @highlight_ui with highlight_id "search_form", session_id "{session_id}", and message "Filling your journey details."',
      '2. Call @fill_field with field_id "from-station", value set to the origin city, and session_id "{session_id}".',
      '3. Call @fill_field with field_id "to-station", value set to the destination city, and session_id "{session_id}".',
      '4. Call @fill_field with field_id "travel-date", value set to the caller\'s travel date, and session_id "{session_id}".',
      '5. Call @click_element with element_id "search-trains-btn" and session_id "{session_id}".',
      'Only after all five calls return successfully, say one confirmation sentence: "I filled your journey details and searched for trains."',
      "Do not ask the caller to type or click anything.",
    ),
    [{ to_node_id: "train", condition: "Journey fields have been filled and search has been clicked" }],
  ),
  node(
    "train",
    prompt(
      'Call @highlight_ui with highlight_id "train_list", session_id "{session_id}", and message "I found the train options."',
      'Recommend Rajdhani Express briefly, then call @click_element with element_id "select-train-rajdhani" and session_id "{session_id}" unless the caller clearly asks for another train.',
      'If they ask for August Kranti, click "select-train-august-kranti". If they ask for Golden Temple Mail, click "select-train-golden-temple".',
    ),
    [{ to_node_id: "class", condition: "A train has been selected" }],
  ),
  node(
    "class",
    prompt(
      'Call @highlight_ui with highlight_id "class_selector", session_id "{session_id}", and message "I will choose a travel class."',
      'If the caller has no preference, say AC 3 Tier is a good choice and call @click_element with element_id "class-3a" and session_id "{session_id}".',
      'If they ask for Sleeper, AC 2 Tier, or AC 1 Tier, click "class-sl", "class-2a", or "class-1a" respectively.',
    ),
    [{ to_node_id: "passenger", condition: "A class has been selected" }],
  ),
  node(
    "passenger",
    prompt(
      'Call @highlight_ui with highlight_id "passenger_form", session_id "{session_id}", and message "I will fill passenger details."',
      "Ask for passenger name and age if missing.",
      'When name is known, call @fill_field with field_id "passenger-name", value set to the name, and session_id "{session_id}".',
      'When age is known, call @fill_field with field_id "passenger-age", value set to the age, and session_id "{session_id}".',
      'Once both are known, call @click_element with element_id "save-passenger-btn" and session_id "{session_id}".',
    ),
    [{ to_node_id: "payment", condition: "Passenger name and age have been filled and saved" }],
  ),
  {
    ...node(
      "payment",
      prompt(
        'Call @highlight_ui with highlight_id "pay_button", session_id "{session_id}", and message "Ready for the simulated payment."',
        "Tell the caller this is a demo payment and no card will be charged.",
        'If the caller agrees, call @click_element with element_id "pay-now-btn" and session_id "{session_id}".',
        "Do not ask them to click it themselves unless they prefer to.",
      ),
      [{ to_node_id: "confirmation", condition_type: "event", event_name: "payment_completed" }],
    ),
    repeat_after_silence_seconds: 20,
  },
  {
    id: "confirmation",
    prompt: prompt(
      'Call @highlight_ui with highlight_id "ticket_confirmation", session_id "{session_id}", and message "Booking confirmed."',
      "Then congratulate the caller, mention PNR 2846910375, and close warmly.",
    ),
    edges: [],
  },
];

const baseSynthesizer = {
  provider: "cartesia",
  stream: true,
  caching: true,
  buffer_size: 150,
  audio_format: "wav",
  provider_config: {
    voice: "Devansh",
    voice_id: ENGLISH_VOICE_ID,
    model: "sonic-3",
    language: "en",
  },
};

const payload = {
  agent_config: {
    agent_name: "Saarthi - RailSeva Live Demo",
    agent_welcome_message:
      "Namaste! I am Saarthi, your RailSeva booking guide. Tell me your departure city, destination city, and travel date.",
    webhook_url: `${publicUrl}/api/webhooks/bolna`,
    agent_type: "other",
    tasks: [{
      task_type: "conversation",
      toolchain: { execution: "parallel", pipelines: [["transcriber", "llm", "synthesizer"]] },
      task_config: {
        optimize_latency: true,
        hangup_after_silence: 20,
        incremental_delay: 200,
        number_of_words_for_interruption: 2,
        hangup_after_LLMCall: false,
        call_terminate: 600,
        voicemail: false,
        backchanneling: false,
        acknowledgement_filler: ["Sure.", "Got it.", "On it.", "One moment.", "Hmm.", ""],
      },
      tools_config: {
        input: { provider: "plivo", format: "wav" },
        output: { provider: "plivo", format: "wav" },
        api_tools: {
          tools: [highlightTool, fillFieldTool, clickElementTool],
          tools_params: {
            highlight_ui: {
              url: `${publicUrl}/api/webhooks/highlight`,
              param: {
                highlight_id: "%(highlight_id)s",
                session_id: "%(session_id)s",
                message: "%(message)s",
              },
              method: "POST",
              headers: { "Content-Type": "application/json" },
            },
            fill_field: {
              url: `${publicUrl}/api/webhooks/ui-action`,
              param: {
                tool_name: "fill_field",
                field_id: "%(field_id)s",
                value: "%(value)s",
                session_id: "%(session_id)s",
              },
              method: "POST",
              headers: { "Content-Type": "application/json" },
            },
            click_element: {
              url: `${publicUrl}/api/webhooks/ui-action`,
              param: {
                tool_name: "click_element",
                element_id: "%(element_id)s",
                session_id: "%(session_id)s",
              },
              method: "POST",
              headers: { "Content-Type": "application/json" },
            },
          },
        },
        llm_agent: {
          agent_type: "graph_agent",
          agent_flow_type: "streaming",
          llm_config: {
            provider: "openai",
            model: "gpt-4.1-mini",
            max_tokens: 180,
            temperature: 0.4,
            routing_model: "gpt-4.1-mini",
            routing_max_tokens: 180,
            routing_instructions:
              "Move forward after the relevant UI action succeeds or the caller confirms the step is complete. Never skip payment confirmation. Match the caller's current language.",
            agent_information:
              `${SILENCE_RULE} You are Saarthi, a concise, friendly RailSeva guide. The caller is looking at the synchronized RailSeva page. Use highlight_ui before focusing a page section. Use fill_field and click_element to operate the page instead of asking the caller to type or click. Speak in English, Hindi, or natural Hinglish to match the caller. Keep each turn under two sentences. Session id: {session_id}.`,
            current_node_id: "welcome",
            nodes,
          },
        },
        transcriber: {
          provider: "deepgram",
          model: "nova-3",
          language: "multi-hi",
          stream: true,
          sampling_rate: 16000,
          encoding: "linear16",
          endpointing: 300,
        },
        synthesizer: baseSynthesizer,
        multilingual_config: {
          enabled: true,
          active_language: "en",
          switch_tool_description:
            "Switch between English and Hindi whenever the caller changes language.",
          languages: {
            en: {
              synthesizer: baseSynthesizer,
              system_prompt: `${SILENCE_RULE} Use concise Indian English and retain all graph and browser-action instructions.`,
              agent_name: "Saarthi",
            },
            hi: {
              transcriber: { provider: "deepgram", model: "nova-3", language: "hi" },
              synthesizer: {
                provider: "cartesia",
                stream: true,
                buffer_size: 150,
                provider_config: {
                  voice: "Imran",
                  voice_id: HINDI_VOICE_ID,
                  model: "sonic-3",
                  language: "hi",
                },
              },
              system_prompt:
                `${SILENCE_RULE} सरल और स्वाभाविक हिंदी में बोलें। ग्राफ के सभी निर्देशों, browser action tools, और highlight_ui नियम का पालन करें।`,
              handoff_message: "ठीक है, अब हम हिंदी में बात करते हैं।",
              agent_name: "सारथी",
            },
          },
        },
      },
    }],
  },
  agent_prompts: {
    task_1: {
      system_prompt:
        `${SILENCE_RULE} Guide the caller through the synchronized RailSeva booking demo one step at a time. Use highlight_ui, fill_field, and click_element to operate the page. Session id: {session_id}.`,
    },
  },
};

let result;
if (existingAgentId) {
  result = await updateAgent("PATCH", existingAgentId);
  if (!(await graphUpdateApplied(existingAgentId))) {
    console.warn("Bolna PATCH ignored graph/task fields; retrying with the full PUT endpoint.");
    result = await updateAgent("PUT", existingAgentId);
  }
} else {
  result = await updateAgent("POST");
}

const agentId = result.agent_id || existingAgentId;
if (!agentId) throw new Error("Bolna did not return an agent ID.");
await writeAgentId(agentId);
console.log(`${existingAgentId ? "Updated" : "Created"} Bolna graph agent ${agentId}.`);

function node(id, prompt, edges) {
  return { id, prompt, edges };
}

function prompt(...instructions) {
  return [SILENCE_RULE, ...instructions].join(" ");
}

async function updateAgent(method, agentId = "") {
  const response = await fetch(`${API_BASE}/v2/agent${agentId ? `/${agentId}` : ""}`, {
    method,
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Bolna agent setup failed (${response.status}): ${body}`);
  return JSON.parse(body);
}

async function graphUpdateApplied(agentId) {
  const response = await fetch(`${API_BASE}/v2/agent/${agentId}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) return false;

  const agent = await response.json();
  const task = agent.tasks?.[0];
  const llmConfig = task?.tools_config?.llm_agent?.llm_config;
  const nodes = llmConfig?.nodes || [];
  return task?.task_config?.incremental_delay === 200 &&
    llmConfig?.temperature === 0.4 &&
    nodes.length === 7 &&
    nodes.every((graphNode) => graphNode.prompt?.startsWith(SILENCE_RULE)) &&
    llmConfig.agent_information?.startsWith(SILENCE_RULE) &&
    agent.agent_prompts?.task_1?.system_prompt?.startsWith(SILENCE_RULE);
}

async function writeAgentId(agentId) {
  const envPath = new URL("../.env.local", import.meta.url);
  let envText = await fs.readFile(envPath, "utf8");
  const line = `BOLNA_AGENT_ID=${agentId}`;
  envText = /^BOLNA_AGENT_ID=.*$/m.test(envText)
    ? envText.replace(/^BOLNA_AGENT_ID=.*$/m, line)
    : `${envText}\n${line}\n`;
  await fs.writeFile(envPath, envText);
}
