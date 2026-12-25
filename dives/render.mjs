// render(log, page) puts the chart, the map, and the table of src/dives.json into src/dives.html. build.mjs calls it.
// The map is 1.96 degrees of latitude wide and 2.45 high, from 27.2 N, 80.75 W, in an 800 by 1000 drawing.
const WEST = -80.75;
const NORTH = 27.2;
const WIDTH = 1.96 / Math.cos((26 * Math.PI) / 180);
const HEIGHT = 2.45;
export const UNKNOWN = "Area not recorded";

// Rounded points just off each town. They say which stretch of coast an area is, and are never the position of a dive.
const POINTS = {
  "Hobe Sound": [27.07, -80.05],
  Jupiter: [26.93, -80.02],
  "Palm Beach": [26.71, -79.99],
  "Boynton Beach": [26.53, -80.02],
  "Deerfield Beach and Boca Raton": [26.33, -80.05],
  "Fort Lauderdale and Pompano Beach": [26.17, -80.07],
  Miami: [25.76, -80.09],
  "Key Largo": [25.06, -80.36],
  Islamorada: [24.9, -80.57],
};

// The coast, from Natural Earth's 1:10m land, which is in the public domain.
const COAST =
  "M-20 1020L-20 -20L194 -20L203 1L203 8L199 0L195 -4L181 -8L173 -12L170 -14L168 -16L165 -18L160 -17L162 -14L171 -4L174 -2L179 1L183 3L191 0L194 -1L208 15L210 20L220 25L223 32L224 38L234 56L240 78L248 92L248 97L245 102L241 103L238 103L234 106L234 108L238 110L245 113L249 116L252 120L261 158L261 169L256 176L256 178L260 185L263 198L264 250L261 262L256 263L252 318L249 331L248 336L248 351L248 358L245 363L247 372L238 433L234 445L228 449L228 453L234 462L228 582L226 582L226 564L228 546L228 535L227 530L223 530L210 548L208 562L203 573L203 591L198 598L194 600L190 600L187 600L183 604L182 608L181 617L173 635L162 646L161 653L161 673L158 680L153 689L149 697L149 704L150 713L152 715L154 717L156 719L153 724L150 733L153 735L157 738L161 742L160 746L146 758L131 777L128 780L128 784L127 788L120 795L120 799L119 808L123 813L128 818L128 822L123 817L115 807L109 805L109 799L104 799L96 803L92 808L100 809L107 813L111 819L112 827L109 827L108 818L103 813L96 812L90 816L88 813L87 811L84 809L82 808L83 806L84 804L86 803L90 802L90 800L88 799L87 797L83 797L67 797L62 799L58 806L57 815L53 821L47 819L49 818L50 816L37 819L34 820L35 824L37 827L37 830L34 833L31 833L26 830L22 832L14 839L10 839L4 839L-2 837L-6 833L-7 835L-8 837L-8 839L-11 837L-12 837L-13 835L-16 833L-17 836L-19 837L-20 837L-20 1020ZM157 797L145 814L141 824L142 830L142 833L113 863L109 865L104 864L103 868L99 877L96 882L84 892L71 910L63 918L55 919L54 914L58 912L63 910L67 908L71 895L74 892L79 891L82 889L87 881L96 871L99 866L98 861L105 859L109 857L112 852L111 850L111 848L112 848L115 850L116 845L115 841L109 839L104 841L107 834L124 838L131 820L144 805L148 797L146 790L144 788L141 786L140 782L142 779L154 776L158 773L169 758L175 754L183 757L182 759L181 761L179 762L178 763L175 766L173 770L170 775L170 779L169 783ZM206 -20L214 1L215 11L210 -1L203 -10L201 -20ZM206 702L204 711L201 719L195 728L190 733L189 733L187 733L193 728L197 722L202 698L203 696L206 695L207 697L206 699ZM215 624L211 623L208 620L208 615L212 612L211 611L210 610L208 609L208 606L211 605L212 603L214 601L215 598L218 598L218 621ZM544 678L545 682L544 678ZM536 670L536 668L540 673L540 675ZM18 946L18 948L14 953L12 955L6 959L4 959L5 956L8 954L10 952ZM551 582L552 586L553 595L552 598L551 596L549 597L544 599L544 595L547 589L545 587L540 592L537 595L535 598L535 604L539 607L544 609L548 613L547 615L536 613L532 613L531 611L532 605L535 597L539 589L547 583ZM-20 963L-19 962L-19 966L-19 968L-19 969L-16 967L-13 967L-13 969L-15 970L-16 972L-19 976L-20 976ZM46 924L49 922L49 923L49 924L46 929L38 937L34 939ZM792 271L786 275L778 279L771 284L768 287L760 287L757 289L742 287L727 283L718 274L702 264L664 224L647 209L643 203L647 203L650 205L652 206L655 209L702 239L713 254L721 253L726 251L738 257L747 257L755 253L763 248L767 245L772 243L775 241L776 238L780 234L782 229L787 224L792 215L799 211L797 206L788 200L774 198L776 193L786 181L788 176L791 159L797 164L804 172L809 181L811 188L819 192L820 193L820 256L817 257L811 259L800 269Z";

