# cross.sh <dots per metre at 1 km>: the city on both sides of the harbour, as it is seen from the ferry on her way over
export EYES="$(cat cross_eyes.json)"
HOLE=-365,-150,522,196 HANDS=3 PYTHONPATH=. python sky.py cross ${1:-1.5} 500 11-SW-{8D,9A,5A,4B}:18 11-SW-{8A,8B,8C,9B,9C,9D,10B,10C,10D,13B,14A,14B,15A,15B,3B,4A,4C,4D,5B,5C,5D}:17 11-NW-24C:17 11-NW-24D:17 11-NW-25C:16 11-NW-25D:16 11-NW-23D:16 < /dev/null 2>&1
