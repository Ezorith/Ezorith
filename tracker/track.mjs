/* Gets the numbers for the profile README, and draws them as pictures in GitHub's own font and colors.
   node tracker/track.mjs          only changes the files here
   node tracker/track.mjs --push   gets the newest version first, then commits and pushes what changed
   A service that doesn't answer keeps its last number (numbers.json). See tracker/README.md. */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url)), push = process.argv.includes("--push");
const read = (file) => JSON.parse(readFileSync(ROOT + file, "utf8"));
const git = (...args) => execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8" }).trim();
const log = (text) => console.log(`${new Date().toISOString()} ${text}`);

if (push) git("pull", "--ff-only", "--quiet");

/* ---- Numbers ---- */
const settings = read("tracker/settings.json"), numbers = read("tracker/numbers.json");

async function get(url) {
  const answer = await fetch(url, { headers: { accept: "application/json", "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000) });
  if (!answer.ok) throw new Error(`it answered ${answer.status}`);
  return answer.json();
}
const SOURCES = {
  duolingo: async (name) => (await get(`https://www.duolingo.com/2017-06-30/users?username=${encodeURIComponent(name)}&fields=users%7Bstreak%7D`)).users[0].streak,
  async credly(name) {
    let count = 0;
    for (let page = 1, pages = 1; page <= pages; page++) {
      const { data, metadata } = await get(`https://www.credly.com/users/${encodeURIComponent(name)}/badges.json?page=${page}`);
      count += data.filter((b) => b.state === "accepted" && !(Date.parse(b.expires_at_date) < Date.now())).length;
      pages = metadata.total_pages;
    }
    return count;
  },
};
let failed = 0;
await Promise.all(Object.entries(SOURCES).map(async ([id, count]) => {
  if (!settings[id]) return;
  try {
    const n = await count(settings[id]);
    if (!Number.isInteger(n) || n < 0) throw new Error(`"${n}" isn't a count`);
    numbers[id] = n;
    log(`${id}: ${n}`);
  } catch (err) {
    failed++;
    log(`${id} failed, so it stays ${numbers[id] ?? "hidden"}: ${err.message}`);
  }
}));

/* ---- Pictures ---- */
// The portfolio's own icons (js/icons.js there)
const ICONS = {
  duolingo: [
    "..#.........", "..#######...", "..#########.", "..#########.", "..#########.", "..#########.",
    "..##..#####.", "..#.........", "..#.........", "..#.........", ".###........", "#####......."],
  tryhackme: [
    "...######...", "..########..", ".##########.", ".##########.", ".#..####..#.", ".#..####..#.",
    ".#..####..#.", ".####..####.", "..########..", "..#.#..#.#..", "..#.#..#.#..", "...######..."],
  credly: [
    "............", ".....##.....", "...######...", ".##########.", "############", ".##########.",
    "...######.#.", "..#..##..##.", "..##....###.", "..########.#", "...######..#", "............"],
  discord: [
    "............", ".##########.", "############", "############", "##.##.##.###", "############",
    "############", ".##########.", "..###.......", "..##........", "..#.........", "............"],
  xbox: [
    "............", "............", "..###..###..", ".##########.", "###.######.#", "##...###.#.#",
    "###.######.#", "############", "####....####", "###......###", ".#........#.", "............"],
};

const THEMES = {
  dark: { text: "#f0f6fc", muted: "#9198a1", line: "#3d444d", accent: "#4493f8" },
  light: { text: "#1f2328", muted: "#59636e", line: "#d1d9e0", accent: "#0969da" },
};
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif";
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const show = (v) => (typeof v === "number" ? v.toLocaleString("en-US") : String(v));

const icon = (id, x, y, color) => `<path fill="${color}" d="${ICONS[id].flatMap((row, j) => [...row].map((c, i) => (c === "#" ? `M${x + i * 2} ${y + j * 2}h2v2h-2z` : ""))).join("")}"/>`;
const text = (s, x, y, size, color, weight = 400) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}">${escape(s)}</text>`;
const picture = (w, h, inside) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><g font-family="${FONT}">${inside}</g></svg>\n`;

const files = {}, { tryhackme: thm, xbox } = settings, COLUMN = 146;   // two next to each other fit on a phone
/** A picture for each of GitHub's themes, and the link around them. */
function linked(id, url, alt, draw) {
  for (const [name, theme] of Object.entries(THEMES)) files[`${id}-${name}.svg`] = draw(theme);
  return `<a href="${escape(url)}"><picture><source media="(prefers-color-scheme: light)" srcset="stats/${id}-light.svg"><img src="stats/${id}-dark.svg" alt="${escape(alt)}"></picture></a>`;
}

const row = [
  { id: "duolingo", name: "Duolingo", value: numbers.duolingo, unit: "day streak", url: `https://www.duolingo.com/profile/${settings.duolingo}` },
  { id: "tryhackme", name: "TryHackMe", value: thm.ranking, unit: "ranking", url: `https://tryhackme.com/p/${encodeURIComponent(thm.name)}` },
  { id: "credly", name: "Credly", value: numbers.credly, unit: "badges", url: `https://www.credly.com/users/${settings.credly}` },
  { id: "xbox", name: "Xbox", value: xbox.gamerscore, unit: "gamerscore", url: `https://www.xbox.com/play/user/${encodeURIComponent(xbox.name)}` },
  { id: "discord", name: "Discord", value: settings.discord && "Message me", unit: "opens Discord", link: true, url: `https://discord.com/users/${settings.discord}` },
].filter((c) => c.value || c.value === 0).map(({ id, name, value, unit, url, link }) => linked(id, url, `${name}: ${show(value)}${link ? "" : ` ${unit}`}`,
  (t) => picture(COLUMN, 106, `<path d="M.5 4v88" stroke="${t.line}"/>` + icon(id, 14, 4, t.accent) + text(name, 46, 21, 14, t.muted)
    + text(show(value), 14, 60, 23, link ? t.accent : t.text, 600) + text(unit, 14, 84, 14, t.muted))));

/* ---- Files ---- */
mkdirSync(ROOT + "stats", { recursive: true });
for (const old of readdirSync(ROOT + "stats")) if (!files[old]) rmSync(`${ROOT}stats/${old}`);
for (const [name, svg] of Object.entries(files)) writeFileSync(`${ROOT}stats/${name}`, svg);
writeFileSync(ROOT + "tracker/numbers.json", JSON.stringify(numbers, null, 2) + "\n");
const START = "<!-- stats: written by tracker/track.mjs -->", END = "<!-- /stats -->", page = readFileSync(ROOT + "README.md", "utf8").replaceAll("\r\n", "\n");
const from = page.indexOf(START), to = page.indexOf(END);
if (from < 0 || to < from) throw new Error("README.md has lost the two comments that mark where the stats go");
writeFileSync(ROOT + "README.md", `${page.slice(0, from + START.length)}\n<p>${row.join("")}</p>\n${page.slice(to)}`);

if (push) {
  git("add", "--", "README.md", "stats", "tracker/numbers.json");
  if (git("diff", "--cached", "--name-only")) {
    // Not the owner's name, so these don't count as contributions
    git("-c", "user.name=Stats tracker", "-c", "user.email=stats-tracker@localhost", "commit", "--quiet", "-m", "Update the stats");
  }
  if (git("rev-list", "@{u}..HEAD")) { git("push", "--quiet"); log("published"); } else log("nothing changed");
}
process.exitCode = failed ? 1 : 0;
