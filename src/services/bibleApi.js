const API_BASE = "https://bible-api.deno.dev/api/read/rv1960";

function normalizeBook(book = "") {
  return String(book)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function extractVerseText(payload) {
  if (!payload) return "";

  if (typeof payload === "string") return payload;

  if (payload.text) return payload.text;
  if (payload.verse) return payload.verse;
  if (payload.content) return payload.content;

  if (Array.isArray(payload)) {
    return payload
      .map((item) => item.text || item.verse || item.content || item.value || "")
      .filter(Boolean)
      .join(" ");
  }

  if (Array.isArray(payload.verses)) {
    return payload.verses
      .map((item) => item.text || item.verse || item.content || item.value || "")
      .filter(Boolean)
      .join(" ");
  }

  if (payload.data) return extractVerseText(payload.data);

  return "";
}

export async function fetchVerseText(bible) {
  if (!bible?.book || !bible?.chapter || !bible?.verses) {
    return { ok: false, text: "", source: "fallback" };
  }

  const book = normalizeBook(bible.book);
  const url = `${API_BASE}/${book}/${bible.chapter}/${bible.verses}`;

  try {
    const response = await fetch(url, { headers: { Accept: "application/json" } });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = await response.json();
    const text = extractVerseText(payload).trim();

    if (!text) {
      throw new Error("La API respondió sin texto legible.");
    }

    return { ok: true, text, source: "rv1960-api" };
  } catch (error) {
    console.warn("No se pudo cargar el texto bíblico desde la API:", error);
    return { ok: false, text: "", source: "fallback" };
  }
}
