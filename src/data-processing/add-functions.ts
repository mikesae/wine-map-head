import atlas from "azure-maps-control";
import { bordeauxLevelColors, champagneCruColors, grandCruVarietalColors, premierCruVarietalColors, villageVarietalColors } from "../types/legendColors";
import type { Marker } from "../types/mapping";

export function addDataSource(map: atlas.Map, markers: Marker[], sourceId: string): any {
    const dataSource = new atlas.source.DataSource(sourceId, {
        cluster: false,
        clusterRadius: 45,
        clusterMaxZoom: 15,
    });

    if (markers.length > 0) {
        dataSource.add(
            markers.map((m) =>
                new atlas.data.Feature(
                    new atlas.data.Point([m.longitude, m.latitude]),
                    { ...m, label: m.name }
                )
            )
        );
    }
    map.sources.add(dataSource);
    return dataSource;
}

export function addSymbolLayer(map: atlas.Map, dataSource: atlas.source.DataSource, layerId: string, showLabels: boolean) {
    const individualOnly = false;
    map.layers.add(new atlas.layer.SymbolLayer(dataSource, layerId, {
        iconOptions: {
            image: [
                'match',
                ['get', 'main_varietal'], // Get the 'varietal' property from the data
                'Pinot Noir', 'pinot-noir-varietal', // If 'varietal' is 'pinot noir', use 'pinot-noir-icon'
                'Syrah', 'red-varietal',
                'Cabernet Sauvignon', 'red-varietal',
                'Chardonnay', 'chardonnay-varietal', // If 'varietal' is 'chardonnay', use 'chardonnay-icon'
                'Ribolla Gialla', 'chardonnay-varietal',
                'Riesling', 'chardonnay-varietal',
                'Sparkling', 'sparkling-varietal',
                'default-icon' // Default icon if no match
            ],
            anchor: 'center',
            allowOverlap: true,
            size: 1.5
        },
        textOptions: showLabels ? {
            textField: ['get', 'name'],
            offset: [0, 2.0],
            color: 'black',
            font: ['SegoeUi-Bold'],
            allowOverlap: true,
        } : undefined,
        filter: individualOnly ? ['!', ['has', 'point_count']] : undefined
    }));
}

