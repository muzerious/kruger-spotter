# Kruger Spotter: web demo

A static, mobile-style web version of the Kruger Spotter Android app, so people without an Android phone can try its screens and flow. Plain HTML, CSS and JavaScript (ES modules): no build step, no framework, no server code.

It uses the app's own data: the species list and photos, the places, the park map (OpenStreetMap, ODbL) and all 99 stamps with their rules.

**In the demo:** Home, Species (search, categories, groups, ticking, want-to-see stars), species pages with look-alike notes, logging sightings, trips, check-in (pretend, no GPS), the park map and places list, Stamps with progress and the new-stamp pop-up, Profile, and the Light, Dark and Night themes.

**Plus extras, unlocked for everyone in the demo:** year card, trip card and trip map (Post or Story shape, share or save as a PNG), and the life list as CSV and as PDF (through the browser's print dialog). The trip map is plotted from a trip's check-ins, since the demo has no GPS.

**Left out:** ads and the purchase, real GPS, and Drive sync.

The journal is kept in the browser's localStorage only. Nothing is sent anywhere. Settings has "Load a sample journal" and "Clear my journal". Rhino sightings never take a location or a note, as in the app.

## Try it locally

ES modules and `fetch` need a web server (opening `index.html` as a file will not work):

```powershell
python -m http.server 8000
```

Then open http://localhost:8000. In a desktop browser the app shows at phone size; open it on a phone, or use the browser's device toolbar, for the real feel.

## Where the data comes from

`data/`, `assets/` and `js/badgedefs.js` are generated from the Android app's own data (species list and photos, places, park map and stamp rules), so this repository only holds the built demo.

## Host it

Published with GitHub Pages: in the repository settings, set Pages > Source to "Deploy from a branch", branch `main`, folder `/ (root)`. The link is `https://<user>.github.io/<repo>/`. Any static host also works; all links are relative.

The site is about 23 MB, mostly species photos, which load only as they are scrolled into view.
