# Colin's portfolio

An editable static portfolio with five main pages, six interactive projects, and a photographic homepage with three selectable opening scenes, a swipeable project gallery, and a scrolling flight-day story. Open the homepage, browse the project index, or play each project directly in the browser.

## GitHub Pages

The downloadable ZIP puts the website files at the top level. Extract it, then upload the extracted files and folders to your repository. Keep all top-level HTML files together at the repository root. In the repository's Pages settings, publish from the branch containing those files and select the root directory.

There are no package dependencies, build commands, external fonts, or API keys. To preview locally, open `index.html` in a browser or run `python3 -m http.server 8000` from the extracted folder and visit `http://localhost:8000`.

## Customize

- Edit the opening scenes, project gallery, and day-in-the-life chapters in `index.html` and the biography in `about.html`.
- Contact and Inquiry use email drafts. To change the inbox, update the email link and its visible address on both `contact.html` and `inquiry.html`.
- Homepage motion and layout live in `js/edition.js` and `edition.css`. Project cards appear on both `index.html` and `projects.html`. Edit the matching game detail-page heading in `js/project.js`.
- Adjust shared typography, spacing, and colors in `style.css`. Project-specific styles and résumé print formatting are in `projects.css`.
- Replace the images in `assets/` to use your own photography. The seven Flight Frames images and the Enneagram prism still life included here are generated illustrations in a photographic style.
- Flappy Bird, five-card draw, and Plinko are in `js/games.js`. ATC: Rush Hour runs directly from the original HTML, CSS, and JavaScript in `atc/`.
- Flight Frames, Personality Index, and PathMatch each have their own folder and open in a new tab. Edit the photo chapters in `flight-frames/index.html`, scrolling behavior in `flight-frames/story.js`, and app layouts in `studio.css`. Edit the nine profiles and 27 Enneagram prompts in `personality-index/types.js` and the scoring and results in `personality-index/start.js`. Career matching and the résumé builder use `js/experiences.js`. Career prompts and profiles from the original PathMatch project are in `js/career-data.js`.

Flappy Bird stores the best score in the browser. The casino uses session-only play credits. Résumé information stays in memory on the current page. Use Download text or Print / Save PDF before leaving the project.
