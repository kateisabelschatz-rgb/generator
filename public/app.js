const form = document.getElementById("prompt-form");
const ideaInput = document.getElementById("idea");
const submitBtn = document.getElementById("submit-btn");
const statusEl = document.getElementById("status");
const resultsEl = document.getElementById("results");
const cardTpl = document.getElementById("card-tpl");

function showStatus(message, kind = "info") {
  statusEl.textContent = message;
  statusEl.className = `status ${kind}`;
  statusEl.hidden = false;
}

function clearStatus() {
  statusEl.hidden = true;
  statusEl.textContent = "";
}

function renderCard(index, pattern) {
  const node = cardTpl.content.firstElementChild.cloneNode(true);
  node.querySelector(".card-title").textContent = `Pattern ${index + 1}`;
  node.querySelector(".key-elements").textContent = pattern.key_elements;
  node.querySelector(".art-style").textContent = pattern.art_style;
  node.querySelector(".color-scheme").textContent = pattern.color_scheme;
  node.querySelector(".image-prompt").textContent = pattern.image_prompt;
  resultsEl.appendChild(node);
  return node;
}

async function renderImage(cardNode, prompt) {
  const wrap = cardNode.querySelector(".image-wrap");
  try {
    const res = await fetch("/api/generate-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    wrap.innerHTML = "";
    const img = document.createElement("img");
    img.src = data.image;
    img.alt = "Generated seamless pattern";
    wrap.appendChild(img);
  } catch (err) {
    wrap.innerHTML = "";
    const msg = document.createElement("div");
    msg.className = "image-placeholder error";
    msg.textContent = `Image failed: ${err.message}`;
    wrap.appendChild(msg);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const idea = ideaInput.value.trim();
  if (!idea) return;

  submitBtn.disabled = true;
  resultsEl.innerHTML = "";
  showStatus("Designing four pattern variations…");

  try {
    const res = await fetch("/api/generate-prompts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idea }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

    clearStatus();
    const patterns = data.patterns || [];
    const cards = patterns.map((p, i) => renderCard(i, p));

    // Fire all image generations in parallel
    await Promise.all(
      patterns.map((p, i) => renderImage(cards[i], p.image_prompt)),
    );
  } catch (err) {
    showStatus(`Couldn't generate prompts: ${err.message}`, "error");
  } finally {
    submitBtn.disabled = false;
  }
});
