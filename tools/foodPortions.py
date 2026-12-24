"""Writes src/foodPortions.js from the USDA FoodData Central download "SR Legacy" (CSV, public domain).

    python tools/foodPortions.py FoodData_Central_sr_legacy_food_csv_2018-04.zip > src/foodPortions.js

The same archive as for tools/foodTable.py. Every weight is a row of food_portion.csv of that very food. A row
that is not in the archive stops the program.
"""
import csv
import io
import sys
import zipfile

# fdcId: what a person says, and the row of the archive: its amount and its words.
PORTIONS = {
    172217: {"cup": (1, "cup"), "tbsp": (1, "tbsp"), "splash": (1, "fl oz")},
    172225: {"cup": (1, "cup")},
    171284: {"cup": (1, "cup (8 fl oz)"), "pack": (1, "container (6 oz)")},
    172182: {"cup": (1, "cup (not packed)")},
    171257: {"tbsp": (1, "tbsp"), "cup": (1, "cup")},
    171241: {"slice": (1, "oz")},
    170845: {"slice": (1, "oz")},
    173420: {"slice": (1, "oz")},
    173410: {"tbsp": (1, "tbsp"), "slice": (1, 'pat (1" sq, 1/3" high)')},
    172388: {"piece": (1, "thigh without skin")},
    168626: {"slice": (1, "slice")},
    171061: {"piece": (1, "liver")},
    168233: {"piece": (1, "chop, excluding refuse (yield from 1 raw chop, with refuse, weighing 151 g)")},
    171986: {"can": (1, "can")},
    175139: {"can": (1, "can (3.75 oz)"), "piece": (2, "sardines")},
    175117: {"piece": (1, "fillet")},
    175120: {"piece": (1, "fillet")},
    170685: {"cup": (1, "cup")},
    170686: {"cup": (1, "cup")},
    169756: {"cup": (1, "cup")},
    169757: {"cup": (1, "cup")},
    173904: {"cup": (1, "cup")},
    173905: {"cup": (1, "cup"), "tbsp": (1, "tbsp")},
    168927: {"cup": (1, "cup elbows")},
    168928: {"cup": (1, "cup elbows not packed")},
    170285: {"cup": (1, "cup")},
    168871: {"cup": (1, "cup")},
    169702: {"cup": (1, "cup")},
    170287: {"cup": (1, "cup"), "tbsp": (1, "tbsp")},
    172420: {"cup": (1, "cup"), "tbsp": (1, "tablespoon")},
    172421: {"cup": (1, "cup"), "tbsp": (1, "tbsp")},
    173740: {"cup": (1, "cup"), "tbsp": (1, "tbsp")},
    173757: {"cup": (1, "cup")},
    172429: {"cup": (1, "cup"), "tbsp": (1, "tbsp")},
    171177: {"pack": (1, "package without flavor packet")},
    172684: {"slice": (1, "slice, regular")},
    172688: {"slice": (1, "slice")},
    174924: {"slice": (1, "slice")},
    169761: {"cup": (1, "cup")},
    170000: {"piece": (1, 'medium (2-1/2" dia)'), "tbsp": (1, "tbsp chopped")},
    170457: {"slice": (1, 'slice, medium (1/4" thick)')},
    168558: {"slice": (1, "slice")},
    169279: {"cup": (1, "cup")},
    169146: {"piece": (2, 'beets (2" dia, sphere)')},
    169291: {"piece": (1, "medium")},
    169251: {"piece": (1, "medium")},
    169999: {"piece": (1, 'ear medium (6-3/4" to 7-1/2" long)'), "cup": (1, "cup cut")},
    170420: {"cup": (1, "cup")},
    169276: {"piece": (1, 'medium (3/4" to 1" dia)')},
    169230: {"piece": (1, "clove")},
    167746: {"piece": (1, 'fruit (2-1/8" dia)'), "slice": (1, 'wedge or slice (1/8 of one 2-1/8" dia lemon)')},
    174683: {"piece": (10, "grapes"), "cup": (1, "cup")},
    167762: {"piece": (1, 'medium (1-1/4" dia)'), "cup": (1, "cup, whole")},
    167765: {"slice": (1, "wedge (approx 1/16 of melon)")},
    169092: {"slice": (1, "wedge, medium (1/8 of medium melon)")},
    169928: {"piece": (1, 'medium (2-2/3" dia)')},
    169949: {"piece": (1, 'fruit (2-1/8" dia)')},
    171697: {"piece": (1, "apricot")},
    168191: {"piece": (1, "date, pitted")},
    169941: {"piece": (1, 'fruit (2-1/2" dia)')},
    169134: {"piece": (1, 'pomegranate (4" dia)')},
    172430: {"cup": (1, "cup"), "handful": (1, "oz")},
    170187: {"piece": (7, "cup, in shell, edible yield (7 nuts)"), "cup": (1, "cup, chopped"), "handful": (1, "oz (14 halves)")},
    170567: {"piece": (1, "almond"), "cup": (1, "cup, whole"), "handful": (1, "oz (23 whole kernels)")},
    170162: {"handful": (1, "oz")},
    170562: {"cup": (1, "cup")},
    170556: {"cup": (1, "cup"), "handful": (1, "oz")},
    168165: {"cup": (1, "cup (not packed)"), "handful": (1, "oz (60 raisins)")},
    170150: {"tbsp": (1, "tbsp")},
    171025: {"tbsp": (1, "tbsp"), "tsp": (1, "tsp")},
    171413: {"tbsp": (1, "tablespoon"), "tsp": (1, "tsp")},
    171009: {"tbsp": (1, "tbsp")},
    169640: {"tbsp": (1, "tbsp"), "cup": (1, "cup")},
    169655: {"tsp": (1, "tsp"), "cup": (1, "cup"), "piece": (1, "serving 1 cube")},
    170273: {"bar": (1, "bar")},
    167587: {"bar": (1, "bar (1.55 oz)")},
    169098: {"cup": (1, "cup")},
    173180: {"scoop": (0.33, "cup")},
    172968: {"piece": (1, "serving (1 hot dog)")},
    173468: {"tsp": (1, "tsp"), "tbsp": (1, "tbsp")},
    173227: {"cup": (1, "cup (8 fl oz)")},
    171890: {"cup": (1, "cup (8 fl oz)")},
}


