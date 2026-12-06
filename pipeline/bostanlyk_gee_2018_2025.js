// ============================================================================
// Bostanlyk District Forest Loss Inspection Map (2018–2025)
// Challenge 4: Deforestation Detection — July 1 to August 31 Mid-Summer Window
// ============================================================================
// Features:
//  1) Sentinel-2 L1C (COPERNICUS/S2_HARMONIZED) strictly July 1 – Aug 31 (2018–2025)
//     with QA60 + cloud/snow/shadow filtering and >= 2 distinct dates per pixel.
//  2) 2018 Tree Cover baseline via Dynamic World V1 (mode == trees).
//  3) Stage 1: Mandatory 2018 vs 2025 loss map (dNDVI <= -0.20).
//  4) Stage 2: 2-Summer Persistence check (2019–2023):
//       - NDVI[y-1] >= 0.40
//       - NDVI[y] - NDVI[y-1] <= -0.20
//       - NDVI[y+1] <= NDVI[y-1] - 0.15 AND NDVI[y+2] <= NDVI[y-1] - 0.15
//     Vectorized polygons >= 0.1 ha (1,000 m2).
//  5) Stage 3: Hansen GFC overlap check + Interactive Inspector Panel (click any
//     polygon to view area, onset year, Hansen match, and 8-year NDVI chart).
// ============================================================================

var gaul2 = ee.FeatureCollection('FAO/GAUL/2015/level2');
var aoi = gaul2
  .filter(ee.Filter.eq('ADM0_NAME', 'Uzbekistan'))
  .filter(ee.Filter.or(
    ee.Filter.eq('ADM2_NAME', 'Bostanlik'),
    ee.Filter.eq('ADM2_NAME', 'Bostanlyk'),
    ee.Filter.stringContains('ADM2_NAME', 'Bostan')
  ))
  .geometry();

Map.centerObject(aoi, 10);

var YEARS = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];

function maskS2L1C(img) {
  var qa = img.select('QA60');
  var cloudBitMask = 1 << 10;
  var cirrusBitMask = 1 << 11;
  var mask = qa.bitwiseAnd(cloudBitMask).eq(0)
    .and(qa.bitwiseAnd(cirrusBitMask).eq(0));
  // Reduce bright cloud/snow and deep terrain shadow contamination
  var blue = img.select('B2').divide(10000);
  var nir = img.select('B8').divide(10000);
  var swir = img.select('B11').divide(10000);
  var ndsi = img.normalizedDifference(['B3', 'B11']);
  var clear = mask
    .and(blue.lt(0.25))
    .and(ndsi.lt(0.35))
    .and(nir.gt(0.03))
    .and(swir.gt(0.01));
  var ndvi = img.normalizedDifference(['B8', 'B4']).rename('NDVI');
  return img.addBands(ndvi).updateMask(clear)
    .set('obs_date', img.date().format('YYYY-MM-dd'));
}

function getSummerComposite(yr) {
  var start = ee.Date.fromYMD(yr, 7, 1);
  var end = ee.Date.fromYMD(yr, 9, 1); // exclusive -> through Aug 31
  var col = ee.ImageCollection('COPERNICUS/S2_HARMONIZED')
    .filterBounds(aoi)
    .filterDate(start, end)
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 40))
    .map(maskS2L1C);

  // Deduplicate by calendar day so count >= 2 enforces >= 2 distinct dates
  var dates = col.aggregate_array('obs_date').distinct();
  var dailyCol = ee.ImageCollection(dates.map(function(d) {
    return col.filter(ee.Filter.eq('obs_date', d)).mosaic().set('obs_date', d);
  }));

  var count = dailyCol.select('NDVI').count();
  var median = dailyCol.select('NDVI').median().updateMask(count.gte(2));
  return median.rename('NDVI_' + yr).clip(aoi);
}

var ndviByYear = {};
var ndviBands = [];
YEARS.forEach(function(yr) {
  var comp = getSummerComposite(yr);
  ndviByYear[yr] = comp;
  ndviBands.push(comp);
});
var ndviStack = ee.Image.cat(ndviBands);

// 2018 Dynamic World tree cover mask (July-August 2018)
var dw2018 = ee.ImageCollection('GOOGLE/DYNAMICWORLD/V1')
  .filterBounds(aoi)
  .filterDate('2018-07-01', '2018-09-01')
  .select('label')
  .mode()
  .clip(aoi);
var forest2018 = dw2018.eq(1).and(ndviByYear[2018].gte(0.40));

// Stage 1: Mandatory 2018 vs 2025 difference map
var diff2025 = ndviByYear[2025].subtract(ndviByYear[2018]).rename('dNDVI_2018_2025');
var mandatoryLoss = forest2018.and(diff2025.lte(-0.20)).selfMask();

