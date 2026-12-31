# 3d-model-of-ancient-rome

An explorable 3D model of the walled city of Rome on 21 April AD 320, at full size, with eleven 4K pictures taken inside it.

- `index.html` is the picture page. "Stand here" opens the model at that place.
- `model.html` is the model: fly around, walk the streets, change the time of day or take the tour.
- `js/` holds the model's code (three.js 0.170.0, loaded from jsDelivr), and `pictures/` the pictures in two sizes.
- `tools/` holds the scripts that render the pictures and check the page.

The great buildings follow the archaeological map of the city, though some colours, statues and missing upper parts are guesses. The 15,104 ordinary houses are invented to fill the streets between.

## Run it

There is no build step, but the page has to come from a web server:

    python3 -m http.server 8000

Then open http://localhost:8000/.

## Render the pictures again

This needs Node, and Python with Pillow:

    cd tools
    npm install
    npx playwright install chromium
    node shot.js out/4k "$(python3 finals.py 01,05,09 1920 2)"
    python3 export.py out/4k

The numbers are the ones in the picture file names. `export.py` overwrites the files in `pictures/`.
