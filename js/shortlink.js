const API =
  location.hostname === "localhost"
    ? "http://localhost:8001"
    : "https://shortlink-api.fastapicloud.dev";

const form = document.querySelector("#shorten-form");
const submitButton = form.querySelector("button");
const message = document.querySelector("#message");
const result = document.querySelector("#result");
const shortLink = document.querySelector("#short-link");
const expiry = document.querySelector("#expiry");
const copyButton = document.querySelector("#copy");

// Ask the API for a short link. Returns the response, whether it worked or not.
async function createLink(url, days) {
  return fetch(`${API}/v1/links`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, expires_in_days: days }),
  });
}

// Turn a failed response into a sentence for the visitor.
function errorMessage(response) {
  if (response.status === 422) {
    return "That link doesn't look right. It must start with http:// or https://.";
  }
  if (response.status === 429) {
    const seconds = response.headers.get("Retry-After");
    return `Too many links. Try again in ${seconds} seconds.`;
  }
  return `Something went wrong (${response.status}). Try again later.`;
}

// Put the new link on the page.
function showLink({ code, expires_at }) {
  const date = new Date(expires_at);
  shortLink.href = `${API}/${code}`;
  shortLink.textContent = shortLink.host + shortLink.pathname;
  expiry.textContent = `Works until ${date.toLocaleDateString("en", { dateStyle: "long" })}.`;
  result.hidden = false;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault(); // don't reload the page
  const fields = new FormData(form);
  submitButton.disabled = true;
  result.hidden = true;
  message.textContent = "Shortening…";
  try {
    const response = await createLink(
      fields.get("url"),
      Number(fields.get("days")),
    );
    if (response.ok) {
      showLink(await response.json());
      message.textContent = "Your short link is ready.";
    } else {
      message.textContent = errorMessage(response);
    }
  } catch (error) {
    console.error(error);
    message.textContent = "Can't reach the link service. Try again later.";
  } finally {
    submitButton.disabled = false;
  }
});

copyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(shortLink.href);
    message.textContent = "Copied.";
  } catch {
    message.textContent = "Couldn't copy. Select the link and copy it.";
  }
});

submitButton.disabled = false;
