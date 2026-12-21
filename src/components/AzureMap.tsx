import atlas from "azure-maps-control";
import 'azure-maps-control/dist/atlas.min.css';
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { addChampagne, addDataSource, addFeatureSet, addFillTemplates, addPlacesLabelLayer, addRivers, addSymbolLayer, isVineyardBoundary, isVineyardFill } from "../data-processing/add-functions";
import { useMapStore } from "../hooks/useMapStore";
import type { AzureMapProps } from "../types/mapping";
import events from "./events";
import InfoTool from "./InfoTool";
import { addMapControls, adjustLayerOrder, createMap } from "./mapping/controls";
import bordeauxDataUrl from '../assets/data/bordeaux-enriched.json?url';
import champagneDataUrl from '../assets/data/champagne-enriched.json?url';
import riversDataUrl from '../assets/data/france-major-rivers.geojson?url';

// Test each envelope before downloading the region's polygons.
const lazyRegions = [
    { name: 'Bordeaux', bounds: atlas.data.BoundingBox.fromEdges(-1.1, 44, 0.9, 45.5), url: bordeauxDataUrl, add: addFeatureSet },
    { name: 'Champagne', bounds: atlas.data.BoundingBox.fromEdges(3.89775, 48.855259, 4.225998, 49.246179), url: champagneDataUrl, add: addChampagne },
] as const;

type LazyRegion = typeof lazyRegions[number];