export function addFeatureSet(map: atlas.Map, featureSet: any, layerOpacity: number) {

    // Create separate data sources for appellation levels.
    const dataSources: { [key: string]: atlas.source.DataSource } = {};

    dataSources['Village'] = new atlas.source.DataSource(featureSet.name + '-Village');
    dataSources['Premier Cru'] = new atlas.source.DataSource(featureSet.name + '-PremierCru');
    dataSources['Grand Cru'] = new atlas.source.DataSource(featureSet.name + '-GrandCru');
    dataSources['Grand Cru L2'] = new atlas.source.DataSource(featureSet.name + '-GrandCruL2');
    dataSources['Mixed Varietal'] = new atlas.source.DataSource(featureSet.name + '-MixedVarietal');

    map.sources.add(dataSources['Village']);
    map.sources.add(dataSources['Mixed Varietal']);
    map.sources.add(dataSources['Premier Cru']);
    map.sources.add(dataSources['Grand Cru']);
    map.sources.add(dataSources['Grand Cru L2']);

    if (featureSet.name === 'bordeaux') {
        dataSources[''] = new atlas.source.DataSource(featureSet.name + '-Unclassified');
        map.sources.add(dataSources['']);
        for (const level of ['Subregional', 'Communal']) {
            dataSources[level] = new atlas.source.DataSource(featureSet.name + '-' + level);
            map.sources.add(dataSources[level]);
        }
    }

    // Batch each source's polygons to avoid repeated SDK data updates.
    const shapesByLevel: Record<string, atlas.Shape[]> = {};
    const queueShape = (level: string, shape: atlas.Shape) => {
        (shapesByLevel[level] ??= []).push(shape);
    };
    featureSet.features.forEach((feature: any, idx: number) => {
        if (feature.geometry.type === "MultiPolygon") {
            const coordinates = feature.geometry.coordinates;
            const multiPolygon = new atlas.data.MultiPolygon(coordinates);
            const aoc_level = feature.properties.aoc_level;
            const mixedVarietal = feature.properties.mixed_varietal;
            const atlasFeature = new atlas.data.Feature(multiPolygon, {
                ...feature.properties,
                idx
            });
            // Use separate data source for mixed varietal so we put it in a layer with pattern fill.
            if (mixedVarietal) {
                queueShape('Mixed Varietal', new atlas.Shape(atlasFeature));
            } else if (['Village', 'Premier Cru', 'Grand Cru', 'Grand Cru L2'].includes(aoc_level)) {
                queueShape(aoc_level, new atlas.Shape(atlasFeature));
            } else if (featureSet.name === 'bordeaux' && ['', 'Subregional', 'Communal'].includes(aoc_level)) {
                queueShape(aoc_level, new atlas.Shape(atlasFeature));
            }
        }
    });
    Object.entries(shapesByLevel).forEach(([level, shapes]) => {
        dataSources[level].add(shapes);
    });
    if (featureSet.name === 'bordeaux') {
        addRegionLayers(map, dataSources[''], featureSet.name, 'Unclassified', { ...villageVarietalColors, Mixed: bordeauxLevelColors.Regional }, layerOpacity);
        addRegionLayers(map, dataSources['Subregional'], featureSet.name, 'Subregional', { ...villageVarietalColors, Mixed: bordeauxLevelColors.Subregional }, layerOpacity);
        addRegionLayers(map, dataSources['Communal'], featureSet.name, 'Communal', { ...premierCruVarietalColors, Mixed: bordeauxLevelColors.Communal }, layerOpacity);
    }
    addRegionLayers(map, dataSources['Village'], featureSet.name, 'Village', villageVarietalColors, layerOpacity);
    addRegionLayers(map, dataSources['Premier Cru'], featureSet.name, 'Premier Cru', premierCruVarietalColors, layerOpacity);
    addMixedLayers(map, dataSources['Mixed Varietal'], featureSet.name, 'Mixed Varietal', layerOpacity);
    const grandCruColors = featureSet.name === 'bordeaux'
        ? { ...grandCruVarietalColors, Mixed: bordeauxLevelColors.GrandCru }
        : grandCruVarietalColors;
    addRegionLayers(map, dataSources['Grand Cru'], featureSet.name, 'Grand Cru', grandCruColors, layerOpacity);
    addRegionLayers(map, dataSources['Grand Cru L2'], featureSet.name, 'Grand Cru L2', grandCruVarietalColors, layerOpacity);

    // Village level has no vineyard labels.
    if (featureSet.name === 'bordeaux') {
        addRegionLabelLayer(map, dataSources[''], featureSet.name + 'Unclassified', 11);
        addRegionLabelLayer(map, dataSources['Subregional'], featureSet.name + 'Subregional', 11);
        addRegionLabelLayer(map, dataSources['Communal'], featureSet.name + 'Communal', 12);
    }
    addRegionLabelLayer(map, dataSources['Premier Cru'], featureSet.name + 'Premier Cru', 11);
    addRegionLabelLayer(map, dataSources['Mixed Varietal'], featureSet.name + 'Mixed Varietal', 11);
    addRegionLabelLayer(map, dataSources['Grand Cru'], featureSet.name + 'Grand Cru', 13, true);
    addRegionLabelLayer(map, dataSources['Grand Cru L2'], featureSet.name + 'Grand Cru L2', 14, true);
}

export function isVineyardFill(layer: atlas.layer.Layer): layer is atlas.layer.PolygonLayer {
    const id = layer.getId();
    return layer instanceof atlas.layer.PolygonLayer &&
        (id.startsWith('region-layer-') || (id.startsWith('layer-') && id.endsWith('-Mixed Varietal')));
}

export function isVineyardBoundary(layer: atlas.layer.Layer): layer is atlas.layer.LineLayer {
    return layer instanceof atlas.layer.LineLayer && layer.getId().startsWith('line-layer-');
}

function addMixedLayers(map: atlas.Map, dataSource: atlas.source.DataSource, featureSetName: string, aocLevel: string, layerOpacity: number) {
    // Add a polygon layer for mixed varietals using hatch pattern

    const polygonLayerName = "layer-" + featureSetName + '-' + aocLevel;
    const polygonLayer = new atlas.layer.PolygonLayer(dataSource, polygonLayerName,
        {
            source: dataSource, // your polygon datasource
            fillPattern: [
                'case',
                ['==', ['get', 'aoc_level'], 'Village'], 'Village-Mixed',
                ['==', ['get', 'aoc_level'], 'Premier Cru'], 'PremierCru-Mixed',
                // Default fill pattern
                ''
            ],
            fillOpacity: layerOpacity / 100,
        });

    // Add a line layer for polygon borders
    const lineLayer = new atlas.layer.LineLayer(dataSource, "line-layer-" + featureSetName + '-' + aocLevel, {
        strokeColor: '#BBBBBB',
        strokeWidth: 1,
        strokeOpacity: layerOpacity / 100,
        minZoom: 12
    });

    map.layers.add(polygonLayer);
    map.layers.add(lineLayer);
}

