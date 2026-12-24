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
    173617: {"piece": (1, "drumstick with skin")},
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
    173217: {"cup": (1, "cup 8 fl oz")},
    171277: {"cup": (1, "cup")},
    173933: {"cup": (1, "cup")},
    170458: {"cup": (1, "cup")},
    171903: {"cup": (1, "cup (8 fl oz)")},
    167992: {"bar": (1, "bar (1.5 oz)")},
    169583: {"pack": (1, "package (1.69 oz)")},
    169580: {"piece": (1, "piece")},
    167990: {"piece": (1, "piece")},
    167989: {"piece": (10, "gumdrops")},
    169641: {"tbsp": (1, "tbsp")},
    173158: {"bar": (1, "bar"), "piece": (1, "bar")},
    174971: {"piece": (1, "cookie")},
    172725: {"piece": (1, "large")},
    172736: {"piece": (3, "cookies")},
    174956: {"piece": (1, 'large (approx 3-1/2" to 4" dia)')},
    174987: {"piece": (1, "croissant, medium")},
    174990: {"piece": (1, 'doughnut medium (3-1/4" dia)')},
    172765: {"piece": (1, "medium")},
    172711: {"piece": (1, "piece (1 NLEA serving)"), "slice": (1, "piece (1 NLEA serving)")},
    172796: {"piece": (1, "roll 1 serving")},
    175034: {"piece": (1, 'roll (2-3/4" square)')},
    175012: {"piece": (1, 'piece (1/8 of 9" dia)'), "slice": (1, 'piece (1/8 of 9" dia)')},
    175032: {"piece": (1, "piece"), "slice": (1, "piece")},
    172746: {"piece": (1, "cracker square")},
    172739: {"piece": (1, "crispbread")},
    175049: {"piece": (1, 'small bagel (3" dia)')},
    170651: {"piece": (10, "twists")},
    169677: {"piece": (22, "chips")},
    167549: {"cup": (1, "cup")},
    170185: {"piece": (1, "kernel"), "cup": (1, "cup"), "handful": (1, "oz (49 kernels)")},
    170581: {"piece": (10, "nuts"), "cup": (1, "cup, whole"), "handful": (1, "oz (21 whole kernels)")},
    170591: {"cup": (1, "cup"), "handful": (1, "oz (167 kernels)")},
    170295: {"piece": (1, "sandwich")},
    170360: {"piece": (1, "wing, with skin")},
    170036: {"cup": (1, "cup")},
    170092: {"piece": (1, "medium 3-1/4 in. x 3-5/8 in., 5/8 in. thick.")},
    168322: {"slice": (1, "slice")},
    173864: {"slice": (1, "slice")},
    174582: {"slice": (1, "slice")},
    175127: {"piece": (0.5, "fillet")},
    174185: {"piece": (1, "fillet")},
    174188: {"tbsp": (1, "tbsp")},
    174195: {"piece": (1, 'stick (4" x 1" x 1/2")')},
    170857: {"tbsp": (1, "tbsp"), "cup": (1, "cup")},
    172346: {"tbsp": (1, "tbsp"), "tsp": (1, "tsp")},
    171658: {"tbsp": (1, "tbsp"), "cup": (1, "cup")},
    171659: {"cup": (1, "cup"), "tbsp": (1, "tbsp")},
    174648: {"cup": (1, "cup (1 NLEA serving)")},
    171646: {"cup": (1, "cup")},
    169700: {"cup": (1, "cup, cooked")},
    168917: {"cup": (1, "cup")},
    171705: {"piece": (1, "avocado, NS as to Florida or California"), "cup": (1, "cup, sliced")},
    169096: {"piece": (1, "olive")},
    169094: {"piece": (1, "large"), "tbsp": (1, "tbsp")},
    168483: {"piece": (1, 'medium (2" dia, 5" long, raw)')},
    169988: {"piece": (1, 'stalk, medium (7-1/2" - 8" long)')},
    168390: {"piece": (4, 'spears (1/2" base)')},
    169231: {"tsp": (1, "tsp")},
    167755: {"cup": (1, "cup"), "piece": (10, "raspberries")},
    171719: {"cup": (1, "cup, with pits, yields"), "piece": (1, "cherry")},
    173963: {"cup": (1, "cup")},
    171711: {"cup": (1, "cup")},
    169124: {"slice": (1, 'slice (3-1/2" dia x 3/4" thick)'), "cup": (1, "cup, chunks")},
    169910: {"piece": (1, "fruit without refuse"), "cup": (1, "cup pieces")},
    169914: {"piece": (1, 'medium (2-1/2" dia)')},
    168162: {"piece": (1, "prune, pitted")},
    174665: {"piece": (1, "fig")},
    168556: {"tbsp": (1, "tbsp")},
    172234: {"tsp": (1, "tsp or 1 packet")},
    174277: {"tbsp": (1, "tbsp"), "tsp": (1, "tsp")},
    174289: {"tbsp": (1, "tbsp")},
    174266: {"tbsp": (2, "tbsp")},
    170459: {"tbsp": (1, "tbsp")},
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
