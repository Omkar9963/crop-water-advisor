# Crop Water Advisor

Development version. Daily irrigation advice for maize fields in Andhra Pradesh. It is a static web app: no server, no key, no cost.

**Do not use the advice in farmers' fields yet.** It has not been checked against soil moisture readings.

## How it works

1. The farmer chooses district, mandal and village from lists or on the map. Where survey parcels are loaded, he chooses his survey number from a list or touches the parcel. Elsewhere he touches the corners of the field.
2. The app gets the data for that field in the browser.
3. A daily FAO-56 dual crop coefficient balance runs from sowing to today, then 15 days ahead with the forecast.
4. The app shows the water left for the roots, the crop water need of each day, and how many hours to run the pump.

| Data | Source |
|---|---|
| Crop growth (NDVI, 10 m) and cloud mask | Sentinel-2 L2A, Microsoft Planetary Computer |
| ET0, rain, wind, humidity, forecast | Open-Meteo; ERA5-Land for days older than about 90 days |
| Soil water limits, when the farmer is not sure | ISRIC SoilGrids |
| Map photo | Esri World Imagery |
| District, mandal and village names and boundaries (`places/`) | © OpenStreetMap contributors, Open Database License (ODbL), taken 22 December 2026 |

## Files

| File | What it does |
|---|---|
| `engine.js` | Water balance, yield loss, pump hours |
| `live.js` | Gets and prepares the live data |
| `scene.js` | 3D field and 3D map |
| `app.js`, `index.html` | Screens |
| `demo_season.js`, `demo_sat.js` | Demo field, rabi 2025-26 |
| `sw.js` | Opens the app without signal |

## Runoff

SCS curve number. The curve number moves with the wetness of the topsoil (AquaCrop reference manual v7.2, equations 3.7g and 3.7h, here with initial abstraction 0.2 S and the FAO-56 topsoil layer). With bunds around the field, runoff is zero. The demo field uses the fixed curve number, to match the project's Python engine.

## Privacy

Fields are saved only on the user's phone. The position of a field is sent to the data services above to get its data. The mulch photo is read on the phone and not kept. Do not add farmer names, phone numbers, land records or keys to this repository.

## Known limits

- Main crops: maize, cotton, chilli, groundnut, bengal gram (FAO-56 values). Only maize has a yield loss estimate.
- Crops grown in between: the satellite sees the whole mix. The crop with the shallowest roots or lowest p sets the irrigation point. Crops without a FAO-56 row do not change it.
- Survey number search covers Cheruku Cherla village, Midthur mandal, Nandyal district (`parcels/`). Source: Bhu Naksha, Andhra Pradesh. Survey numbers and shapes only, no owner details. Other villages can be opened from a file made with `tools/parcels_to_app.py`. Parcel lines are for finding a field, not a legal boundary.
- Village names come from OpenStreetMap. Some villages are missing, spelled differently from the revenue records, or placed in the wrong mandal near a boundary.
- Soil below the roots at sowing is a farmer's answer (wet, moist, dry), not a measurement.
- Cloudy weeks: growth after the last clear photo follows the FAO-56 curve scaled to the field.
- Open-Meteo and Esri free use has limits. Check their terms before a public launch.

## Run it on a computer

`python -m http.server` in this folder, then open `http://localhost:8000`.
