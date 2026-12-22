import { describe, expect, test, vi } from 'vitest';
import polygonClipping from 'polygon-clipping';
import {
  assignClusterToGeohashes,
  Bucket,
  ClusteredGeohashItem,
  clusterGeohashesAsGeoJSON,
  clusterGeohashesByValue,
  GeohashItem,
  type Buckets,
} from '../src/index.ts';
import {
  convertGeohashListToPolygonFeature,
  convertGeohashToPolygonFeature,
  getNeighbours,
} from '../src/helpers/geohashes.ts';

const testHash = 'ezjmgtxj';
const neighbours = getNeighbours(testHash);

const buckets: Buckets = [
  { start: 1, end: 3 },
  { start: 3, end: 19 },
];

const testData = neighbours.map((geohash, index) => ({
  geohash,
  value: index < 3 ? 2 : index + 1,
}));

describe('assignClusterToGeohashes', () => {
  test('assigns geohashes into the expected number of clusters', () => {
    const withClusters = assignClusterToGeohashes(testData, 'geohash', 'value', buckets);
    const clusters = new Set(withClusters.map((d) => d.cluster));

    expect(clusters.size).toBe(2);
    expect([...clusters]).toStrictEqual(['1-3', '3-19']);
  });

  test('assigns the expected number of items to each cluster', () => {
    const withClusters = assignClusterToGeohashes(testData, 'geohash', 'value', buckets);
    const clusterNames = [...new Set(withClusters.map((d) => d.cluster))];
    const lengths = clusterNames.map(
      (clusterName) => withClusters.filter(({ cluster }) => cluster === clusterName).length
    );

    expect(lengths).toStrictEqual([3, 5]);
  });

  test('uses inclusive start and exclusive end bounds and omits out-of-range values', () => {
    const data = [
      { hash: 'ezjmgtxj', score: 0 },
      { hash: 'ezjmgtxm', score: 1 },
      { hash: 'ezjmgtxq', score: 3 },
      { hash: 'ezjmgtxr', score: 19 },
    ];

    const result = assignClusterToGeohashes(data, 'hash', 'score', buckets);

    expect(result.map(({ geohash, cluster }) => ({ geohash, cluster }))).toStrictEqual([
      { geohash: 'ezjmgtxm', cluster: '1-3' },
      { geohash: 'ezjmgtxq', cluster: '3-19' },
    ]);
  });

  test('returns ClusteredGeohashItem instances with neighbours populated', () => {
    const result = assignClusterToGeohashes([testData[0]], 'geohash', 'value', buckets);

    expect(result).toHaveLength(1);
    expect(result[0]).toBeInstanceOf(ClusteredGeohashItem);
    expect(result[0]).toBeInstanceOf(GeohashItem);
    expect(result[0].neighbours).toHaveLength(8);
  });

  test('returns an empty array for empty input or empty buckets', () => {
    expect(assignClusterToGeohashes([], 'geohash', 'value', buckets)).toStrictEqual([]);
    expect(assignClusterToGeohashes(testData, 'geohash', 'value', [])).toStrictEqual([]);
  });

  test('assigns to the first matching bucket when buckets overlap', () => {
    const overlapping: Buckets = [
      { start: 0, end: 10 },
      { start: 5, end: 15 },
    ];
    const result = assignClusterToGeohashes(
      [{ geohash: testHash, value: 7 }],
      'geohash',
      'value',
      overlapping
    );

    expect(result).toHaveLength(1);
    expect(result[0].cluster).toBe('0-10');
  });

  test('rejects swapped geohash and value property keys at the type level', () => {
    const checkTypes = () => {
      // @ts-expect-error valueProp is a number key, not a string key
      assignClusterToGeohashes(testData, 'value', 'geohash', buckets);
      // @ts-expect-error valueProp is a number key, not a string key
      clusterGeohashesByValue(testData, 'value', 'geohash', buckets);
      // @ts-expect-error valueProp is a number key, not a string key
      clusterGeohashesAsGeoJSON(testData, 'value', 'geohash', buckets);
    };

    expect(typeof checkTypes).toBe('function');
  });
});

