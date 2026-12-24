# peak.sh <dots per metre at 1 km>: the city as it is seen from the terrace on the Peak
export EYES="$(cat peak_eyes.json)"
OPEN=0.42 HANDS=3 PYTHONPATH=. python sky.py peak ${1:-1.5} 500 11-SW-{8A,8B,8C,8D,9A,9B,9C,9D,10B,10C,10D,13A,13B,14A,14B,15A,15B,3B,4A,4B,4C,4D,5A,5B,5C,5D}:17 11-NW-24C:17 11-NW-24D:17 11-NW-25C:16 11-NW-25D:16 11-NW-23D:16 < /dev/null 2>&1
