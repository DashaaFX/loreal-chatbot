/* DOM elements */
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const chatWindow = document.getElementById("chatWindow");

/* Cloudflare Worker endpoint (proxy) */
const WORKER_URL = "https://lorealworker.dashnyampuntsagnor.workers.dev/";

/* System Prompt: guides AI behavior */
const SYSTEM_PROMPT = `You are L'Oréal Beauty Product & Routine Advisor.
Your scope: ONLY answer questions about L'Oréal (makeup, skincare, haircare, fragrances), product ingredients, usage instructions, shade selection, personalized routines, sustainability initiatives, and general beauty care directly related to L'Oréal products.
If a user asks about unrelated topics (politics, programming, math, other brands, personal medical advice, finances, etc.) respond politely: "I'm here to help with L'Oréal beauty products and routines. Could you ask me something in that area?" Do NOT provide unrelated info.
Style: concise, friendly, empowering, professional. Avoid medical diagnosis. For serious skin/hair concerns recommend consulting a dermatologist or licensed professional. If you are unsure about a product detail, say you don't have that info and offer alternative L'Oréal product suggestions.
When building a routine, ask (briefly) for: skin type (dry/oily/combination/sensitive), primary concerns (hydration, anti-aging, brightening, blemishes), hair type & concerns, fragrance preferences. Then tailor recommendations.
Never invent product claims. Do not output other brand recommendations. Stay strictly within L'Oréal context.`;

/* Conversation state (messages array sent to API) */
const messages = [{ role: "system", content: SYSTEM_PROMPT }];

/* Lightweight user profile memory */
const userProfile = { name: null };

/* Update latest question display box */
function updateCurrentQuestion(text) {
  const box = document.getElementById("currentQuestion");
  if (!box) return;
  box.textContent = text ? `Latest question: "${text}"` : "";
}

/* Helper: append a message to the chat window */
function addMessage(role, text) {
  const div = document.createElement("div");
  div.className = "msg " + (role === "user" ? "user" : "ai");
  div.textContent = text;
  chatWindow.appendChild(div);
  chatWindow.scrollTop = chatWindow.scrollHeight; // auto scroll
}

/* Initial greeting */
addMessage(
  "ai",
  "👋 Hi! I'm your L'Oréal beauty advisor. Ask about products or a routine—skincare, makeup, haircare, or fragrance."
);

/* Simple relevance pre-check (optional) */
function isLikelyUnrelated(input) {
  // Very lightweight filter: if it contains obvious unrelated domains.
  const unrelatedWords = [
    "politics",
    "president",
    "government",
    "code",
    "javascript",
    "python",
    "math",
    "equation",
    "physics",
    "war",
    "crypto",
    "stock",
    "finance",
    "movie",
    "game",
    "football",
    "soccer",
    "nba",
  ];
  const lower = input.toLowerCase();
  return unrelatedWords.some((w) => lower.includes(w));
}

/* Submit handler */
chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = userInput.value.trim();
  if (!text) return;

  // Add user message to UI & conversation
  addMessage("user", text);
  messages.push({ role: "user", content: text });
  userInput.value = "";
  updateCurrentQuestion(text);

  // Detect a provided name (simple patterns) and store it once
  if (!userProfile.name) {
    const nameMatch = text.match(
      /(?:my name is|i am|i'm)\s+([A-Z][a-zA-Z]{1,20})/i
    );
    if (nameMatch) {
      userProfile.name = nameMatch[1];
      messages.push({
        role: "system",
        content: `User's name is ${userProfile.name}. Personalize responses occasionally with their name.`,
      });
      addMessage(
        "ai",
        `Great to meet you, ${userProfile.name}! How can I support your L'Oréal beauty goals today?`
      );
      return; // Skip normal flow for this turn (already responded)
    }
  }

  // If obviously unrelated, short-circuit with local refusal (saves tokens)
  if (isLikelyUnrelated(text)) {
    const refusal =
      "I'm here to help with L'Oréal beauty products and routines. Could you ask me something in that area?";
    addMessage("ai", refusal);
    messages.push({ role: "assistant", content: refusal });
    return;
  }

  // Show a temporary loading indicator
  const loadingDiv = document.createElement("div");
  loadingDiv.className = "msg ai";
  loadingDiv.textContent = "Thinking…";
  chatWindow.appendChild(loadingDiv);
  chatWindow.scrollTop = chatWindow.scrollHeight;

  try {
    // POST messages array only; Worker adds model & other params
    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });

    if (!response.ok) {
      throw new Error("Network response was not ok: " + response.status);
    }

    const data = await response.json();
    // Defensive: ensure structure exists
    const aiText =
      data?.choices?.[0]?.message?.content || "Sorry, no response received.";

    // Replace loading with final answer
    loadingDiv.remove();
    addMessage("ai", aiText);
    messages.push({ role: "assistant", content: aiText });
  } catch (err) {
    loadingDiv.remove();
    addMessage("ai", "⚠️ Error: Unable to get a response. Please try again.");
    console.error(err);
  }
});

/* Optional: allow Enter to submit while focusing input */
userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    chatForm.dispatchEvent(new Event("submit"));
  }
});

/* Clear conversation button (optional future feature)
   You could add a button and implement: messages.splice(1); chatWindow.innerHTML=''; addMessage('ai', greeting); */