def rows(archive):
    name = next(n for n in archive.namelist() if n.endswith("/food_portion.csv"))
    return csv.DictReader(io.TextIOWrapper(archive.open(name), encoding="utf-8"))


def main(path):
    with zipfile.ZipFile(path) as archive:
        weights = {}
        for r in rows(archive):
            words = " ".join((r["portion_description"] + " " + r["modifier"]).split())
            weights.setdefault((int(r["fdc_id"]), float(r["amount"]), words), float(r["gram_weight"]))
    print("// Written by tools/foodPortions.py from USDA FoodData Central, SR Legacy, public domain. Do not edit.")
    print("// The grams of one cup, spoon, slice or piece of a food of src/foodTable.js.")
    print("// https://fdc.nal.usda.gov/food-details/<number>")
    print("// prettier-ignore")
    print("export const portions = {")
    for fdc, measures in PORTIONS.items():
        shown = []
        for measure, (amount, words) in measures.items():
            # Seven nuts are one row with the amount 1.
            grams = weights[fdc, 1 if amount == 7 else amount, words]
            # A third of a cup of protein powder is one scoop, not a third of one.
            each = grams if amount < 1 else grams / amount
            shown.append(f"{measure}: {float(f'{each:.4g}'):g}")
        print(f"  {fdc}: {{ {', '.join(shown)} }},")
    print("}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", newline="\n")
    main(sys.argv[1])
