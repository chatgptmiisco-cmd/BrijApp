#!/usr/bin/env bash
# Extract OSM admin boundaries (state=4, district=5) with full geometry from a Geofabrik PBF (WSL/Linux, osmium-tool).
set -euo pipefail
Z=$1; B=/mnt/c/Users/HP/Downloads/BrijApp/mera-braj/data/braj-atlas/raw/geofabrik; W=$HOME/atlas_work; mkdir -p $W
osmium tags-filter -O $B/$Z-zone-latest.osm.pbf r/boundary=administrative,admin_level=4,5 -o $W/$Z.admin.pbf 2>/dev/null || \
osmium tags-filter -O $B/$Z-zone-latest.osm.pbf r/admin_level=4,5 -o $W/$Z.admin.pbf
osmium export -O -f geojsonseq --geometry-types=polygon --attributes=type,id $W/$Z.admin.pbf -o $B/$Z.admin.geojsonseq
echo "$Z: $(wc -l < $B/$Z.admin.geojsonseq) admin polygons"
