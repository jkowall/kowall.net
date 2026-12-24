# Security policy

## Report a problem privately

Open the repository's **Security** tab and choose **Report a vulnerability**, or go to [the report form](https://github.com/jkowall/kowall.net/security/advisories/new). Please don't open a public issue for a security problem.

Say what you found, how to reproduce it, the page address, and your browser and device.

## What to report this way

- A way to run script in the site's pages.
- A gap in the content security policy or the other headers in `public/_headers`.
- A way to make the Worker in `worker/` do anything except answer with NOAA's readings.
- A vulnerable dependency that affects the built site.

For a problem in one of the dive apps, use that app's repository.

Fixes go to `main`.
