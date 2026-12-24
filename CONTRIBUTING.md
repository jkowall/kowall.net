# Contributing

This is my personal website, so the words, the photos, and the facts about me are mine to change. Fixes to everything else are welcome. Read [AGENTS.md](AGENTS.md) before you change anything. Its rules bind people and AI assistants alike.

- **Report a wrong fact, a dead link, or something that looks broken** with the [issue forms](https://github.com/jkowall/kowall.net/issues/new/choose). Issues are public, so leave out personal information.
- **Report a problem in one of the dive apps** in that app's repository. The issue forms link to each one.
- **Report a security problem** privately, as [SECURITY.md](SECURITY.md) explains.
- **Send a pull request** for a fix. For anything larger, open an issue first so we agree on the approach before you build it.

## Set up and check

You need Node 24 (the version is in `.node-version`) and npm.

```bash
npm install
npm start
npm run check
npm test
```

The [README](README.md) says what each check covers and where everything is.

## Commits and pull requests

- Keep the change focused.
- Add a line under `Unreleased` in [CHANGELOG.md](CHANGELOG.md) for anything a visitor would notice.
- Write plain text without em dashes.
- Sign every commit (`git commit -S`). GitHub explains [how to set up signing](https://docs.github.com/en/authentication/managing-commit-signature-verification/signing-commits).
- I review and merge, and I have the final say on text and art.

## License and conduct

The code is licensed under the [Apache License 2.0](LICENSE). Under section 5 of that license, code you submit is licensed under the same terms, unless you state otherwise. The words and pictures are not covered: see [LICENSE-CONTENT.md](LICENSE-CONTENT.md). Everyone follows the [code of conduct](CODE_OF_CONDUCT.md).