export async function addFillTemplates(map: atlas.Map) {
    const scale = 0.333;
    await map.imageSprite.createFromTemplate('Village-Mixed', 'diagonal-lines-up', villageVarietalColors.Mixed, villageVarietalColors.Chardonnay, scale);
    await map.imageSprite.createFromTemplate('PremierCru-Mixed', 'diagonal-lines-up', premierCruVarietalColors.Mixed, premierCruVarietalColors.Chardonnay, scale);
    await map.imageSprite.add('pinot-noir-varietal', '/icons/pinot-noir-varietal.svg');
    await map.imageSprite.add('chardonnay-varietal', '/icons/chardonnay-varietal.svg');
    await map.imageSprite.add('red-varietal', '/icons/red-varietal.svg');
    await map.imageSprite.add('sparkling-varietal', '/icons/sparkling-varietal.svg');
}

function addRegionLayers(map: atlas.Map, dataSource: atlas.source.DataSource, featureSetName: string, aocLevel: string, colors: any, layerOpacity: number) {
    addVineyardLayers(map, dataSource, featureSetName + '-' + aocLevel, layerOpacity, [
        'case',
        ['==', ['get', 'varietal'], 'Chardonnay'], colors.Chardonnay,
        ['==', ['get', 'varietal'], 'Pinot Noir'], colors.PinotNoir,
        ['==', ['get', 'varietal'], 'Aligoté'], colors.Aligote,
        ['==', ['get', 'main_varietal'], 'semillon'], colors.Chardonnay,
        ['==', ['get', 'main_varietal'], 'mixed'], colors.Mixed ?? colors.PinotNoir,
        // Default color
        'transparent'
    ]);
}

function riverLabelPoints(map: atlas.Map, data: atlas.data.FeatureCollection) {
    const bounds = map.getCamera().bounds;
    if (!bounds) return [];
    const { clientWidth, clientHeight } = map.getCanvasContainer();
    const waterways = new Map<string, { kind: string, path: atlas.data.Position[] }>();
    for (const { geometry, properties } of data.features) {
        if (geometry.type !== 'LineString' || !properties.label) continue;
        const { name, kind } = properties;
        if (!waterways.has(name)) waterways.set(name, { kind, path: [] });
        const waterway = waterways.get(name)!;
        for (const position of (geometry as atlas.data.LineString).coordinates) {
            if (atlas.data.BoundingBox.containsPosition(bounds, position)) waterway.path.push(position);
        }
    }

    const points: atlas.data.Feature<atlas.data.Point, { name: string, kind: string }>[] = [];
    for (const [name, { kind, path }] of waterways) {
        if (!path.length) continue;
        // Limit projection work on long rivers when the whole country is visible.
        const stride = Math.ceil(path.length / 256);
        const sample = path.filter((_, i) => i % stride === 0);
        const visible = map.positionsToPixels(sample)
            .map(([x, y], i) => ({ x, y, position: sample[i] }))
            .filter(({ x, y }) => x >= 45 && x <= clientWidth - 45 && y >= 15 && y <= clientHeight - 15);
        if (!visible.length) continue;

        // Space labels along the wider screen dimension, even when the map rotates.
        const xs = visible.map(p => p.x);
        const ys = visible.map(p => p.y);
        const axis = Math.max(...xs) - Math.min(...xs) > Math.max(...ys) - Math.min(...ys) ? 'x' : 'y';
        const values = axis === 'x' ? xs : ys;
        const start = Math.min(...values);
        const span = Math.max(...values) - start;
        const fractions = span >= 400 ? [0.25, 0.75] : [0.5];
        let previous: number | undefined;
        for (const fraction of fractions) {
            const target = start + span * fraction;
            const anchor = visible.reduce((best, p) =>
                Math.abs(p[axis] - target) < Math.abs(best[axis] - target) ? p : best);
            if (previous !== undefined && anchor[axis] - previous < 150) continue;
            previous = anchor[axis];
            points.push(new atlas.data.Feature(new atlas.data.Point(anchor.position), { name, kind }));
        }
    }
    return points;
}

