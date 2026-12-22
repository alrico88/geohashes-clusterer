# geohashes-clusterer

Helper functions to cluster geohashes by numeric value buckets and merge each cluster into GeoJSON `Polygon` / `MultiPolygon` features.

## Installation

```bash
npm i geohashes-clusterer
```

Supports both ESM and CommonJS. Requires Node.js `>=22`.

## Usage

### ESM

```ts
import {
  assignClusterToGeohashes,
  clusterGeohashesByValue,
  clusterGeohashesAsGeoJSON,
} from 'geohashes-clusterer';

const data = [
  { geohash: 'ezjmgtxj', value: 2 },
  { geohash: 'ezjmgtxm', value: 5 },
  { geohash: 'ezjmgtxq', value: 12 },
];

const buckets = [
  { start: 1, end: 5 },
  { start: 5, end: 20 },
];

const assigned = assignClusterToGeohashes(data, 'geohash', 'value', buckets);
const grouped = clusterGeohashesByValue(data, 'geohash', 'value', buckets);
const geojson = clusterGeohashesAsGeoJSON(data, 'geohash', 'value', buckets);
```

### CommonJS

```js
const { clusterGeohashesAsGeoJSON } = require('geohashes-clusterer');

const geojson = clusterGeohashesAsGeoJSON([{ geohash: 'ezjmgtxj', value: 2 }], 'geohash', 'value', [
  { start: 1, end: 5 },
]);
```

## API

### Types & Classes

- `BucketRange`: `{ start: number; end: number }`
- `Buckets`: `readonly BucketRange[]`
- `ClusterObj`: `Record<string, ClusteredGeohashItem[]>`
- `Bucket`: Represents a half-open range `[start, end)` with tag `${start}-${end}` and `isInBucket(n)`.
- `GeohashItem`: Holds `geohash`, `value`, and its 8 `neighbours`.
- `ClusteredGeohashItem`: Extends `GeohashItem` with `cluster: string`.

### Functions

- `assignClusterToGeohashes(data, geohashProp, valueProp, buckets)`: Assigns each item to the first matching bucket where `start <= value < end`. Items outside all buckets are omitted. Returns `ClusteredGeohashItem[]`.
- `clusterGeohashesByValue(data, geohashProp, valueProp, buckets)`: Groups the assigned `ClusteredGeohashItem`s into an object keyed by cluster tag (`"${start}-${end}"`).
- `clusterGeohashesAsGeoJSON(data, geohashProp, valueProp, buckets)`: Converts each cluster into a unified GeoJSON `Feature<Polygon | MultiPolygon>` with `{ cluster }` in `properties`, wrapped in a `FeatureCollection`.

## Development

```bash
bun install
bun run check
bun run coverage
bun run build
```

## License

MIT
