"""Enrich Champagne lieux-dits for the vineyard map."""

import json
import sys
from pathlib import Path


CLASSIFICATIONS = {
    "grand cru": ("Grand Cru", 1),
    "premier cru": ("Premier Cru", 2),
}


def main():
    data_dir = Path(__file__).resolve().parent
    input_file = Path(sys.argv[1]) if len(sys.argv) > 1 else data_dir / "champagne.geojson"
    output_file = data_dir / "champagne-enriched.json"

    with input_file.open(encoding="utf-8") as source:
        data = json.load(source)

    data["name"] = "champagne"
    villages = set()
    for feature in data["features"]:
        prop = feature["properties"]
        villages.add(prop["cru"])
        prop["region"] = "Champagne"
        prop["label"] = prop["nom"].strip()
        niveau = prop["niveau"].strip().casefold()
        prop["aoc_level"], prop["sortKey"] = CLASSIFICATIONS[niveau]

        # Both source areas are in hectares. Keep their full precision.
        prop["vineyard_pct"] = (
            round(prop["vigne_5m"] / prop["ha"] * 100, 2)
            if prop["ha"] > 0
            else None
        )

    with output_file.open("w", encoding="utf-8") as output:
        json.dump(data, output, ensure_ascii=False, separators=(",", ":"))

    print(f"Wrote {len(data['features']):,} lieux-dits in {len(villages)} villages to {output_file}")


if __name__ == "__main__":
    main()