export function addRivers(map: atlas.Map, data: atlas.data.FeatureCollection) {
    const source = new atlas.source.DataSource('rivers');
    map.sources.add(source);
    source.add(data);

    const blue = '#3698D4';
    map.layers.add(new atlas.layer.PolygonLayer(source, 'rivers-estuary', {
        filter: ['==', ['geometry-type'], 'Polygon'],
        fillColor: blue
    }));
    map.layers.add(new atlas.layer.LineLayer(source, 'rivers-lines', {
        filter: ['==', ['geometry-type'], 'LineString'],
        strokeColor: blue,
        strokeWidth: ['interpolate', ['linear'], ['zoom'], 5, 2, 10, 5, 15, 12]
    }));

    const textOptions: atlas.TextOptions = {
        textField: ['case', ['==', ['get', 'kind'], 'river'],
            ['concat', ['get', 'name'], ' R.'],
            ['get', 'name']
        ],
        color: '#12659A',
        haloColor: 'white',
        haloWidth: 1.5,
        size: 18,
        rotationAlignment: 'viewport',
        allowOverlap: false
    };
    const labels = new atlas.source.DataSource('rivers-labels');
    map.sources.add(labels);
    map.layers.add(new atlas.layer.SymbolLayer(labels, 'rivers-labels-lines', {
        iconOptions: { image: '' },
        textOptions: {
            ...textOptions,
            size: ['interpolate', ['linear'], ['zoom'], 5, 14, 9, 18]
        }
    }));
    map.layers.add(new atlas.layer.SymbolLayer(source, 'rivers-labels-estuary', {
        filter: ['all', ['==', ['geometry-type'], 'Point'], ['==', ['get', 'label'], true]],
        iconOptions: { image: '' },
        textOptions
    }));

    function updateLabels() {
        labels.setShapes(riverLabelPoints(map, data));
    }
    updateLabels();
    return updateLabels;
}

export function addChampagne(map: atlas.Map, data: atlas.data.FeatureCollection, opacity: number) {
    const source = new atlas.source.DataSource('champagne');
    map.sources.add(source);
    source.add(data);
    const [first, ...remaining] = Object.entries(champagneCruColors);
    addVineyardLayers(map, source, 'champagne', opacity, [
        'match', ['get', 'cru'], ...first, ...remaining.flat(), '#CCCCCC'
    ]);
    addRegionLabelLayer(map, source, 'champagne', 12);
}

function addVineyardLayers(map: atlas.Map, dataSource: atlas.source.DataSource, name: string,
    layerOpacity: number, fillColor: atlas.PolygonLayerOptions['fillColor']) {
    map.layers.add(new atlas.layer.PolygonLayer(dataSource, 'region-layer-' + name, {
        fillColor,
        fillOpacity: layerOpacity / 100
    }));
    // Add a line layer for polygon borders
    map.layers.add(new atlas.layer.LineLayer(dataSource, 'line-layer-' + name, {
        strokeColor: '#BBBBBB',
        strokeWidth: 1,
        strokeOpacity: layerOpacity / 100,
        minZoom: 12
    }));
}

export function addRegionLabelLayer(map: atlas.Map, dataSource: atlas.source.DataSource, name: string, labelSize: number, bold: boolean = false) {
    // Add a layer for labels
    map.layers.add(new atlas.layer.SymbolLayer(dataSource, "label-layer-" + name, {
        minZoom: 12,
        iconOptions: {
            image: ""
        },
        textOptions: {
            //no label if 'label' property is missing
            textField: ['get', 'label'],
            offset: [0, 0],
            color: bold ? '#404040' : '#808080',
            haloColor: 'white',
            haloWidth: 1,
            font: [bold ? 'StandardCondensedSegoeUi-Bold' : 'StandardCondensedSegoeUi-Regular'],
            size: labelSize,
            allowOverlap: false,
        }
    }));
}

export function addPlacesLabelLayer(map: atlas.Map, dataSource: atlas.source.DataSource, name: string, labelSize: number = 18, visible: boolean = true) {
    // Add a layer for labels
    map.layers.add(new atlas.layer.SymbolLayer(dataSource, "label-layer-" + name, {
        minZoom: 0,
        maxZoom: 24,
        iconOptions: {
            image: ""
        },
        textOptions: {
            textField: ['get', 'label'],
            offset: [0, 0],
            color: [
                'match',
                ['get', 'region'],
                'Champagne', 'purple',
                'Bordeaux', 'blue',
                'Bourgogne', 'red',
                'gray'
            ],
            haloColor: 'white',
            haloWidth: 1,
            font: ['StandardCondensedSegoeUi-Regular'],
            size: labelSize,
            allowOverlap: false,
        },
        // set sortkey so higher population places are on top
        sortKey: ['get', 'sortKey'],
        visible: visible,
    }));
}
