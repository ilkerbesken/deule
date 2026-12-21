# Deule – Learn German with Stories

**Deule** is a free, installable web app for learning German at upper-intermediate level (CEFR **B2**) through short, original stories. Every story is built around one grammar topic and comes with tap-to-translate words, vocabulary practice and exercises.

🌐 **Live app:** <https://ilkerbesken.github.io/deule/>

## Why Deule?

Grammar sticks best when you meet it in context. Deule pairs each grammar topic with short, everyday stories (neighbours, school, work, family, life between two cultures) written at B2 level. You read the story, tap any word you don't know, and see its meaning in your own language right away, without leaving the page. Each story then walks you through the grammar point it uses, the key vocabulary and a set of exercises.

Words you save go into a personal word list with spaced-repetition review, so new vocabulary comes back exactly when you are about to forget it. Everything runs in the browser, works offline once loaded, and can be installed on a phone like a native app.

Deule is aimed at:

- learners preparing for B2 exams or working through a B2 course
- speakers of **Turkish, English, Spanish or Russian** who want explanations in their own language
- anyone who prefers reading real stories to drilling isolated sentences

## Features

- **Short B2 stories**, each focused on one grammar topic (e.g. word order, word formation, connectors)
- **Tap-to-translate:** tap any word or phrase to see its meaning in **Turkish, English, Spanish or Russian**
- **Grammar, vocabulary and exercise panels** for every story, in the learner's chosen language
- **Personal word list** with spaced-repetition flashcards
- **Practice modes:** gap-fill texts, listening and writing
- **Progressive Web App:** install it on your phone or desktop, works offline
- **Optional account:** sign in to sync your word list and progress across devices (powered by [Supabase](https://supabase.com))

## How it works

Deule is a fully static site: plain HTML, CSS and JavaScript, with no build step and no framework. GitHub Pages serves the repository as it is.

| Path | Purpose |
| --- | --- |
| `index.html` | Story library and home screen |
| `login.html` | Sign-in page |
| `geschichten/` | One self-contained HTML page per story |
| `stories.js` | Story index (title, chapter, grammar topic, languages) |
| `srs.js`, `story-srs.js` | Spaced-repetition word list |
| `story-extra.js` | Extra practice features inside a story |
| `cloud.js`, `config.js` | Sign-in and data sync |
| `sw.js`, `manifest.webmanifest` | Offline support and app install |

## Run locally

Any static file server works, for example:

```bash
git clone https://github.com/ilkerbesken/deule.git
cd deule
python3 -m http.server 8000
```

Then open <http://localhost:8000>. The service worker and app install need `localhost` or HTTPS.

Backend settings live in `config.js`. It holds only a public (publishable) Supabase key; user data is protected by row-level security. Leave the key empty and the app runs without sign-in, keeping all data on the device. To use your own backend, put in the URL and key of your own Supabase project.

## License

- **Code:** [MIT License](LICENSE)
- **Story content** (texts, translations, grammar notes, vocabulary and exercises): [CC BY-NC-SA 4.0](LICENSE-CONTENT)

You are free to reuse the code for any purpose. The stories may be shared and adapted for non-commercial use, with credit and under the same license.

## Contributing

Bug reports, translation fixes and suggestions are welcome. Please open an issue first for larger changes.

---

*Deule* is a personal learning project and is not affiliated with any publisher or textbook.
