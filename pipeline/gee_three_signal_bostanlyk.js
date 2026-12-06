// ============================================================
// BO'STONLIQ — O'RMON QOPLAMI YO'QOLISHI NOMZODLARI (GEE Script)
// 2018 va 2025-yil iyul–avgust
//
// 1) Sentinel-2 NDVI pasayishi
// 2) Sentinel-2 NBR pasayishi
// 3) Hansen Global Forest Change
//
// Uchala usul mos kelgan joylar GeoJSON poligon bo'ladi.
// ============================================================

var NDVI_DROP = 0.20;
var NBR_DROP = 0.20;
var MIN_NDVI_2018 = 0.40;
var MIN_OBSERVATIONS = 2;
var MIN_POLYGON_HA = 0.10;
var CLOUD_SCORE_MIN = 0.60;
var OUTPUT_CRS = 'EPSG:32642';

var chimgan = ee.Geometry.Point([70.018, 41.549]);
var district = ee.FeatureCollection('FAO/GAUL/2015/level2')
  .filter(ee.Filter.eq('ADM0_NAME', 'Uzbekistan'))
  .filterBounds(chimgan);
var aoi = district.geometry();

Map.centerObject(aoi, 10);
Map.setOptions('SATELLITE');

var cloudScore = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');

function makeSummer(year) {
  var raw = ee.ImageCollection('COPERNICUS/S2_HARMONIZED')
    .filterBounds(aoi)
    .filterDate(year + '-07-01', year + '-09-01');

  var clean = raw.linkCollection(cloudScore, ['cs_cdf']).map(function(image) {
    var cloudFree = image.select('cs_cdf').gte(CLOUD_SCORE_MIN);
    var snowFree = image.normalizedDifference(['B3', 'B11']).lt(0.40);
    var bands = image.select(['B2', 'B3', 'B4', 'B8', 'B12'])
      .multiply(0.0001)
      .updateMask(cloudFree.and(snowFree));
    var ndvi = bands.normalizedDifference(['B8', 'B4']).rename('NDVI');
    var nbr = bands.normalizedDifference(['B8', 'B12']).rename('NBR');
    return bands.addBands(ndvi).addBands(nbr);
  });

  var observationCount = clean.select('NDVI').count().unmask(0).clip(aoi);
  var image = clean.median().updateMask(observationCount.gte(MIN_OBSERVATIONS)).clip(aoi);
  return {image: image, count: observationCount};
}

var summer2018 = makeSummer(2018);
var summer2025 = makeSummer(2025);
var image2018 = summer2018.image;
var image2025 = summer2025.image;
var ndvi2018 = image2018.select('NDVI');
var ndvi2025 = image2025.select('NDVI');
var nbr2018 = image2018.select('NBR');
var nbr2025 = image2025.select('NBR');
var valid = summer2018.count.gte(MIN_OBSERVATIONS).and(summer2025.count.gte(MIN_OBSERVATIONS));

var dynamicWorld2018 = ee.ImageCollection('GOOGLE/DYNAMICWORLD/V1')
  .filterBounds(aoi)
  .filterDate('2018-07-01', '2018-09-01');
var forest2018 = dynamicWorld2018.select('label').mode().eq(1)
  .rename('forest_2018').updateMask(valid).clip(aoi);

var ndviDrop = ndvi2018.subtract(ndvi2025).rename('ndvi_drop');
var nbrDrop = nbr2018.subtract(nbr2025).rename('nbr_drop');
var ndviSignal = forest2018.and(ndvi2018.gte(MIN_NDVI_2018)).and(ndviDrop.gte(NDVI_DROP)).updateMask(valid).rename('ndvi_signal').toByte();
var nbrSignal = forest2018.and(nbrDrop.gte(NBR_DROP)).updateMask(valid).rename('nbr_signal').toByte();
var hansenCode = ee.Image('UMD/hansen/global_forest_change_2025_v1_13').select('lossyear');
var hansenSignal = hansenCode.gte(19).and(hansenCode.lte(25)).rename('hansen_signal').toByte().clip(aoi);

var threeSignals = ndviSignal.unmask(0).and(nbrSignal.unmask(0)).and(hansenSignal.unmask(0))
  .updateMask(valid).selfMask().rename('three_signals').toByte();

var polygons = threeSignals.reduceToVectors({
  geometry: aoi, crs: OUTPUT_CRS, scale: 10, geometryType: 'polygon',
  eightConnected: true, labelProperty: 'signal', reducer: ee.Reducer.countEvery(),
  maxPixels: 1e10, tileScale: 8
}).map(function(feature) {
  var shape = feature.geometry();
  var areaHa = shape.area(1).divide(10000);
  var indexValues = ee.Image.cat([
    ndvi2018.rename('ndvi_2018'), ndvi2025.rename('ndvi_2025'),
    nbr2018.rename('nbr_2018'), nbr2025.rename('nbr_2025'),
    ndviDrop.rename('ndvi_drop'), nbrDrop.rename('nbr_drop')
  ]).reduceRegion({reducer: ee.Reducer.mean(), geometry: shape, crs: OUTPUT_CRS, scale: 20, maxPixels: 1e7, tileScale: 4});
  var yearCode = hansenCode.updateMask(hansenSignal).reduceRegion({reducer: ee.Reducer.mode(), geometry: shape, scale: 30, maxPixels: 1e7}).get('lossyear');
  return feature.set({
    area_ha: areaHa, year_range: '2019-2025',
    hansen_year_mode: ee.Algorithms.If(yearCode, ee.Number(yearCode).add(2000), null),
    ndvi_2018: indexValues.get('ndvi_2018'), ndvi_2025: indexValues.get('ndvi_2025'), ndvi_drop: indexValues.get('ndvi_drop'),
    nbr_2018: indexValues.get('nbr_2018'), nbr_2025: indexValues.get('nbr_2025'), nbr_drop: indexValues.get('nbr_drop'),
    evidence: 'NDVI+NBR+Hansen', presumed_cause: 'unknown', review_status: 'unverified'
  });
}).filter(ee.Filter.gte('area_ha', MIN_POLYGON_HA));

var polygonList = polygons.toList(polygons.size());
var polygonsWithId = ee.FeatureCollection(
  ee.List.sequence(0, polygons.size().subtract(1)).map(function(index) {
    index = ee.Number(index);
    return ee.Feature(polygonList.get(index)).set('polygon_id', index.add(1));
  })
);
print('Polygons:', polygonsWithId.size(), 'Area ha:', polygonsWithId.aggregate_sum('area_ha'));