// Stage 2: 2-summer persistence detection for 2019..2023
var persistentByYear = [];
[2019, 2020, 2021, 2022, 2023].forEach(function(yr) {
  var prev = ndviByYear[yr - 1];
  var cur  = ndviByYear[yr];
  var next1 = ndviByYear[yr + 1];
  var next2 = ndviByYear[yr + 2];

  var cond = forest2018
    .and(prev.gte(0.40))
    .and(cur.subtract(prev).lte(-0.20))
    .and(next1.lte(prev.subtract(0.15)))
    .and(next2.lte(prev.subtract(0.15)));

  persistentByYear.push(ee.Image.constant(yr).toInt16().updateMask(cond));
});

// Take earliest confirmed onset year per pixel
var onsetYearImg = ee.ImageCollection(persistentByYear).min().rename('onset_year');

// Filter to contiguous patches >= 0.1 ha (1,000 m2) at 10m (~10 px)
var patchArea = onsetYearImg.connectedPixelCount(256, true).multiply(100); // m2
var persistentFiltered = onsetYearImg.updateMask(patchArea.gte(1000));

// Stage 3: Hansen Global Forest Change overlap
var hansen = ee.Image('UMD/hansen/global_forest_change_2023_v1_11').clip(aoi);
var hansenLossYear = hansen.select('lossyear').add(2000); // 2001..2023

var lossVectors = persistentFiltered.reduceToVectors({
  geometry: aoi,
  scale: 10,
  geometryType: 'polygon',
  eightConnected: true,
  labelProperty: 'onset_year',
  maxPixels: 1e9
}).map(function(feat) {
  var areaHa = feat.geometry().area(1).divide(10000);
  var yr = ee.Number(feat.get('onset_year'));
  var hMatch = hansenLossYear
    .gte(yr.subtract(1)).and(hansenLossYear.lte(yr.add(1)))
    .reduceRegion({
      reducer: ee.Reducer.mean(),
      geometry: feat.geometry(),
      scale: 30,
      maxPixels: 1e7
    }).values().get(0);
  return feat.set({
    'area_ha': areaHa,
    'hansen_match_frac': hMatch
  });
}).filter(ee.Filter.gte('area_ha', 0.1));

Map.addLayer(aoi, {color: '173D32'}, 'Bostanlyk Boundary', true, 0.3);
Map.addLayer(forest2018.selfMask(), {palette: ['#2E6F40']}, '2018 Forest Mask (Dynamic World)', false);
Map.addLayer(mandatoryLoss, {palette: ['#E05A2B']}, 'Stage 1: 2018-2025 Loss (dNDVI <= -0.20)', false);
Map.addLayer(persistentFiltered, {min: 2019, max: 2023, palette: ['#FDE725', '#F89540', '#DC5F28', '#B12A90', '#6A00A8']}, 'Stage 2: Persistent Loss Onset (2019-2023)', true);
Map.addLayer(lossVectors, {color: '#D97736'}, 'Inspector Polygons (>= 0.1 ha)', true);

// Inspector Click Panel with 8-Year NDVI Chart
var panel = ui.Panel({style: {width: '340px', padding: '10px'}});
ui.root.insert(0, panel);
panel.add(ui.Label('Bo‘stonliq O‘rmon Inspektori (2018–2025)', {fontWeight: 'bold', fontSize: '15px'}));
panel.add(ui.Label('Poligon yoki pikselni bosing — maydon, boshlanish yili va 8 yillik NDVI grafigi chiqadi.'));
var infoLabel = ui.Label('Xaritadan nuqta tanlang...');
var chartHolder = ui.Panel();
panel.add(infoLabel);
panel.add(chartHolder);

Map.onClick(function(coords) {
  var pt = ee.Geometry.Point([coords.lon, coords.lat]);
  var hit = lossVectors.filterBounds(pt).first();
  chartHolder.clear();
  infoLabel.setValue('Hisoblanmoqda...');
  hit.evaluate(function(f) {
    var targetGeom = f ? ee.Geometry(f.geometry) : pt.buffer(30);
    if (f) {
      infoLabel.setValue(
        'Boshlanish yili: ' + f.properties.onset_year +
        ' | Maydon: ' + Number(f.properties.area_ha).toFixed(2) + ' ha' +
        ' | Hansen mosligi: ' + (Number(f.properties.hansen_match_frac || 0) * 100).toFixed(0) + '%'
      );
    } else {
      infoLabel.setValue('Tanlangan nuqta (30m bufer) uchun 8 yillik NDVI:');
    }
    var chart = ui.Chart.image.regions({
      image: ndviStack,
      regions: ee.FeatureCollection([ee.Feature(targetGeom)]),
      reducer: ee.Reducer.mean(),
      scale: 20
    }).setOptions({
      title: 'Iyul–Avgust Median NDVI (2018–2025)',
      vAxis: {title: 'NDVI', viewWindow: {min: 0, max: 0.8}},
      lineWidth: 2,
      pointSize: 4
    });
    chartHolder.add(chart);
  });
});