// Two names are too long for the map on a phone. The table has them in full.
const SHORT = {
  "Deerfield Beach and Boca Raton": "Deerfield, Boca Raton",
  "Fort Lauderdale and Pompano Beach": "Fort Lauderdale, Pompano",
};

const dives = (n) => `${n} ${n === 1 ? "dive" : "dives"}`;
const percent = (part) => `${(part * 100).toFixed(1)}%`;

function chart(log) {
  const most = Math.max(...Object.values(log.byYear));
  return Object.entries(log.byYear)
    .map(([year, all]) => {
      const loop = log.rebreatherByYear[year];
      const part = (n, name) =>
        n
          ? `<i class="${name}" aria-hidden="true" style="--part:${(n / most).toFixed(4)}">${name === "loop" ? n : ""}</i>`
          : "";
      return (
        `<li><button type="button" data-year="${year}" aria-pressed="false">` +
        `<small class="vh">${year}: ${dives(all)}, ${loop} on a rebreather</small><b aria-hidden="true">${all}</b>${part(all - loop, "open-circuit")}${part(loop, "loop")}<span aria-hidden="true">${year}</span></button></li>`
      );
    })
    .join("");
}

function map(log) {
  const most = Math.max(...log.areas.map((a) => a.dives));
  return log.areas
    .filter((a) => a.area !== UNKNOWN)
    .map((a) => {
      if (!POINTS[a.area]) throw new Error(`dives/render.mjs has no point on the map for "${a.area}"`);
      const [lat, lon] = POINTS[a.area];
      const at = `left:${percent((lon - WEST) / WIDTH)};top:${percent((NORTH - lat) / HEIGHT)}`;
      return (
        `<li style="${at};--size:${Math.sqrt(a.dives / most).toFixed(4)}" data-years='${JSON.stringify(a.byYear)}' data-most="${most}">` +
        `<i></i><span><b>${a.dives}</b> ${SHORT[a.area] ?? a.area}</span></li>`
      );
    })
    .join("");
}

function table(log) {
  const years = Object.keys(log.byYear);
  const row = (name, a) =>
    `<tr><th scope="row">${name}</th>${years.map((y) => `<td>${a.byYear[y] ?? 0}</td>`).join("")}` +
    `<td>${a.dives}</td><td>${a.rebreather}</td><td>${a.days}</td><td>${a.hours}</td></tr>`;
  const head = ["Area", ...years, "Dives", "Rebreather", "Days", "Hours"]
    .map((h) => `<th scope="col">${h}</th>`)
    .join("");
  return (
    `<thead><tr>${head}</tr></thead><tbody>${log.areas.map((a) => row(a.area, a)).join("")}</tbody>` +
    `<tfoot>${row("All of Florida", log)}</tfoot>`
  );
}

export function render(log, page) {
  const unknown = log.areas.find((a) => a.area === UNKNOWN) ?? { dives: 0, byYear: {} };
  return page
    .replace("<!--chart-->", () => chart(log))
    .replace("<!--map-->", () => map(log))
    .replace("<!--coast-->", () => COAST)
    .replace("<!--table-->", () => table(log))
    .replace("<!--unknown-->", () => `<span data-unknown='${JSON.stringify(unknown.byYear)}'>${unknown.dives}</span>`)
    .replaceAll("<!--days-->", log.days)
    .replaceAll("<!--hours-->", log.hours)
    .replaceAll("<!--through-->", log.through);
}
