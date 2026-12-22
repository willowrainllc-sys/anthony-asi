// Image generation chain benchmarked Dec 22 2026, same as Anthony/Freechat:
// HF token FLUX/SDXL -> Pollinations key uncensored/FLUX -> keyless Sana
// (768px, 1/45s per network, 402 retried) -> AI Horde anonymous SDXL.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function send(res: any, code: number, obj: any) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(obj));
}
async function body(req: any) {
  if (req.body) return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  try { return JSON.parse(Buffer.concat(chunks).toString() || "{}"); } catch { return {}; }
}
export default async function handler(req: any, res: any) {
  if (req.method === "OPTIONS") return send(res, 200, { ok: true });
  if (req.method !== "POST") return send(res, 405, { ok: false, error: "POST only" });
  const { prompt = "", size = 1024 } = await body(req);
  const clean = String(prompt).slice(0, 1500);
  if (!clean) return send(res, 400, { ok: false, error: "prompt required" });
  if (/\b(child|children|kid|kids|minor|underage|teen|teenager|loli|shota)\b/i.test(clean))
    return send(res, 400, { ok: false, error: "Image prompts must be adults only (18+)." });
  const errors: string[] = [];
  const hf = process.env.HUGGINGFACE_API_KEY || process.env.HF_TOKEN || "";
  if (hf) {
    for (const model of ["black-forest-labs/FLUX.1-schnell", "black-forest-labs/FLUX.1-dev", "stabilityai/stable-diffusion-xl-base-1.0"]) {
      try {
        const r = await fetch("https://router.huggingface.co/v1/images/generations", {
          method: "POST",
          headers: { Authorization: `Bearer ${hf}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model, prompt: clean, response_format: "b64_json", width: size, height: size }),
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const p: any = await r.json();
        const b64 = p?.data?.[0]?.b64_json;
        if (b64) return send(res, 200, { ok: true, model, dataUrl: `data:image/png;base64,${b64}` });
        throw new Error("no image");
      } catch (e: any) { errors.push(`${model}: ${e.message}`); }
    }
  }
  const poll = process.env.POLLINATIONS_API_KEY || "";
  if (poll) {
    for (const model of ["community/vendouple/uncensored-image-v2", "community/vendouple/anima", "black-forest-labs/flux.1.1-pro", "tongyi-mai/z-image-turbo"]) {
      try {
        const r = await fetch(`https://gen.pollinations.ai/image/${encodeURIComponent(clean)}?model=${encodeURIComponent(model)}&width=${size}&height=${size}&nologo=true`, { headers: { Authorization: `Bearer ${poll}` } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const ct = r.headers.get("content-type") || "image/png";
        const buf = Buffer.from(await r.arrayBuffer());
        return send(res, 200, { ok: true, model: `${model} (Pollinations)`, dataUrl: `data:${ct};base64,${buf.toString("base64")}` });
      } catch (e: any) { errors.push(`${model}: ${e.message}`); }
    }
  }
  const dim = Math.min(size, 768);
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(clean)}?model=sana&width=${dim}&height=${dim}&nologo=true&enhance=true&seed=${(Date.now() + attempt) % 100000}`);
    if (r.ok && (r.headers.get("content-type") || "").startsWith("image/")) {
      const buf = Buffer.from(await r.arrayBuffer());
      return send(res, 200, { ok: true, model: "sana (free public)", dataUrl: `data:${r.headers.get("content-type")};base64,${buf.toString("base64")}` });
    }
    errors.push(`sana HTTP ${r.status}`);
    if (r.status === 402 && attempt < 2) await sleep(16000); else break;
  }
  return send(res, 502, { ok: false, error: `No image model could run. ${errors[0] || ""}` });
}
