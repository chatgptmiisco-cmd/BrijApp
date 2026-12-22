#!/usr/bin/env bash
# Reproducible bulk OSM extraction from Geofabrik zone PBFs (run inside WSL/Linux with osmium-tool).
# usage: pbf_extract.sh <zone>   -> data/braj-atlas/raw/geofabrik/<zone>.braj.geojsonseq
set -euo pipefail
Z=$1; B=/mnt/c/Users/HP/Downloads/BrijApp/mera-braj/data/braj-atlas/raw/geofabrik; W=$HOME/atlas_work; mkdir -p $W
BBOX=77.05,27.25,78.00,28.05      # keep in sync with tools/braj_atlas/scope.py (provisional_bbox_v0)
osmium extract -b $BBOX --strategy=complete_ways -O $B/$Z-zone-latest.osm.pbf -o $W/$Z.bbox.pbf
osmium tags-filter $W/$Z.bbox.pbf \
  nwr/amenity=place_of_worship,clinic,hospital,doctors,pharmacy,police,bus_station,toilets,drinking_water,parking,shelter,community_centre,social_facility \
  nwr/building=temple,shrine,dormitory nwr/historic nwr/tourism=hotel,guest_house,hostel,motel,attraction,museum,viewpoint nwr/healthcare \
  nwr/railway=station nwr/public_transport=station nwr/natural=water,wood nwr/water nwr/ghat nwr/man_made=pier,water_well nwr/landuse=forest \
  nwr/leisure=garden,park,nature_reserve nwr/boundary=protected_area nwr/place=city,town,village,hamlet,suburb,neighbourhood,locality,isolated_dwelling \
  nwr/religion nwr/route=pilgrimage,foot,hiking \
  'nwr/name=*Kund*,*kund*,*कुंड*,*कुण्ड*,*Sarovar*,*सरोवर*,*Ghat*,*घाट*,*Baoli*,*Parikrama*,*परिक्रमा*,*Samadhi*,*समाधि*,*Baithak*,*बैठक*,*Gaushala*,*गौशाला*,*Ashram*,*आश्रम*,*Kutir*,*Van'  \
  -O -o $W/$Z.filtered.pbf
osmium export -O -f geojsonseq --add-unique-id=type_id --attributes=type,id,version,timestamp,changeset $W/$Z.filtered.pbf -o $B/$Z.braj.geojsonseq
echo "$Z: $(wc -l < $B/$Z.braj.geojsonseq) features"
