import { featureCollection } from '@turf/helpers';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { Bucket } from './helpers/buckets.ts';
import {
  ClusteredGeohashItem,
  convertGeohashListToPolygonFeature,
  GeohashItem,
} from './helpers/geohashes.ts';

export { Bucket } from './helpers/buckets.ts';
export { ClusteredGeohashItem, GeohashItem } from './helpers/geohashes.ts';

export interface BucketRange {
  start: number;
  end: number;
}

export type Buckets = readonly BucketRange[];

export type ClusterObj = Record<string, ClusteredGeohashItem[]>;

export type KeysOfType<T, V> = {
  [K in keyof T & string]: T[K] extends V ? K : never;
}[keyof T & string];

/**
 * Assigns a cluster to each geohash based on the provided buckets (`start <= value < end`).
 */
export function assignClusterToGeohashes<T extends object>(
  data: readonly T[],
  geohashProp: KeysOfType<T, string>,
  valueProp: KeysOfType<T, number>,
  bucketsArray: Buckets
): ClusteredGeohashItem[] {
  const parsedData = data.map(
    (item) => new GeohashItem(item[geohashProp] as string, item[valueProp] as number)
  );

  const buckets = bucketsArray.map(({ start, end }) => new Bucket(start, end));

  const clustered: ClusteredGeohashItem[] = [];

  for (const item of parsedData) {
    for (const bucket of buckets) {
      if (bucket.isInBucket(item.value)) {
        clustered.push(new ClusteredGeohashItem(item, bucket.tag));
        break;
      }
    }
  }

  return clustered;
}

/**
 * Clusters geohashes into an object keyed by cluster tag.
 */
export function clusterGeohashesByValue<T extends object>(
  data: readonly T[],
  geohashProp: KeysOfType<T, string>,
  valueProp: KeysOfType<T, number>,
  bucketsArray: Buckets
): ClusterObj {
  const assigned = assignClusterToGeohashes(data, geohashProp, valueProp, bucketsArray);

  const grouped: ClusterObj = {};

  for (const item of assigned) {
    (grouped[item.cluster] ??= []).push(item);
  }

  return grouped;
}

/**
 * Creates a GeoJSON FeatureCollection with each cluster merged into a Polygon or MultiPolygon Feature.
 */
export function clusterGeohashesAsGeoJSON<T extends object>(
  data: readonly T[],
  geohashProp: KeysOfType<T, string>,
  valueProp: KeysOfType<T, number>,
  buckets: Buckets
): FeatureCollection<Polygon | MultiPolygon> {
  const bucketedData = clusterGeohashesByValue(data, geohashProp, valueProp, buckets);

  const features: Feature<Polygon | MultiPolygon>[] = [];

  for (const geohashes of Object.values(bucketedData)) {
    const feature = convertGeohashListToPolygonFeature(geohashes);
    if (feature) {
      features.push(feature);
    }
  }

  return featureCollection(features);
}
