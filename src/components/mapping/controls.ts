import atlas, { ControlPosition } from "azure-maps-control";
import { isVineyardBoundary, isVineyardFill } from "../../data-processing/add-functions";

export function addMapControls(map: atlas.Map) {
    // Add zoom/rotation controls
    map.controls.add(new atlas.control.ZoomControl(), {
        position: ControlPosition.TopRight,
    });
    map.controls.add(new atlas.control.CompassControl(), {
        position: ControlPosition.TopRight,
    });

    map.controls.add(new atlas.control.ScaleControl({ unit: "imperial" }), {
        position: ControlPosition.BottomRight,
    });
    map.controls.add(
        new atlas.control.StyleControl({
            mapStyles: ["road", "road_shaded_relief", "satellite", "satellite_road_labels"]
        }),
        { position: atlas.ControlPosition.TopRight }
    );
}

export function adjustLayerOrder(map: atlas.Map) {
    const layers = map.layers.getLayers();
    const hillshade = layers.find(layer => layer.getId() === 'ign-hillshade');
    if (!hillshade) return; // A style change can precede initial layer setup.

    // Insert before the first available road/label group. Imagery may have neither.
    const before = layers.find(layer => ['transit', 'labels', 'labels_places'].includes(layer.getId()));
    const rivers = layers.filter(layer => layer.getId().startsWith('rivers-'));
    for (const layer of [...rivers, ...layers.filter(isVineyardFill), hillshade, ...layers.filter(isVineyardBoundary)]) {
        map.layers.move(layer, before);
    }

    // Moving without an anchor appends to the top, preserving order within each group.
    for (const layer of layers) {
        const id = layer.getId();
        if (id.startsWith('label-layer-') && id !== 'label-layer-places') {
            map.layers.move(layer);
        }
    }
    for (const id of ['label-layer-places', 'markers-layer']) {
        if (layers.some(layer => layer.getId() === id)) map.layers.move(id);
    }
}

// Function to create the map
export const createMap = (element: HTMLDivElement, lat: number, lon: number, zoom: number, bearing: number, mapType: string) => {
    return new atlas.Map(element, {
        center: [lon, lat],
        zoom: zoom,
        view: "Auto",
        bearing: bearing,
        style: mapType, // built-in style
        styleOverrides: {
            roadDetails: { visible: false },
            adminDistrict: { borderVisible: true },
            adminDistrict2: { borderVisible: true },
            countryRegion: { borderVisible: true },

        },
        authOptions: {
            authType: atlas.AuthenticationType.subscriptionKey,
            subscriptionKey: import.meta.env.VITE_AZURE_MAPS_KEY,
        },
        showLabels: true, // Disable default labels
        showLogo: false, // Azure Maps logo
        showFeedbackLink: false, // Disable feedback link
        showAttribution: true, // attribution
        enableAccessibility: false, // Disable accessibility control
        enableAccessibilityLocationFallback: false, // Disable accessibility location fallback
    });
};
