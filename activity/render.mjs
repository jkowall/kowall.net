// render(activity) returns the finished HTML for the block. build.mjs calls it, so the page needs no script.
// Nothing here goes out of date: past years are final, and the latest year says "more than", which stays true as it grows.
const floor = (n) => (n > 10 ? Math.floor((n - 1) / 10) * 10 : n); // 292 becomes 290, and 290 becomes 280.
const say = (n) => (n > 10 ? `more than ${floor(n).toLocaleString("en-US")}` : n);
const search = (type, q, words) =>
  `<a href="https://github.com/search?type=${type}&amp;s=updated&amp;q=${encodeURIComponent(q)}">${words}</a>`;

export function render({ jaeger, opensearch }) {
  const years = jaeger.filter((y, i) => i < jaeger.length - 1 || y.reviewed + y.wrote >= 10); // A new year joins once it has something to show.
  const latest = years.at(-1),
    main = years.findLast((y) => y.reviewed >= 50) ?? latest;
  const value = (y, k) => (y === latest ? floor(y[k]) : y[k]),
    most = Math.max(...years.flatMap((y) => [value(y, "reviewed"), value(y, "wrote")]));
  const bar = (y, k) =>
    `<span class="${k}"><i style="--part:${(value(y, k) / most).toFixed(4)}"></i>${value(y, k).toLocaleString("en-US")}${y === latest && y[k] > 10 ? "+" : ""}<span class="vh"> ${k === "wrote" ? "written" : k}</span></span>`;
  const words = (k) => (main === latest ? say(main[k]) : main[k].toLocaleString("en-US"));
  return `<div class="in lately">
  <div>
    <h3>My work on Jaeger, year by year</h3>
    <p>I review a lot of code. In ${main.year}, Jaeger merged ${words("reviewed")} pull requests I reviewed and ${words("wrote")} I wrote.</p>
    <p>In OpenSearch I mostly join the discussion. I've commented on ${say(opensearch.discussed)} ${search("issues", "is:issue org:opensearch-project commenter:jkowall -author:jkowall", "issues and proposals from other people")}.</p>
  </div>
  <div class="years">
    <p class="key" aria-hidden="true"><b class="reviewed">I reviewed</b><b class="wrote">I wrote</b></p>
    <ul>${years
      .toReversed()
      .map((y) => `<li><b>${y.year}</b>${bar(y, "reviewed")}${bar(y, "wrote")}</li>`)
      .join("")}</ul>
    <p class="small">Merged pull requests, not counting reviews of dependency bots. See the latest ${search("pullrequests", "is:pr org:jaegertracing reviewed-by:jkowall -author:jkowall", "I reviewed")} and ${search("pullrequests", "is:pr org:jaegertracing author:jkowall", "I wrote")}.</p>
  </div>
</div>`;
}
