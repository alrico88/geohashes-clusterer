import { multiPolygon, polygon } from '@turf/helpers';
import { geohashToPolygonFeature, geohashToPolygonGeometry } from 'geohash-to-geojson';
import type { Feature, GeoJsonProperties, MultiPolygon, Polygon } from 'geojson';
import ngeohash from 'ngeohash';
import polygonClipping, { type Polygon as ClippingPolygon } from 'polygon-clipping';

const { neighbors } = ngeohash;

/**
 * Represents a geohash with its associated numeric value and adjacent geohashes.
 */
export class GeohashItem {
  public geohash: string;
  public value: number;
  public neighbours: string[];

  public constructor(geohash: string, value: number) {
    this.geohash = geohash;
    this.value = value;
    this.neighbours = neighbors(geohash);
  }
}

/**
 * Represents a {@link GeohashItem} assigned to a cluster tag.
 */
export class ClusteredGeohashItem extends GeohashItem {
  public cluster: string;

  public constructor(geohashItem: GeohashItem, cluster: string) {
    super(geohashItem.geohash, geohashItem.value);
    this.cluster = cluster;
  }
}

/**
 * Gets the 8 neighbouring geohashes of a geohash.
 */
export function getNeighbours(geohash: string): string[] {
  return neighbors(geohash);
}

/**
 * Converts a single geohash to a GeoJSON Polygon Feature.
 */
export function convertGeohashToPolygonFeature(
  geohash: string,
  properties?: GeoJsonProperties
): Feature<Polygon> {
  return geohashToPolygonFeature(geohash, properties);
}

/**
 * Converts a list of {@link ClusteredGeohashItem} into a unified GeoJSON Polygon or MultiPolygon Feature.
 */
export function convertGeohashListToPolygonFeature(
  geohashList: readonly ClusteredGeohashItem[]
): Feature<Polygon | MultiPolygon> | undefined {
  if (geohashList.length === 0) {
    return undefined;
  }

  const [{ cluster }] = geohashList;

  if (geohashList.length === 1) {
    return convertGeohashToPolygonFeature(geohashList[0].geohash, { cluster });
  }

  const [first, ...rest] = geohashList.map(
    ({ geohash }) => geohashToPolygonGeometry(geohash).coordinates as ClippingPolygon
  );

  const unioned = polygonClipping.union(first, ...rest);

  return unioned.length === 1
    ? polygon(unioned[0], { cluster })
    : multiPolygon(unioned, { cluster });
}