const AzureMap: React.FC<AzureMapProps> = ({ markers, regions, places }) => {
    const showTerrain = useMapStore(state => state.hillshadeOpacity > 0);
    const showChampagneCredit = useMapStore(state => state.champagneCrus.length > 0);
    const mapRef = useRef<HTMLDivElement>(null);
    const [status, setStatus] = useState<Partial<Record<LazyRegion['name'], 'loading' | 'error'>>>({});
    const { center, zoom, bearing, pitch, mapType } = useMapStore();

    useEffect(() => {
        if (!mapRef.current) return;

        let infoToolRoot: ReturnType<typeof createRoot> | null = null;
        let map: atlas.Map;
        const params = new URLSearchParams(window.location.search);

        if (params.has("lat") && params.has("lng")) {
            const lat = parseFloat(params.get("lat") || "47.14046061394379"); // Default to Nuit-St-Georges if not provided
            const lng = parseFloat(params.get("lng") || "4.947624206669559"); // Default to Nuit-St-Georges if not provided
            const zoom = parseFloat(params.get("zoom") || "12"); // Default to zoom level 12 if not provided
            const bearing = parseFloat(params.get("bearing") || "290"); // Default to bearing 0 if not provided
            const pitch = parseFloat(params.get("pitch") || "0"); // Default to pitch 0 if not provided

            map = createMap(mapRef.current, lat, lng, zoom, bearing, mapType);
            map.setCamera({ pitch: pitch });

        } else {
            const [lng, lat] = center;

            map = createMap(mapRef.current, lat, lng, zoom, bearing, mapType);
            map.setCamera({ pitch: pitch });
        }

        const popup = new atlas.Popup({
            position: [0, 0],
            pixelOffset: [0, -18]
        });
        map.popups.add(popup);

        const requests = new AbortController();
        const requested = new Set<LazyRegion>();
        let unsubscribeTerrain: (() => void) | undefined;
        let updateRiverLabels: (() => void) | undefined;
        let disposed = false;

        async function loadRivers() {
            try {
                const response = await fetch(riversDataUrl, { signal: requests.signal });
                if (!response.ok) throw new Error(`River data request failed: ${response.status}`);
                const data: atlas.data.FeatureCollection = await response.json();
                if (disposed) return;
                updateRiverLabels = addRivers(map, data);
                adjustLayerOrder(map);
            } catch (error) {
                if (!disposed) console.error('Error loading rivers:', error);
            }
        }

        async function loadRegion(region: LazyRegion) {
            const { name, url, add } = region;
            requested.add(region);
            setStatus(previous => ({ ...previous, [name]: 'loading' }));
            try {
                const response = await fetch(url, { signal: requests.signal });
                if (!response.ok) throw new Error(`${name} data request failed: ${response.status}`);
                const data: atlas.data.FeatureCollection = await response.json();
                if (disposed) return;

                add(map, data, useMapStore.getState().layerOpacity);
                adjustLayerOrder(map);
                setStatus(previous => ({ ...previous, [name]: undefined }));
            } catch (error) {
                if (disposed) return;
                requested.delete(region);
                console.error(`Error loading ${name} polygons:`, error);
                setStatus(previous => ({ ...previous, [name]: 'error' }));
            }
        }

        function loadVisibleRegions() {
            const bounds = map.getCamera().bounds;
            if (disposed || !bounds) return;
            for (const region of lazyRegions) {
                if (!requested.has(region) && atlas.data.BoundingBox.intersect(bounds, region.bounds)) {
                    void loadRegion(region);
                }
            }
        }

        const regionBounds = regions.map(region => atlas.data.BoundingBox.fromData(region));

        function updateChampagneLegend() {
            const state = useMapStore.getState();
            // Attribution also applies in mixed-region views, regardless of the active legend.
            const layer = map.layers.getLayerById('region-layer-champagne');
            if (!layer) return;

            // Query the screen diagonal so the selection follows the map's rotation.
            const { clientWidth, clientHeight } = map.getCanvas();
            const [sw, ne] = map.pixelsToPositions([[0, clientHeight], [clientWidth, 0]]);
            const visible = new Set<string>();
            for (const shape of map.layers.getRenderedShapes([...sw, ...ne], layer)) {
                const props = shape instanceof atlas.Shape ? shape.getProperties() : shape.properties;
                if (typeof props?.cru === 'string') visible.add(props.cru);
            }
            const champagneCrus = [...visible].sort((a, b) => a.localeCompare(b, 'fr'));
            if (champagneCrus.length !== state.champagneCrus.length ||
                champagneCrus.some((cru, index) => cru !== state.champagneCrus[index])) {
                state.setMapSettings({ champagneCrus });
            }
        }

        // function to update map settings in the store
        function updateMapSettings() {
            const camera = map.getCamera();
            const bounds = camera.bounds;
            const visibleRegions = bounds && !regionBounds.some(region => atlas.data.BoundingBox.intersect(bounds, region))
                ? lazyRegions.filter(region => atlas.data.BoundingBox.intersect(bounds, region.bounds))
                : [];
            const onlyRegion = visibleRegions.length === 1 ? visibleRegions[0].name : undefined;
            useMapStore.getState().setMapSettings({
                center: camera.center as [number, number],
                zoom: camera.zoom as number,
                bearing: camera.bearing as number,
                pitch: camera.pitch as number,
                legendRegion: onlyRegion,
            });
        }

        function handleStyleChanged() {
            adjustLayerOrder(map);
            const style = map.getStyle().style;
            if (style) useMapStore.getState().setMapSettings({ mapType: style });
        }

        // trap map zoom, pan, and bearing changes to update the store
        map.events.add('moveend', () => {
            updateMapSettings();
            updateRiverLabels?.();
        });
        map.events.add('zoomend', () => {
            updateMapSettings();
        });
        map.events.add('pitchend', () => {
            updateMapSettings();
        });
        map.events.add('rotateend', () => {
            updateMapSettings();
        });
        map.events.add('wheel', () => {
            updateMapSettings();
        });
        map.events.add('resize', updateMapSettings);
        map.events.add('stylechanged', handleStyleChanged);

        let mouseDownPosition: [number, number] | null = null;
        const CLICK_THRESHOLD = 5; // Maximum distance in pixels to consider it a click

        // Track the mouse down position
        map.events.add('mousedown', (e: atlas.MapMouseEvent) => {
            mouseDownPosition = e.pixel ? [e.pixel[0], e.pixel[1]] : null;
        });

        map.events.add('mouseup', (e: atlas.MapMouseEvent) => {
            const mouseUpPosition = e.pixel || null;

            if (mouseDownPosition && mouseUpPosition) {
                const dx = mouseUpPosition[0] - mouseDownPosition[0];
                const dy = mouseUpPosition[1] - mouseDownPosition[1];
                const distance = Math.sqrt(dx * dx + dy * dy);

                if (distance <= CLICK_THRESHOLD) {
                    const pixel = e.pixel || [0, 0];
                    const latLong = map.pixelsToPositions([pixel]);
                    console.log(`"latitude": ${latLong[0][1]}`);
                    console.log(`"longitude": ${latLong[0][0]}`);

                    // lookup shapes at this position
                    const shapes = e.shapes || [];
                    shapes.forEach((shape) => {
                        if (shape instanceof atlas.Shape) {
                            console.log('Shape properties:', shape.getProperties());
                        }
                    })

                    const topShape = shapes[0];
                    if (!(topShape instanceof atlas.Shape)) {
                        return;
                    }

                    // Inside your component or function
                    popup.setOptions({
                        position: latLong[0],
                        content: `<div id="info-tool-container"></div>`,
                    });

                    // Render the InfoTool component dynamically
                    const container = document.getElementById("info-tool-container");
                    if (container) {
                        if (!infoToolRoot) {
                            // Create the root only once
                            infoToolRoot = createRoot(container);
                        }
                        // Use the existing root to render or update the component
                        infoToolRoot.render(
                            <InfoTool shape={topShape} event={e} />
                        );
                    }
                    popup.open(map);
                }
            }
        });

        map.events.add("ready", async () => {

            updateMapSettings();

            addMapControls(map);
            await addFillTemplates(map);
            if (disposed) return;

            const { layerOpacity, hillshadeOpacity, showPlaceNames } = useMapStore.getState();
            regions.forEach((region) => {
                addFeatureSet(map, region, layerOpacity);
            });

            const terrain = new atlas.layer.TileLayer({
                tileUrl: 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile'
                    + '&LAYER=IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW'
                    + '&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM_0_18'
                    + '&TILEMATRIX={z}&TILECOL={x}&TILEROW={y}',
                tileSize: 256,
                maxSourceZoom: 18,
                bounds: atlas.data.BoundingBox.fromEdges(-5.2, 41.3, 9.7, 51.2),
                opacity: hillshadeOpacity / 100,
                visible: hillshadeOpacity > 0,
            }, 'ign-hillshade');
            map.layers.add(terrain);
            unsubscribeTerrain = useMapStore.subscribe((state, previous) => {
                const value = state.hillshadeOpacity;
                if (value !== previous.hillshadeOpacity) {
                    terrain.setOptions({ opacity: value / 100, visible: value > 0 });
                }
            });

            const myMarkersDataSource = addDataSource(map, markers, "markers");
            addSymbolLayer(map, myMarkersDataSource, "markers-layer", false);

            const placesDataSource = addDataSource(map, places, "places");
            addPlacesLabelLayer(map, placesDataSource, "places", 22, showPlaceNames);

            adjustLayerOrder(map);
            map.events.add('moveend', loadVisibleRegions);
            map.events.add('idle', updateChampagneLegend);
            loadRivers();
            loadVisibleRegions();
        });

        // Subscribe to the recenter event
        const handleRecenter = ({ lat, lng }: { lat: number; lng: number }) => {
            // Update the map's center
            map.setCamera({
                center: [lng, lat], // Azure Maps uses [longitude, latitude]
                zoom: 12, // Optional: Adjust zoom level,
                type: 'fly', // Optional: Animation type
                duration: 1000 // Optional: Animation duration in milliseconds
            });
        };

        function handleLayerOpacity(opacity: number) {
            updateLayerOpacity(map, opacity);
            useMapStore.getState().setMapSettings({ layerOpacity: opacity });
        }

        function handlePlaceNames(showPlaceNames: boolean) {
            const layer = map.layers.getLayerById('label-layer-places');
            if (layer instanceof atlas.layer.SymbolLayer) {
                layer.setOptions({ visible: showPlaceNames });
            }
            useMapStore.getState().setMapSettings({ showPlaceNames });
        }

        events.on('recenter', handleRecenter);
        events.on('setLayerOpacity', handleLayerOpacity);
        events.on('togglePlaceNames', handlePlaceNames);

        return () => {
            disposed = true;
            unsubscribeTerrain?.();
            requests.abort();
            map.events.remove('idle', updateChampagneLegend);
            map.events.remove('resize', updateMapSettings);
            map.events.remove('stylechanged', handleStyleChanged);
            map.events.remove('moveend', loadVisibleRegions);
            events.off('recenter', handleRecenter);
            events.off('setLayerOpacity', handleLayerOpacity);
            events.off('togglePlaceNames', handlePlaceNames);
            infoToolRoot?.unmount();
            map.dispose();
        }
    }, [markers, regions]);

    return <>
        <div ref={mapRef} id="map" />
        <div className="absolute bottom-9 right-2 z-10 flex max-w-[calc(100vw-4rem)] flex-col items-end gap-1 text-right text-gray-800">
            {showTerrain && (
                <a className="bg-white/40 px-1 text-xs" href="https://cartes.gouv.fr/" target="_blank" rel="noreferrer">
                    Relief © IGN France
                </a>
            )}
            {showChampagneCredit && (
                <div className="rounded bg-white/40 px-1 text-[10px]">
                    <a className="underline" href="https://doi.org/10.5281/zenodo.25105086" target="_blank" rel="noreferrer">
                        Champagne © P. Petit / Observatoire VITACEAE
                    </a>
                    {' (2026), adapted · '}
                    <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
                        CC BY 4.0
                    </a>
                </div>
            )}
        </div>
        <div role="status" className="absolute top-2 left-1/2 -translate-x-1/2 z-40">
            {lazyRegions.map(({ name }) => status[name] && (
                <div key={name} className="rounded-lg bg-white px-3 py-2 text-sm text-gray-700 shadow-md">
                    {status[name] === 'loading' ? `Loading ${name} polygons…` : `Unable to load ${name} polygons. Move the map to retry.`}
                </div>
            ))}
        </div>
    </>;
};

function updateLayerOpacity(map: atlas.Map, opacity: number) {
    for (const layer of map.layers.getLayers()) {
        if (isVineyardFill(layer)) {
            layer.setOptions({ fillOpacity: opacity / 100 });
        } else if (isVineyardBoundary(layer)) {
            layer.setOptions({ strokeOpacity: opacity / 100 });
        }
    }
}

export default AzureMap;
