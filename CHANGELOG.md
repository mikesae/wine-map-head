# VinMapInfo version history

The app reads its version from [package.json](./package.json) at build time.

## 1.8.2

- Added France’s major rivers and the Gironde estuary in blue beneath vineyard polygons.
- River names stay horizontal as you pan and zoom, with up to two labels per river in view.

## 1.8.1

- Added champagnes to my wine list.

## 1.8.0

- Added 2,321 Champagne lieux-dits across 59 villages. The map loads the polygons on demand, colors them by village and labels them by lieu-dit.
- Added a Champagne legend that lists the villages in view and a source credit that appears when Champagne polygons are visible.
- Added the Champagne village name to vineyard popups.

## 1.7.0

- Added IGN LiDAR HD hillshade with a separate opacity slider.
- Positioned hillshade above vineyard fills and below boundaries and labels.

## 1.6.1

- Expanded Bordeaux coverage and added on-demand loading for its polygons.
- Improved Bordeaux popup labels and saved the selected basemap between visits.

## 1.6.0

- Added satellite imagery with an option to show road labels.
- Added Anderson Valley and Fort Ross-Seaview in California to place search.

## 1.5.0

- Updated caching rules so browsers fetch fresh copies of the app’s entry page and service worker while keeping JavaScript and CSS assets cached between visits.

## 1.4.0

- Added Pouilly-Fuissé to place search and mapped its vineyards in Chardonnay colors.
- Updated the service worker to fetch content directly from the network.

## 1.3.0

- Added a setting to show or hide place names and saved the preference between visits.

## 1.2.0

- Moved basemap labels above vineyard polygons to keep them readable.
- Kept vineyard boundaries at a fixed width as the opacity slider changes their transparency.

## 1.1.0

- Added a map settings panel with a vineyard opacity slider that remembers the selected value.

## 1.0.0

- Mapped vineyards in the Côte d’Or, Côte Chalonnaise and Chablis, with a legend for grape varieties and appellation levels.
- Added place search, wine markers, vineyard popups and shareable links that restore the map view.
- Displayed the app version and build date.
