# The big map, from the sheets to public/city/big. PY is python with requirements.txt, KTX the KTX-Software tool.
# Run in an empty folder that holds these files, sheets.json (see rz.py) as docs/sheets.json, and ../hk with the other scripts.
set -e; . ./sheets.sh; PY=${PY:-python}
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 # each thread sets memory aside
$PY pull.py shape 4 $A $B $C; $PY pull.py tiles:17 4 $A # then node ../hk/undraco.mjs for the sheets kept as Draco
$PY shape.py $A $B $C; $PY land.py $A $B $C; HANDS=2 $PY orth.py all
$PY maps.py out; $PY ways.py out; node floor.mjs out 512 60
$PY paintall.py far; $PY seal.py far; node seal.mjs far out 40
MOST=170 $PY paintall.py near; $PY names.py; $PY seal.py near; node seal.mjs near out 70
$PY pick.py out ../public 20
