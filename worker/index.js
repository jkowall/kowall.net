// The site's Worker: one route, and the static files for everything else. ../wrangler.jsonc sets it up.
import { conditions } from "./conditions.js";
export default {
  fetch: (request, env, ctx) =>
    new URL(request.url).pathname === "/conditions.json" ? conditions(request, ctx) : env.ASSETS.fetch(request),
};