describe('clusterGeohashesByValue', () => {
  test('groups clustered geohashes by cluster tag', () => {
    const grouped = clusterGeohashesByValue(testData, 'geohash', 'value', buckets);

    expect(Object.keys(grouped)).toStrictEqual(['1-3', '3-19']);
    expect(grouped['1-3']).toHaveLength(3);
    expect(grouped['3-19']).toHaveLength(5);
  });

  test('returns an empty object when no items match any bucket', () => {
    expect(clusterGeohashesByValue([], 'geohash', 'value', buckets)).toStrictEqual({});
  });
});

describe('clusterGeohashesAsGeoJSON', () => {
  test('returns a FeatureCollection with one feature per cluster and cluster property set', () => {
    const fc = clusterGeohashesAsGeoJSON(testData, 'geohash', 'value', buckets);

    expect(fc.type).toBe('FeatureCollection');
    expect(fc.features).toHaveLength(2);
    expect(fc.features.map((f) => f.properties?.cluster)).toStrictEqual(['1-3', '3-19']);
  });

  test('handles single-geohash clusters without calling union', () => {
    const fc = clusterGeohashesAsGeoJSON([testData[0]], 'geohash', 'value', buckets);

    expect(fc.features).toHaveLength(1);
    expect(fc.features[0].geometry.type).toBe('Polygon');
    expect(fc.features[0].properties).toStrictEqual({ cluster: '1-3' });
  });

  test('produces a MultiPolygon for non-contiguous geohashes in the same cluster', () => {
    const distant = [
      { geohash: 'ezjmgtxj', value: 2 },
      { geohash: 'u4pruydq', value: 2 },
    ];

    const fc = clusterGeohashesAsGeoJSON(distant, 'geohash', 'value', buckets);

    expect(fc.features).toHaveLength(1);
    expect(fc.features[0].geometry.type).toBe('MultiPolygon');
    expect(fc.features[0].properties).toStrictEqual({ cluster: '1-3' });
  });

  test('returns an empty FeatureCollection for empty input', () => {
    const fc = clusterGeohashesAsGeoJSON([], 'geohash', 'value', buckets);

    expect(fc).toStrictEqual({ type: 'FeatureCollection', features: [] });
  });

  test('preserves holes when surrounding geohashes enclose an excluded centre', () => {
    const ringData = neighbours.map((geohash) => ({ geohash, value: 2 }));
    const fc = clusterGeohashesAsGeoJSON(ringData, 'geohash', 'value', buckets);

    expect(fc.features).toHaveLength(1);
    expect(fc.features[0].geometry.type).toBe('Polygon');
    if (fc.features[0].geometry.type === 'Polygon') {
      expect(fc.features[0].geometry.coordinates).toHaveLength(2);
    }
  });

  test('merges duplicate geohashes into a single Polygon', () => {
    const duplicates = [
      { geohash: testHash, value: 2 },
      { geohash: testHash, value: 2 },
    ];
    const fc = clusterGeohashesAsGeoJSON(duplicates, 'geohash', 'value', buckets);

    expect(fc.features).toHaveLength(1);
    expect(fc.features[0].geometry.type).toBe('Polygon');
  });

  test('passes a single MultiPolygon argument to polygon-clipping union without argument spreading', () => {
    const spy = vi.spyOn(polygonClipping, 'union');
    try {
      clusterGeohashesAsGeoJSON(testData.slice(0, 3), 'geohash', 'value', buckets);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0]).toHaveLength(1);
      expect(spy.mock.calls[0][0]).toHaveLength(3);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('helpers', () => {
  test('Bucket checks half-open range [start, end) and builds tag', () => {
    const bucket = new Bucket(10, 20);

    expect(bucket.tag).toBe('10-20');
    expect(bucket.isInBucket(9.99)).toBe(false);
    expect(bucket.isInBucket(10)).toBe(true);
    expect(bucket.isInBucket(19.99)).toBe(true);
    expect(bucket.isInBucket(20)).toBe(false);
  });

  test('convertGeohashToPolygonFeature attaches optional properties', () => {
    const feature = convertGeohashToPolygonFeature(testHash, { cluster: '1-3' });

    expect(feature.type).toBe('Feature');
    expect(feature.geometry.type).toBe('Polygon');
    expect(feature.properties).toStrictEqual({ cluster: '1-3' });
  });

  test('convertGeohashListToPolygonFeature returns undefined for an empty list', () => {
    expect(convertGeohashListToPolygonFeature([])).toBeUndefined();
  });
});
